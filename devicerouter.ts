import { execFileSync } from 'node:child_process';
import { globSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DeviceProvider } from '@e2e-dev/mobile';

// A single disposable CI worker. Share e2e's <session>-<slot> with the router plugin.
export function deviceRouter(session: string): DeviceProvider {
  let root: string;
  function run(args: string[], env: NodeJS.ProcessEnv) {
    return JSON.parse(execFileSync('./node_modules/.bin/agent-device', [...args, '--state-dir', root, '--session', session + '-0', '--json'],
      { env, timeout: 90_000, stdio: 'pipe', encoding: 'utf8' })).data;
  }
  return {
    name: 'DeviceRouter',
    async acquire({ env, platform, slots, slot, appPath, app }) {
      if (!appPath || !app || platform !== 'ios' || slots !== 1 || slot !== 0 || !env.AGENT_DEVICE_CLOUD_API_KEY)
        throw Error('Expected one iOS worker and a DeviceRouter key');
      root = mkdtempSync(join(tmpdir(), 'e2e-router-'));
      try {
        const booking = run(['connect', 'cloud', '--platform', 'ios', '--vendor', 'limrun',
          '--device', 'iphone', '--os', 'iOS 26', '--max-minutes', '5'], env);
        run(["install", appPath], env);
        // agent-device 0.22.4 starts a dedicated hosted daemon per booking.
        // Resolve only the directory in this worker's newly created state root.
        const dirs = globSync(join(root, 'cloud-connections', '*', 'daemon-*'));
        if (dirs.length !== 1 || !booking?.leaseId) throw Error('Missing hosted lease');
        const { tenant, runId, leaseId, leaseBackend, leaseProvider } = booking;
        const { clientId, deviceKey } = JSON.parse(readFileSync(booking.remoteConfig, "utf8"));
        return { id: session + '-0', installedApp: app,
          client: { stateDir: dirs[0], ...clientId && { clientId }, ...deviceKey && { deviceKey }, tenant, runId, leaseId, leaseBackend, leaseProvider,
            sessionIsolation: 'tenant' } };
      } catch (error) {
        run(['disconnect'], env);
        throw error;
      }
    },
    async release(_lease, { env }) {
      run(['disconnect'], env);
    },
  };
}
