# Timing data · 13 December 2026

These are manual Blacksmith dispatches at [799e0d2](https://github.com/callstackincubator/ios-ci-benchmark/tree/799e0d2bc8e70aae0bda0f947cb9070b8c58d5de). Each JSON file contains one pair. From the project root run `node summary.mjs results/*.json` to recompute the medians. For each job, subtract its Actions start timestamp from its completion timestamp to get wall time. Each step in the checkout includes a CLI process launch. The checkout timer includes app launch and both final assertions. It excludes simulator preparation, app installation and cleanup.

## Scope

The same prebuilt simulator app, CLI 0.22.4 and 17 actions ran on each side. The macOS job created an iPhone 16 Pro and explicitly prepared XCTest. Linux requested Limrun's generic iPhone on iOS 26. The two backends may do different work during the first app open. These are end-to-end workflow measurements. They cannot isolate network overhead or predict the performance of a longer suite, a cached simulator, or a build from source.

## Earlier setup attempts

Before freezing the benchmark we tried a replay plugin. The [first Blacksmith pair](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49149147388) failed on Linux at replay and on macOS at cleanup. A [Linux retry](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/49149365310) diagnosed a stale daemon plugin set. These different revisions and preliminary GitHub-hosted smoke tests are excluded from the fixed-revision sample. Failed attempts may still incur charges.

## Interpreting cost

The whole-minute scenario rounds each job up separately. For the cloud device it rounds the entire connect-through-disconnect interval up, including overhead. This models the cost of one independent workflow at list prices. Actual billable time, runner rounding, credits and rebates can differ. No invoice or settlement receipts are included.
