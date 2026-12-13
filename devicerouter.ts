import { execFileSync } from 'node:child_process';
import type { DeviceProvider } from '@e2e-dev/mobile';

// A single disposable CI worker. Share e2e's <session>-<slot> with the router plugin.
export function deviceRouter(session: string): DeviceProvider {
  function run(args: string[], env: NodeJS.ProcessEnv) {
    execFileSync('./node_modules/.bin/agent-device', [...args, '--session', session + '-0', '--json'],
      { env, timeout: 90_000, stdio: 'pipe' });
  }
  return {
    name: 'DeviceRouter',
    async acquire({ env, platform, slots, slot, appPath, app }) {
      if (!appPath || !app || platform !== 'ios' || slots !== 1 || slot !== 0 || !env.AGENT_DEVICE_CLOUD_API_KEY)
        throw Error('Expected one iOS worker and a DeviceRouter key');
      try {
        run(['connect', 'cloud', '--platform', 'ios', '--vendor', 'limrun',
          '--device', 'iphone', '--os', 'iOS 26', '--max-minutes', '5'], env);
        run(["install", appPath], env);
        return { id: session + "-0", client: {}, installedApp: app };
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
