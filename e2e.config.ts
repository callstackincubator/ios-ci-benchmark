import { defineConfig } from 'e2e';
import { mobile } from '@e2e-dev/mobile';
import { deviceRouter } from './devicerouter.ts';

const session = process.env.BENCH_SESSION ?? 'benchmark';
export default defineConfig({
  workers: 1,
  trace: 'off',
  retries: 0,
  timeout: 150_000,
  assertionTimeout: 15_000,
  targets: [
    {
      name: 'ios',
      engine: mobile({
        platform: 'ios',
        session,
        device: process.platform === 'linux' ? deviceRouter(session) : process.env.BENCH_UDID,
      }),
      app: { bundleId: 'com.callstack.agentdevicelab', appPath: './AgentDeviceTester.app' },
    },
  ],
});
