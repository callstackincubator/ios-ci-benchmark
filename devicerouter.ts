import { execFileSync } from 'node:child_process';
import { globSync, mkdtempSync, realpathSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { installLeasedApp } from '@e2e-dev/mobile/lease';
import type { DeviceProvider } from '@e2e-dev/mobile';

const origin = 'https://cloud.agent-device.dev';
export function deviceRouter(session: string): DeviceProvider {
  let root: string;
  let id: string | undefined;
  const ms: Record<string, number> = {};
  const save = () => writeFileSync('cloud-time.json', JSON.stringify(ms));
  function run(args: string[], env: NodeJS.ProcessEnv) {
    const start = Date.now();
    try {
      const result = execFileSync(
        './node_modules/.bin/agent-device',
        [...args, '--state-dir', root, '--session', session + '-0', '--json'],
        { env, timeout: 150_000, stdio: 'pipe', encoding: 'utf8' },
      );
      return JSON.parse(result).data;
    } catch (error) {
      const failureText = (error as { stdout?: string; stderr?: string });
      const hints: string[] = [];
      try {
        const failure = JSON.parse(failureText.stdout || failureText.stderr || '{}').error;
        hints.push(failure.details?.reason, failure.details?.code, failure.code);
        const message = String(failure.message ?? '').toLowerCase();
        if (/unauthorized|invalid api key|401|authentication required/.test(message)) hints.push('unauthorized');
        if (/forbidden|403/.test(message)) hints.push('forbidden');
      } catch {}
      const known = [
        'unauthorized', 'forbidden', 'unsupported_vendor', 'vendor_not_allowed',
        'cloud_plugin_required', 'no_vendor_matches', 'capacity', 'setup_required',
        'budget_exceeded', 'key_budget_exceeded', 'account_cap_exceeded', 'sponsored_budget_exceeded',
        'AUTH_REQUIRED', 'UNAUTHORIZED', 'INVALID_REQUEST', 'CLOUD_ERROR', 'NETWORK_ERROR',
        'concurrency_limit',
        'device_unavailable',
        'insufficient_balance',
        'account_throttled',
        'provider_unavailable',
        'vendor_unavailable',
        'COMMAND_FAILED',
        'INVALID_ARGS',
        'UNSUPPORTED_OPERATION',
      ];
      const reasons = known.filter(code => hints.includes(code));
      if (args[0] === 'connect' || args[0] === 'install')
        writeFileSync('failure-code.txt', args[0] + ':' + (reasons.join(',') || 'unknown'));
      throw Error(args[0] + ' failed');
    } finally {
      ms[args[0]] = Date.now() - start;
      save();
    }
  }
  async function status(key: string, attach = false) {
    const response = await fetch(
      origin + '/v1/sessions/' + encodeURIComponent(id!) + (attach ? '?attach=1' : ''),
      {
        headers: { authorization: 'Bearer ' + key },
        redirect: 'error',
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!response.ok) throw Error('Session lookup failed');
    const data = await response.json();
    if (data.id !== id) throw Error('Unexpected booking');
    return data;
  }
  async function disconnect(env: NodeJS.ProcessEnv) {
    run(['disconnect'], env);
    rmSync(root, { recursive: true, force: true });
    if (!id) return;
    const receipt = await status(env.AGENT_DEVICE_CLOUD_API_KEY!).catch(() => null);
    if (receipt?.state === 'settled' && Number.isFinite(receipt.billedSeconds)) {
      ms.billed = receipt.billedSeconds * 1000;
      save();
    }
  }
  return {
    name: 'DeviceRouter',
    async acquire(request) {
      const { env, platform, slots, slot, appPath, app } = request;
      const vendor = env.BENCH_TARGET;
      const key = env.AGENT_DEVICE_CLOUD_API_KEY;
      if (
        !appPath ||
        !app ||
        platform !== 'ios' ||
        slots !== 1 ||
        slot !== 0 ||
        !key ||
        !vendor ||
        !['limrun', 'expo', 'runcloud'].includes(vendor)
      )
        throw Error('Invalid worker configuration');
      root = mkdtempSync(join(tmpdir(), 'e2e-router-'));
      try {
        const booking = run(
          [
            'connect',
            'cloud',
            '--platform',
            'ios',
            '--vendor',
            vendor,
            ...(vendor === 'runcloud'
              ? []
              : ['--device', vendor === 'limrun' ? 'iphone' : 'iphone-17', '--os', 'iOS 26']),
            '--max-minutes',
            Number(env.BENCH_CASES) > 30 ? '29' : Number(env.BENCH_CASES) > 1 ? '15' : '5',
          ],
          env,
        );
        id = booking.cloudSessionId;
        if (!id || booking.vendor !== vendor) throw Error('Unexpected booking');
        const lease = { id: session + '-0', installedApp: app };
        if (vendor === 'expo') {
          const start = Date.now();
          const { attach } = await status(key, true);
          if (
            attach?.kind !== 'agent-device-daemon' ||
            !attach.daemonAuthToken ||
            new URL(attach.daemonBaseUrl).protocol !== 'https:'
          )
            throw Error('Missing Expo daemon');
          ms.attach = Date.now() - start;
          const install = Date.now();
          try {
            return await installLeasedApp(request, {
              id: lease.id,
              daemon: {
                baseUrl: attach.daemonBaseUrl,
                authToken: attach.daemonAuthToken,
              },
            });
          } finally {
            ms.install = Date.now() - install;
            save();
          }
        }
        // Each shard links to the shared .app. Archive the bundle, not the symlink.
        run(['install', vendor === 'runcloud' ? realpathSync(appPath) : appPath], env);
        // agent-device 0.22.4 starts one hosted daemon inside this disposable worker's state root.
        const dirs = globSync(join(root, 'cloud-connections', '*', 'daemon-*'));
        if (dirs.length !== 1 || !booking.leaseId) throw Error('Missing hosted lease');
        const { tenant, runId, leaseId, leaseBackend, leaseProvider } = booking;
        const { clientId, deviceKey } = JSON.parse(readFileSync(booking.remoteConfig, 'utf8'));
        return {
          ...lease,
          client: {
            stateDir: dirs[0],
            ...(clientId && { clientId }),
            ...(deviceKey && { deviceKey }),
            tenant,
            runId,
            leaseId,
            leaseBackend,
            leaseProvider,
            sessionIsolation: 'tenant',
          },
        };
      } catch (error) {
        await disconnect(env).catch(() => {
          throw Error('Failed to clean up booking');
        });
        throw error;
      }
    },
    async release(_lease, { env }) {
      await disconnect(env);
    },
  };
}
