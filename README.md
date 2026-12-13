# One iOS checkout test, two CI runners

How long does a checkout test take when the simulator runs on the CI machine, or when a Linux worker rents one through DeviceRouter on Limrun?

Both Blacksmith jobs use the same prebuilt [Agent Device Tester](https://github.com/callstack/agent-device/actions/runs/44355401998) iOS Simulator Release build, pinned CLI and [checkout flow](checkout.ad). The flow enters a name and email, selects pickup and cash, submits the order and verifies its summary. The app runs locally on each simulator. No Mac build time is included.

Manual runs only. See [the workflow](.github/workflows/benchmark.yml) for the exact setup. Linux requires a dedicated AGENT_DEVICE_CLOUD_API_KEY Actions secret and a funded account. Each cloud session is capped at five minutes. Treat all runs as potentially billable. Results are experimental.
