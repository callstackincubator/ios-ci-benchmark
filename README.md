# One iOS checkout test, two CI runners

How long does a checkout test take when the simulator runs on the CI machine, or when a Linux worker rents one through DeviceRouter on Limrun?

Both Blacksmith jobs use the same prebuilt [Agent Device Tester](https://github.com/callstack/agent-device/actions/runs/44355401998) iOS Simulator Release build, pinned agent-device and [e2e checkout](tests/checkout.e2e.ts). The flow enters a name and email, selects pickup and cash, submits the order and verifies its summary. The app runs locally on each simulator. No Mac build time is included.

Manual runs only. See [the workflow](.github/workflows/benchmark.yml) for the exact setup. Linux requires a dedicated AGENT_DEVICE_CLOUD_API_KEY Actions secret and a funded account. Each cloud session is capped at five minutes. Treat all runs as potentially billable. Results are experimental.

The Linux job uses a [benchmark-local DeviceRouter provider](devicerouter.ts) for @e2e-dev/mobile, backed by the @agent-device/router plugin. Both jobs use one e2e worker with retries disabled.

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

## Reproduce

Run from a clone with GitHub CLI access to the repository. The Blacksmith GitHub App must be enabled for that repo. The benchmark runs only on the main branch. No pull request can dispatch it automatically.

```sh
gh workflow run benchmark.yml -f host=blacksmith -f target=both
# After the jobs finish, substitute the numeric workflow run ID.
node report.mjs RUN_ID
```

Use a fresh dispatch for each pair. The workflow also accepts `macos` or `linux` alone. Choose `host=github-smoke` to check compatibility on standard GitHub runners. Never pool these results with Blacksmith jobs.

## What to compare

- **Job seconds** include checkout, Node, plugins, app download, simulator setup, test, cleanup and artifact upload. Queue time and the original app build are outside this window.
- **Elapsed milliseconds** cover simulator provisioning through cleanup. Phase timers separate setup, installation, checkout and release. Both paths use a fresh job and the same script. The prebuilt test app is shared. The automation runner can still require preparation on macOS.
- **Devices** use iOS 26. The Mac creates an iPhone 16 Pro. Limrun exposes a generic iPhone request, so device model and OS patch parity are unverified.
- **Cost** uses [Blacksmith list rates](https://www.blacksmith.sh/pricing) for 6 vCPU M4 and 2 vCPU Linux x64, with both prorated and rounded job estimates. Linux also needs the remote simulator. The report estimates $0.08 per started minute using the entire connect-to-disconnect window. For actual billing, use the settled DeviceRouter receipt and runner invoice. Setup overhead, rounding, credits and corrections can change the result.
- For another provider, multiply its per-minute price by its billable time in minutes using its own rounding rule. Holding duration constant models a price change only. Startup, install and test speed can differ.
- For publication, use the same commit on both arms, retain failures and compare the median of several fresh pairs. Report job seconds alongside checkout time. Cost per successful checkout should include failed attempts.

The [upstream flow](https://github.com/callstack/agent-device/blob/7c1934fc035d41aa456a8e96af6f7f93191ee9af/examples/test-app/replays/checkout-form.ad) is adapted for a Release app with cleanup timed separately. The workflow verifies the [fixture archive](https://github.com/callstackincubator/ios-ci-benchmark/releases/tag/fixture-v1) against its SHA-256 digest before extraction.

## Model a different device rate

Use the Linux **job** duration and the device **billable** seconds separately. This example uses hypothetical durations. Adjust both billing units to the terms of your account. Units are either `minute` (round each job or session up) or `second` (round up to the next second).

```sh
node estimate.mjs --job-seconds 90 --device-seconds 50 --device-rate 0.08 --device-unit minute --runner-unit minute
```

This is a single-job list-price scenario before any discounts. Do not add this total to the report's estimate. It replaces it.
