# Greenhouse-03 control activation — 13 December 2026

The customer's control page uses the Xiaoma `device_chunk/unified_control` endpoint for documented switch devices. The five switch addresses (1–5, class `B000022`, method 2) support `open` (vendor instruction 5) and `close` (instruction 6). Customer access is limited to the assigned site and roles `owner`, `engineer`, or `worker`. A confirmation dialog appears before submission.

Production requires both `MIG_XIAOMA_COMMANDS_ENABLED=1` and `MIG_XIAOMA_ALLOWED_DEVICE_IDS` containing only the exact approved device identities. Keep those values in Render service configuration, not in this public repository. The server checks the gateway is online before each request, does not retry uncertain commands, records the initiator and result, and labels Xiaoma API acceptance as `sent`, not physical execution confirmed.

The four sensors are read only. The shade (address 9, class `B000023`, method 3) remains locked until the installer confirms which physical direction corresponds to `forward` and `reverse`, and tests that mapping on site. Its stop action is also kept locked with the rest of that device. Automation and percentage controls have no verified compatible device here.

The new **Check status** button reads the vendor's raw device status and online state without sending a control instruction. The API documentation gives conflicting descriptions of status codes for device classes 1006 and 1007, so the UI deliberately shows the raw code and does not call it a confirmed movement.

As of the latest read-only check, the gateway was online but all four sensor measurements were still dated 31 July 2026. The installer or Xiaoma needs to inspect physical sensor wiring/power, channel assignment and reporting configuration, and confirm the gateway's upstream telemetry. After they fix the reporting path, rerun the platform's read-only live and history checks and require a newly measured timestamp before calling sensor data live.

No live open/close command was issued as part of this activation work.
