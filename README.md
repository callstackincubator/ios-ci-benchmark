# iOS checkout benchmarks on Blacksmith

[60 checkouts with Simlock slim and Limrun](FIXED.md) compares whole jobs with four, five and six simulators on one runner.

[Local Simlock contention](CONTENTION.md) measures two through eight slim iOS simulators on one Mac.

[30 and 60 tests in parallel](SCALING.md) covers local and remote simulators, startup strategies, failed attempts, and separate Expo and run.cloud projections.

The [same e2e test](tests/checkout.e2e.ts) runs on a local iOS Simulator on a Blacksmith macOS M4 worker and on separate Linux x64 workers booking Limrun, Expo or run.cloud through DeviceRouter. Each job downloads the same checksum-verified [Agent Device Tester Release build](https://github.com/callstackincubator/ios-ci-benchmark/releases/tag/fixture-v1). The app build and queue time are excluded.

## Ten checkouts sharing one simulator

The [ten-case suite](https://github.com/callstackincubator/ios-ci-benchmark/tree/6df05035671f1c7d083b3f6909b89339491e1607) used one installation and one simulator per job. Each test checks a different customer's name. The three dispatches ran on the same code with retries disabled.

| Target | [Run 1](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49154761433) | [Run 2](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49155083414) | [Run 3](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49155593731) | Median full job | Median test time |
| --- | ---: | ---: | ---: | ---: | ---: |
| Limrun | 221 s | 220 s | 224 s | 221 s | 187.0 s |
| macOS | 266 s | 250 s | 244 s | 250 s | 168.6 s |
| Expo | 253 s | 257 s | 266 s | 257 s | 196.1 s |
| run.cloud | failed, 410 s | failed, 411 s | failed, 403 s | — | — |

The Mac ran the test portion fastest. Limrun finished the full job 29 seconds sooner at the median. The gap was 52 seconds for a single checkout. These are repetitions of a short flow with a prebuilt app. Other workloads can spend a different fraction of their time on setup.

All three run.cloud suites failed the [personalized summary check](https://github.com/callstackincubator/ios-ci-benchmark/blob/6df05035671f1c7d083b3f6909b89339491e1607/tests/checkout.e2e.ts#L36-L38) after the title became visible. A failed suite means at least one case failed. We cannot infer how many individual cases passed from those artifacts.

### List price per ten-case job

Median US cents per successful suite using the same rate assumptions as the single checkout below. The three failed run.cloud attempts together account for 47.66¢ with prorated runners or 47.90¢ with rounded runners. There is no successful ten-case cost for that target.

| Target | Passed | Device | Total, prorated runner | Total, rounded runner |
| --- | ---: | ---: | ---: | ---: |
| macOS | 3/3 | 0.00¢ | 33.33¢ | 40.00¢ |
| Limrun | 3/3 | 32.00¢ | 33.47¢ | 33.60¢ |
| Expo | 3/3 | 37.50¢ | 39.19¢ | 39.50¢ |
| run.cloud | 0/3 | — | — | — |

[Measured jobs](results/ten/) · Run `node summary.mjs results/ten/*.json` for durations, `node costs.mjs results/ten/*.json` for the table or `node costs.mjs --attempts results/ten/*.json` to include failed jobs in the total spend. The nominal list prices are independent of any credits or waivers.

## Single checkout results · December 13, 2026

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

## List price per single checkout job

| Target | Passed | Device | Total, prorated runner | Total, rounded runner |
| --- | ---: | ---: | ---: | ---: |
| macOS | 3/3 | 0.00¢ | 13.87¢ | 16.00¢ |
| Limrun | 3/3 | 8.00¢ | 8.35¢ | 8.40¢ |
| Expo | 3/3 | 8.17¢ | 8.68¢ | 8.97¢ |
| run.cloud | 3/3 | 1.83¢ | 2.29¢ | 2.63¢ |

US cents per successful job. Each total uses the job duration and reported device time from the same run, then takes the median of the three totals. The device column is included in each total. [Blacksmith](https://www.blacksmith.sh/pricing) lists 8¢/min for M4 and 0.4¢/min for 2 vCPU Linux x64. We show both continuous proration and rounding each runner job up to a minute because we could not verify the account's rounding or invoice.

The DeviceRouter catalog on December 13 listed Limrun at 8¢ per started minute, Expo at 10¢/min and run.cloud at 2¢/min. Expo and run.cloud bill by the second. The simulator is included in the macOS worker. Prices exclude allowances, discounts, failed attempts and later settlement adjustments. Billed time can differ from time in the test. Run `node costs.mjs results/e2e/*.json` to reproduce these scenarios.

## Reproduce

Enable Blacksmith in the repo. For cloud runs, configure a dedicated funded `AGENT_DEVICE_CLOUD_API_KEY` Actions secret. A single test has a five-minute booking limit. Ten cases share one booking capped at 15 minutes. Failed jobs can also incur charges.

```sh
gh workflow run benchmark.yml -f host=blacksmith -f target=all -f cases=10
# Use cases=1 for the original workload.
# After completion, use the numeric dispatch ID
node report.mjs RUN_ID > sample.json
node summary.mjs sample.json
node costs.mjs sample.json
```

[The workflow](.github/workflows/benchmark.yml) accepts `macos`, `limrun`, `expo` or `runcloud` for isolated troubleshooting. Use fresh four-job dispatches on a single revision for the summary. Each job has one worker and no automatic retries. The test fills the checkout form, chooses pickup and cash, submits the order and checks both the title and personalized confirmation. It uses exact locators and e2e assertions without a model.

Ten cases exercise the same checkout with ten three-letter names and corresponding email addresses. e2e restarts the app between cases to clear its in-memory form. Each case checks its own name in the order summary. One worker uses one app installation and one simulator throughout. The suite timer covers the first open through the last assertion, including restarts and gaps between cases. The per-case times are in `caseMs`. Keep single-test and ten-case results in separate summaries.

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

## Follow-up on the run.cloud assertion

[Plugin issue #1](https://github.com/newly-app/run-cloud-agent-device/issues/1) tracks the intermittent confirmation mismatch. We added per-case stage logging, retaining the original assertion. Both diagnostic runs passed all ten cases ([405 seconds](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49156988468) and [417 seconds](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49157756975)). The added instrumentation changes timing. These [diagnostic results](results/diagnostics/) are separate from the fixed-revision comparison. The cause remains unconfirmed.

For a diagnostic dispatch with 1 or 10 cases, add `-f verify_inputs=true`. This checks the input values, pickup, cash and consent through the accessibility tree after the corresponding actions. The last stage in `caseProgress` shows where a case stopped. Missing accessibility state can also fail a check, so it does not prove a missed input. These extra reads affect timing. The summary and cost scripts reject these jobs. The default remains off.
