# How many slim iOS simulators can share one Blacksmith Mac?

Eight ran concurrently. Throughput flattened around five. Across these short jobs, going from five to eight added about 4% throughput while the median repeat checkout took 47% longer. We followed up with [60 checkouts on four, five and six simulators](FIXED.md). We haven't found a hard maximum or tested steady-state reliability.

Each row is one fresh six-vCPU, 24 GiB Blacksmith macOS runner. Simlock 0.11.0 ran locally, with no gateway, warm pool, remote provider or standalone SimSlim installation. We requested concurrent iPhone 16 Pro leases on iOS 26.5, checked their modes and passed distinct UDIDs directly to e2e. Simlock held the leases through the test, then released them.

Each simulator installed the same prebuilt app and waited for the others before running three checkouts. All requested simulators had overlapping checkout windows in every row. The three-device full control had two unverified cases, so we omit its speed. One failed control does not establish a general failure rate.

| Simulators | Verified | All leased | Repeat checkout | Checkouts/min | Peak compressed RAM | Job |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 3 full | 7/9 | 61s | — | — | 2.3 GiB | [Run](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49524295336) |
| 2 slim | 6/6 | 50s | 15.3s | 6.9 | 0 GiB | [Run](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49523660014) |
| 3 slim | 9/9 | 62s | 17.3s | 9.5 | 0 GiB | [Run](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49524288581) |
| 4 slim | 12/12 | 67s | 18.9s | 11 | 0.2 GiB | [Run](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49524288581) |
| 5 slim | 15/15 | 62s | 18.2s | 13.8 | 1.2 GiB | [Run](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49524288581) |
| 6 slim | 18/18 | 80s | 22.6s | 13.5 | 2.3 GiB | [Run](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49524288581) |
| 7 slim | 21/21 | 82s | 24.5s | 13.9 | 2.5 GiB | [Run](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49525347512) |
| 8 slim | 24/24 | 88s | 26.7s | 14.4 | 3.1 GiB | [Run](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49525353481) |

All leased runs from Simlock initialization until the last grant. Repeat checkout is the median of cases two and three across shards. Throughput includes the first case, from the earliest checkout start through the final verification. It excludes boot, installation and cleanup. Host CPU and memory were sampled every five seconds from worker startup through test completion. Compressed RAM is the peak physical space occupied by the macOS compressor. These host-wide readings include other processes.

The workload grows with concurrency. Use [the fixed-work benchmark](SCALING.md) for whole-job time and cost. It used standard simulators. These short probes cannot establish the winner for 60 tests.

Run the Local Simlock contention workflow on main with mode slim or full and the desired worker count. Run `node pressure.mjs` to summarize the [raw artifacts](results/contention/).
