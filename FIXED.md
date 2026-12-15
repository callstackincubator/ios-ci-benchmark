# Sixty iOS checkouts on local slim simulators and remote simulators

We split the same prebuilt Agent Device Tester checkout flow across four, five and six simulators. Every job attempts 60 cases. Each simulator handles 15, 12 or 10 checkouts respectively. Each test submits an order and verifies the customer's name, pickup and cash. The ten synthetic names cycle across the suite, and the app restarts between cases. There are no automatic test retries.

## Whole-job results

All three local jobs passed. With five simulators, Limrun finished 2:22 sooner at about $1.47 more using prorated list prices. Each remote session lasted 251 or 252 billed seconds, using five started minutes. That put the device portion at $2.00 and the Linux runner at just under two cents.

Adding two simulators to the four-device Mac saved four seconds in these samples. The slowest shard spent 267 seconds running cases on four simulators and 232 seconds on six. The wait for all leases grew from 56 to 75 seconds, and the remaining overhead absorbed most of the other savings. The four-second gap is too small to rank the configurations from one run each.

| Configuration | Verified | All leased | Full job | Prorated | Rounded | Source |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Limrun × 4 | Pass 60/60 | — | 5:28 | $1.942 | $1.944 | [Job group](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49501296310) |
| Limrun × 5 | Pass 60/60 | — | 4:28 | $2.018 | $2.020 | [Job group](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49509822894) |
| Limrun × 6 | Fail 50/60 | — | 3:56 | — | — | [Job group](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49501296310) |
| Mac slim × 4 | Pass 60/60 | 56 s | 6:26 | $0.515 | $0.560 | [Job group](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49536885691) |
| Mac slim × 5 | Pass 60/60 | 69 s | 6:50 | $0.547 | $0.560 | [Job group](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49536885691) |
| Mac slim × 6 | Pass 60/60 | 75 s | 6:22 | $0.509 | $0.560 | [Job group](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49536885691) |

Each row represents one attempt. Time runs from the GitHub Actions job start to completion and excludes queue time and building the app. A failed job measures time spent on that attempt. The six-simulator Limrun job hit the observed five-session quota, so only 50 checkouts ran and the aggregate cost is incomplete.

## What differs

- **Local.** Each six-vCPU, 24 GiB Blacksmith macOS runner installs Simlock 0.11.0, requests all the slim iPhone 16 Pro leases concurrently and passes the distinct UDIDs to e2e. All leased measures seconds from Simlock initialization until the last grant. Every simulator installs the prebuilt app and waits for all other installations before starting. This synchronization makes contention visible. Whole-job time includes the wait, tool installation, device startup, teardown and artifact upload.
- **Remote.** We reused the [earlier measurements](SCALING.md) on a two-vCPU Linux runner with Limrun through DeviceRouter. Each process starts once its remote iPhone is ready. There is no shared start barrier. The simulator hosts and iPhone models can differ. These results compare actual CI configurations, with no attempt to isolate one tool's effect.
- **Costs.** We used the [same list rates](README.md#list-price-per-single-checkout-job) throughout. The Mac costs $0.08 per minute. Linux costs $0.004 per minute plus $0.08 per started minute for each Limrun simulator, rounded separately. The columns differ only in runner billing, either prorated by the second or rounded up to whole minutes. They exclude allowances, discounts and any retries.
- **Limits.** One attempt cannot establish reliability or a typical speed. A suite with different assertions or dependencies on services disabled in slim mode could behave differently. The [short probes](CONTENTION.md) answer a separate question about contention at increasing load.

## Reproduce

With Blacksmith enabled, dispatch the local matrix on main. This runs three paid Mac jobs. It does not book remote devices.

```sh
gh workflow run slim.yml -f workers=fixed-60 -f mode=slim
# Once the entire dispatch finishes, replace RUN_ID with the numeric ID.
node fixed.mjs RUN_ID
```

Run `node fixed.mjs` alone to recalculate the table from the [stored local results](results/fixed/) and the [remote receipts](results/scaling/). It validates case coverage, overlapping execution, lease modes and job identity for passing local attempts.
