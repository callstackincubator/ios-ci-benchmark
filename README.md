# One iOS checkout test on four Blacksmith runners

The [same e2e test](tests/checkout.e2e.ts) runs on a local iOS Simulator on a Blacksmith macOS M4 worker and on separate Linux x64 workers booking Limrun, Expo or run.cloud through DeviceRouter. Each job downloads the same checksum-verified [Agent Device Tester Release build](https://github.com/callstackincubator/ios-ci-benchmark/releases/tag/fixture-v1). The app build and queue time are excluded.

## Blacksmith results · December 13, 2026

All 12 jobs passed. Limrun finished the median job in 52 seconds, half the 104 seconds on macOS. Expo spent about as long connecting as it did running the checkout. run.cloud connected quickly, but its full jobs varied from 61 to 95 seconds.

Medians of successful jobs at [f8594da](https://github.com/callstackincubator/ios-ci-benchmark/tree/f8594daf2d9f302750c2442b91e7052488136528). The phase medians are independent. Connect and install are part of setup.

| Target | Passed | Full job | Setup | Connect | Install | Checkout | Billed time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Limrun | 3/3 | 52 s | 20.22 s | 2.37 s | 3.59 s | 18.61 s | 39 s |
| run.cloud | 3/3 | 68 s | 14.77 s | 3.52 s | 10.48 s | 43.75 s | 55 s |
| Expo | 3/3 | 77 s | 44.5 s | 20.94 s | 7.3 s | 20.04 s | 49 s |
| macOS | 3/3 | 104 s | 59.3 s | — | — | 24.79 s | — |

| Dispatch | macOS | Limrun | run.cloud | Expo |
| --- | ---: | ---: | ---: | ---: |
| [1](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49152857436) | 104 s | 52 s | 68 s | 76 s |
| [2](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49153036388) | 116 s | 55 s | 95 s | 77 s |
| [3](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49153129210) | 102 s | 51 s | 61 s | 79 s |

[Raw data](results/e2e/) · Run `node summary.mjs results/e2e/*.json` to reproduce the medians. A dash means the phase was not separately timed or no settled receipt was available. No price extrapolations.

The [setup runs](results/e2e/setup/) include failed attempts. In particular, two Expo iPhone 17e bookings took 76.8 and 104.1 seconds to connect and failed later. Another failed to connect after 121.7 seconds. We changed both the Expo model and installation path before the three measured dispatches. This sample describes one short flow on fresh workers. Longer suites can spread setup across more tests.

## Reproduce

Enable Blacksmith in the repo. For cloud runs, configure a dedicated funded `AGENT_DEVICE_CLOUD_API_KEY` Actions secret. Each booking has a five-minute maximum. Failed jobs can also incur charges.

```sh
gh workflow run benchmark.yml -f host=blacksmith -f target=all
# After completion, use the numeric dispatch ID
node report.mjs RUN_ID > sample.json
node summary.mjs sample.json
```

[The workflow](.github/workflows/benchmark.yml) accepts `macos`, `limrun`, `expo` or `runcloud` for isolated troubleshooting. Use fresh four-job dispatches on a single revision for the summary. Each job has one worker and no automatic retries. The test fills the checkout form, chooses pickup and cash, submits the order and checks both the title and personalized confirmation. It uses exact locators and e2e assertions without a model.

## Measurement boundaries

- **Job** runs from the Actions start to completion timestamps, including tools, fixture download, setup, test, cleanup and artifact upload.
- **Setup** starts in the benchmark script and ends immediately before the test calls `app.open()`. It includes simulator preparation, app installation and any e2e warm-up. The cloud provider returns an installed app, so e2e may already open it during warm-up. On macOS installation happens in the worker fixture.
- **Connect** measures the wall time of `agent-device connect cloud`, including CLI startup and waiting for the provider. **Install** measures the cloud installation call (e2e SDK on Expo, CLI on the other two). Both are included in setup. Expo's separate SDK attachment is timed independently.
- **Checkout** runs from `app.open()` through both assertions. **Cleanup** includes releasing the booking and checking for a settled receipt. The optional `billed` field is provider-reported time in milliseconds at lookup. Costs are not inferred from elapsed time.
- **Devices** are an iPhone 16 Pro simulator on macOS, a generic iPhone on Limrun and an iPhone 17 on Expo, requesting iOS 26. run.cloud uses the default iOS phone because explicit model and OS flags failed with the pinned plugin. The catalog listed iPhone 17e on iOS 26 as its default. Hardware and patch versions can differ.

## Integration

[Our benchmark-local provider](devicerouter.ts) implements the e2e mobile DeviceProvider interface using the official `@agent-device/router` plugin. The mobile engine and CLI share agent-device 0.22.4 through an npm override. Expo exposes a direct daemon. Limrun and run.cloud each use a dedicated hosted daemon in a fresh temporary directory. Its layout is version-specific. Recheck the integration when upgrading. The test is adapted from the [agent-device example](https://github.com/callstack/agent-device/blob/7c1934fc035d41aa456a8e96af6f7f93191ee9af/examples/test-app/replays/checkout-form.ad).

## Earlier CLI benchmark

The [original experiment](https://github.com/callstackincubator/ios-ci-benchmark/tree/799e0d2bc8e70aae0bda0f947cb9070b8c58d5de) ran 17 individual agent-device commands. Its [results](results/) are a separate sample. Use `node summary.mjs results/*.json` to reproduce that historical comparison.
