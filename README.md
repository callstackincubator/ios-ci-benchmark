# One iOS checkout test on four Blacksmith runners

The [same e2e test](tests/checkout.e2e.ts) runs on a local iOS Simulator on a Blacksmith macOS M4 worker and on separate Linux x64 workers booking Limrun, Expo or run.cloud through DeviceRouter. Each job downloads the same checksum-verified [Agent Device Tester Release build](https://github.com/callstackincubator/ios-ci-benchmark/releases/tag/fixture-v1). The app build and queue time are excluded.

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

## Previous CLI-only results · December 13, 2026

All six jobs passed at [799e0d2](https://github.com/callstackincubator/ios-ci-benchmark/tree/799e0d2bc8e70aae0bda0f947cb9070b8c58d5de). The median Linux job finished 61 seconds sooner (58% less time) even though the checkout itself took about seven seconds longer. The short test benefited from skipping local simulator boot and XCTest preparation.

| Median of three fresh jobs | macOS M4 · 6 vCPU | Linux x64 · 2 vCPU + Limrun |
| --- | ---: | ---: |
| Full job, excluding queue | 105 s | 44 s |
| Simulator setup and install before opening app | 57.8 s | 5.6 s |
| Checkout including app open | 20.3 s | 27.2 s |
| Whole-minute list-price estimate | $0.160 | $0.084 |

The rows are independent medians. Full jobs include tool setup, downloads and cleanup. The price scenario uses two macOS minutes versus one Linux minute and one Limrun minute. It excludes the original app build, setup experiments and any discounts. We did not verify invoices.

| Blacksmith dispatch | macOS job | Linux job |
| --- | ---: | ---: |
| [1](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49149499862) | 105 s | 44 s |
| [2](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49149630318) | 116 s | 44 s |
| [3](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49149743790) | 98 s | 44 s |

See [raw timing data, scope and failed setup attempts](results/). Run `node summary.mjs results/*.json` to reproduce the comparison. This sample covers one short checkout on fresh runners. Reusing a simulator over a longer suite can change the outcome.

