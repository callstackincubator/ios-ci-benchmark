# Running 30 and 60 iOS checkouts in parallel

December 15, 2026. A prebuilt iOS app, one e2e checkout flow and a fixed amount of work per configuration. We repeated the ten synthetic names three or six times. These are repetitions of one flow, not 60 distinct scenarios.

## What we measured

Each Blacksmith job runs independent e2e processes in isolated working directories with separate sessions and simulator installations. Each process runs one shard sequentially, restarting the app between cases. The Linux coordinator has two vCPUs and books Limrun through DeviceRouter. The macOS M4 runner has six vCPUs. No test retries. Most configurations have one observation, so differences of a few seconds should carry little weight.

Job time includes tools, app download, startup, test execution and teardown. It excludes the app build and initial queue. With two Macs we measure from the earlier start until the later finish and charge both jobs separately. Times use minutes and seconds. We prorate runner time at $0.08/min on macOS and $0.004/min on Linux. We round each Limrun receipt up individually at $0.08/started minute. These are nominal list costs using the [benchmark rates](README.md#list-price-per-single-checkout-job). The JSON also includes whole-minute runner scenarios. No discounts, credits or invoice reconciliation.

Default lets e2e boot the simulator. Stagger delays successive starts by 55 seconds. Preboot waits for CI simulator readiness before e2e launches, with that time included. We tried these approaches in response to failures. A failed job's time and cost only describe that attempt. Never count it as a time to pass. Two initial Linux dispatches without a configured key ([failed](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49497091151), [cancelled](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49497121389)) are excluded from the test results.

## Observations

- At 30 cases, three local simulators completed in 7:15 with preboot after two failed startup strategies. Three remote simulators took 3:47. The successful jobs differed by about $0.40.
- At 60 cases, two local simulators finished in 12:56 and 12:24. With three, one preboot job failed during text entry and the other took 12:49. The slowest shard spent 377 seconds in setup. Four on one Mac and two on each of two Macs both failed under all three strategies. That is a finding about this workload and runner, not a simulator limit.
- Limrun took 19:20 with one simulator, 10:09 with two and 7:00 with three for 60 cases. Two simulators ran for 594 and 592 billed seconds, using 20 started minutes together. A single simulator used 1,147 seconds or 20 started minutes. The shorter Linux job explains the small cost saving.

- Five Limrun simulators finished 60 checkouts in 4:28 for $2.018, compared with 5:28 for $1.942 with four. At six and ten, only five sessions started in each job. The remaining requests returned `concurrency_limit`. The table leaves total cost blank where receipts are missing. The known device and runner portions were at least $1.61 and $1.21 respectively. This is the concurrency observed with our account during these runs.
- Most successful configurations have only one sample. The 60-case three-simulator Mac preboot setup produced one failure and one pass. Counting both costs gives $1.80 per completed suite for that pair, versus $1.03 for the successful attempt alone.

## Measured attempts

| Tests | Platform | Runners × simulators | Start | Verified | Job time | List cost | Run |
| ---: | --- | ---: | --- | --- | ---: | ---: | --- |
| 30 | limrun | 1 × 1 | default | Pass 30/30 | 9:59 | $0.840 | [49497865400](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49497865400) |
| 30 | limrun | 1 × 2 | default | Pass 30/30 | 5:17 | $0.981 | [49497865400](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49497865400) |
| 30 | limrun | 1 × 3 | default | Pass 30/30 | 3:47 | $0.975 | [49497865400](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49497865400) |
| 30 | macos | 1 × 1 | default | Pass 30/30 | 9:28 | $0.757 | [49497085025](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49497085025) |
| 30 | macos | 1 × 2 | default | Pass 30/30 | 8:35 | $0.687 | [49497085025](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49497085025) |
| 30 | macos | 1 × 3 | default | Fail 10/30 | 5:13 | $0.417 | [49497085025](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49497085025) |
| 30 | macos | 1 × 3 | stagger | Fail 10/30 | 4:34 | $0.365 | [49498598856](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49498598856) |
| 30 | macos | 1 × 3 | preboot | Pass 30/30 | 7:15 | $0.580 | [49499882967](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49499882967) |
| 60 | limrun | 1 × 1 | default | Pass 60/60 | 19:20 | $1.677 | [49497871356](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49497871356) |
| 60 | limrun | 1 × 2 | default | Pass 60/60 | 10:09 | $1.641 | [49497871356](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49497871356) |
| 60 | limrun | 1 × 3 | default | Pass 60/60 | 7:00 | $1.708 | [49497871356](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49497871356) |
| 60 | limrun | 1 × 4 | default | Pass 60/60 | 5:28 | $1.942 | [49501296310](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49501296310) |
| 60 | limrun | 1 × 5 | default | Pass 60/60 | 4:28 | $2.018 | [49509822894](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49509822894) |
| 60 | limrun | 1 × 6 | default | Fail 50/60 | 3:56 | — | [49501296310](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49501296310) |
| 60 | limrun | 1 × 10 | default | Fail 30/60 | 2:34 | — | [49501296310](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49501296310) |
| 60 | macos | 1 × 1 | default | Pass 60/60 | 18:11 | $1.455 | [49497114822](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49497114822) |
| 60 | macos | 1 × 2 | default | Pass 60/60 | 12:56 | $1.035 | [49497114822](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49497114822) |
| 60 | macos | 1 × 2 | preboot | Pass 60/60 | 12:24 | $0.992 | [49502336193](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49502336193) |
| 60 | macos | 1 × 3 | default | Fail 0/60 | 1:47 | $0.143 | [49497114822](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49497114822) |
| 60 | macos | 1 × 3 | stagger | Fail 40/60 | 10:11 | $0.815 | [49498605131](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49498605131) |
| 60 | macos | 1 × 3 | preboot | Fail 59/60 | 9:42 | $0.776 | [49499889604](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49499889604) |
| 60 | macos | 1 × 3 | preboot | Pass 60/60 | 12:49 | $1.025 | [49502340691](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49502340691) |
| 60 | macos | 1 × 4 | default | Fail 15/60 | 6:49 | $0.545 | [49497528975](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49497528975) |
| 60 | macos | 1 × 4 | stagger | Fail 15/60 | 6:27 | $0.516 | [49499097190](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49499097190) |
| 60 | macos | 1 × 4 | preboot | Fail 9/60 | 22:57 | $1.836 | [49501339201](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49501339201) |
| 60 | macos | 2 × 2 | default | Fail 59/60 | 7:24 | $1.157 | [49497534684](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49497534684) |
| 60 | macos | 2 × 2 | stagger | Fail 45/60 | 7:52 | $1.104 | [49499102916](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49499102916) |
| 60 | macos | 2 × 2 | preboot | Fail 59/60 | 12:16 | $1.491 | [49501345944](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49501345944) |

## Parallel run.cloud follow-up, December 17

One two-vCPU Blacksmith Linux runner per job. We resolved the shared app directory before packaging it. Earlier setup attempts failed before the first case and are excluded here. The checkout assertion and plugin stayed unchanged. Costs include the runner and settled device seconds at $0.02/min.

| Cases | Simulators | Verified | Job time | Attempt cost, prorated / rounded runner |
| ---: | ---: | ---: | ---: | ---: |
| [30](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/50097362559) | 3 | 25/30 | 9:48 | $0.4995 / $0.5003 |
| [60](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/50097568541) | 5 | 58/60 | 9:59 | $0.8743 / $0.8743 |

Both jobs failed. Six checkouts reached a summary with a shorter name than expected. One stopped before the summary with a snapshot engine error. We cannot infer a cost per passing job or an effect of concurrency from these two attempts.

## Original December 15 estimates

The model below predates the parallel run.cloud measurements. Each projection starts from a successful ten-case job, keeps its startup, first checkout and cleanup once per shard, then adds or subtracts the mean duration of cases 2–10 for each case above or below ten. Device time changes by the same amount, rounded up to seconds. We charge every shard and one prorated Linux runner. The table shows medians across the resulting scenarios and assumes equal shard speeds, enough capacity, no contention and no retries. A slow shard can delay the whole job.

Expo's three samples had median setup of 44.7 s including 21.1 s to connect, then 19.4 s per warm checkout. The two successful run.cloud diagnostic jobs averaged 16.9 s setup including 3.6 s to connect, then 36.6 s per warm checkout. All three original ten-case run.cloud jobs failed the summary assertion. The diagnostics changed timing, so these numbers say little about the cost per successful run. Long projections may require a longer lease and workflow timeout. Expo uses $0.10/min and run.cloud $0.02/min, both prorated by second.

| Cases | Simulators | Expo time · cost | run.cloud time · cost |
| ---: | ---: | ---: | ---: |
| 30 | 1 | 10:40 · $1.064 | 19:04 · $0.453 |
| 30 | 2 | 5:57 · $1.097 | 9:54 · $0.427 |
| 30 | 3 | 4:17 · $1.142 | 6:51 · $0.425 |
| 60 | 1 | 20:21 · $2.071 | 37:23 · $0.893 |
| 60 | 2 | 10:40 · $2.086 | 19:04 · $0.830 |
| 60 | 3 | 7:32 · $2.125 | 12:57 · $0.816 |
| 60 | 4 | 5:57 · $2.170 | 9:54 · $0.814 |
| 60 | 5 | 4:57 · $2.219 | 8:04 · $0.818 |
| 60 | 6 | 4:17 · $2.267 | 6:51 · $0.822 |
| 60 | 10 | 2:57 · $2.478 | 4:24 · $0.854 |

## Reproduce

On main, use the Actions key described in the [setup instructions](README.md#reproduce). The basic matrix runs three jobs, each with a full suite split across one, two or three simulators. Use a single numeric parallelism value for a single job. On macOS, add `-f preboot=true` or `-f stagger=true` for the alternative launch strategies. For 60 cases use `two-macs` to split the workload between two macOS runners. Higher remote concurrency requires sufficient quota and balance. Dispatches incur charges.

```sh
gh workflow run benchmark.yml -f cases=30 -f target=macos -f host=blacksmith -f parallelism=basic
gh workflow run benchmark.yml -f cases=60 -f target=limrun -f host=blacksmith -f parallelism=3
# After completion, replace RUN_ID with the numeric ID
node collect.mjs RUN_ID > results/scaling/RUN_ID.json
node scaling.mjs
node project.mjs
```

[Measured artifacts](results/scaling/) · [Ten-case calibration](results/ten/) · [Diagnostic samples](results/diagnostics/)
