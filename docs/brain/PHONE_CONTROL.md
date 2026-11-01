# ZEARN phone control (Stage 3)

A helper that runs **on your own PC** and controls your Android phone over ADB wireless debugging. It is never deployed to Render and never exposed to the internet.

## Run it
1. Phone: Developer options, Wireless debugging on. Pair once with `adb pair IP:PORT`, then `adb connect IP:PORT`.
2. PC (PowerShell), from `server/`:
   ```
   $env:ZEARN_PHONE_SERIAL="192.168.1.6:44289"
   node scripts/phone-helper.mjs
   ```
3. It prints a one-time helper token. Keep it private. The port in the serial changes whenever Wireless debugging is toggled.

Optional env: `ZEARN_PHONE_PORT` (8765), `ZEARN_PHONE_TOKEN`, `ZEARN_PHONE_ORIGINS` (comma-separated HUD origins allowed to call it), `ZEARN_PHONE_LOG`, `ZEARN_ADB_PATH`.

## What it can do
| Level | Actions |
|---|---|
| Runs immediately | battery, device_info, foreground, screenshot |
| Needs your approval each time | notifications (counts only), tap, swipe, key (HOME/BACK/APP_SWITCH/VOLUME/WAKEUP), type_text, open_app, dial (opens the dialer, never places the call) |
| Never allowed | raw shell, install/uninstall, file push/pull, sending SMS, placing calls, delete, reboot, factory reset, permission changes |

Money and password apps (banks, mobile money, wallets, authenticators, password managers) are refused: they cannot be opened, and taps/typing are refused while one is in front.

## Safety design
- Listens on 127.0.0.1 only, requires a bearer token, rejects foreign Host headers (DNS rebinding) and unlisted origins.
- Approval is bound to the exact action, single use, expires after 60 seconds.
- All parameters are validated against strict patterns, and adb is run without a shell on the PC.
- Audit log (`~/.zearn/phone-audit.jsonl`) records what ran and when, never typed text or screen contents.
- Wireless debugging gives full control of the phone: switch it off when not in use and only use home Wi-Fi.

## Not done yet
The HUD voice commands are not yet wired to this helper. That is the next step, after the helper is tested on the real phone.
