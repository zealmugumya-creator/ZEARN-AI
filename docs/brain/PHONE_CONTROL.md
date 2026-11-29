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
| Needs approval each time | notifications (counts only), tap, swipe, key, type_text, open_app, dial (opens the dialer only) |
| Dangerous: needs a code typed on the PC console | send_sms (fills in the message, then an approved tap on Send), call, install (shows the APK's fingerprint), uninstall (user apps only), shell (one line), reboot, factory_reset (opens the reset screen; you finish it on the phone) |
| Never allowed | file push/pull, delete, permission changes |

## Dangerous actions (on your command and supervision)
They are OFF unless you start the helper with `ZEARN_PHONE_DANGEROUS=true`. Each one prints the exact action in the PC console (full SMS text, number, the command, the APK fingerprint) and waits for you to type a fresh 4-digit code within 60 seconds. The HUD, voice and the AI cannot answer that prompt, so they cannot approve themselves.
Limits kept even then: no emergency numbers, no USSD codes, system and Google core apps cannot be uninstalled, and raw shell may not be used to reboot, wipe, install, call or text (use the dedicated action). Android's own PIN still protects the final factory reset step.
These paths were tested with a fake phone only. Real-phone behaviour (especially SMS Send and CALL on Android 14 / One UI) must be tried by you.

Money and password apps (banks, mobile money, wallets, authenticators, password managers) are refused: they cannot be opened, and taps/typing are refused while one is in front.

## Safety design
- Listens on 127.0.0.1 only, requires a bearer token, rejects foreign Host headers (DNS rebinding) and unlisted origins.
- Approval is bound to the exact action, single use, expires after 60 seconds.
- All parameters are validated against strict patterns, and adb is run without a shell on the PC.
- Audit log (`~/.zearn/phone-audit.jsonl`) records what ran and when, never typed text or screen contents.
- Wireless debugging gives full control of the phone: switch it off when not in use and only use home Wi-Fi.

## Not done yet
The HUD voice commands are not yet wired to this helper. That is the next step, after the helper is tested on the real phone.

## Commanding the phone from the HUD (voice or chat)
1. Start the helper on your PC and allow the HUD's web address, for example:
   `set ZEARN_PHONE_ORIGINS=https://your-zearn-site.pages.dev` (the exact address shown in your browser, no trailing slash).
2. Open `ultron.html`, paste the helper token into the PHONE panel and press CONNECT. The token is kept for this browser tab only.
3. Say or type commands (after the wake word): "what is my phone battery", "screenshot", "go home on my phone", "open whatsapp on my phone", "text 0782806631 saying hello", "call 0782806631".
4. Safe reads run at once. Taps, keys and opening apps show what they will do and wait for "confirm". Texts, calls, installs and the rest also need the code typed on the PC console.
Texts only fill in Messages; you press Send on the phone. Apostrophes and quotes are stripped from spoken text. Contacts by name are not supported yet.

## Start at login (Windows)
Run once from the `server` folder:
```
node scripts/phone-helper-install.mjs --serial <phone address> --origin https://zearn-frontend.pages.dev --dangerous
```
It saves settings (and a token that stays the same) in `%USERPROFILE%\.zearn\phone-helper.json` and adds a Startup entry that opens the helper in a console window at every login (the window is needed to type the approval code for dangerous actions). The token is printed once; paste it into the phone box once. Options: `--no-dangerous`, `--rotate-token`, `--uninstall`. If wireless debugging gives the phone a new address, re-run with the new `--serial`.

## Phone through ZEARN (relay, no localhost needed)

The browser (or the installed app) can no longer be blocked from reaching `127.0.0.1:8765`, because the request now goes: Ultron → ZEARN server → your PC's companion → phone (over ADB). The companion connects OUT to ZEARN, so nothing is exposed.

Set up once:
1. The companion is paired and running (see ZEARN_WINDOWS_COMPANION.md) and the phone helper is installed (`phone-helper-install.mjs --serial ...`), so the PC knows the phone's address.
2. On the Devices page press "Allow phone (via this PC)".
3. On the PC: `node scripts/companion.mjs phone on`.
4. In Ultron's PHONE panel leave Connection on "Via ZEARN" and press Connect.

What goes through ZEARN: battery, device info, foreground app (read-only, automatic) and notifications, tap, swipe, key, type text, open app, dial (each waits for your approval, bound to that exact action, expires in 10 minutes).
What does NOT: SMS, calls, install, uninstall, shell, reboot, factory reset and screenshots. Those need the direct helper (SMS/calls etc. require the code typed on the PC console; screenshots are too large to relay). Choose "Direct" in the Connection box for them.
Phone control via ZEARN is off until `companion.mjs phone on`, and the money/password-app protections still apply on the PC.
