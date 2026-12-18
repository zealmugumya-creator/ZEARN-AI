# ZEARN Windows Companion (v0.1, read-only)

A small Node program that runs on your PC, connects **outbound** to ZEARN, and does only safe read-only work you have approved. Needs Node 20+ (you already have it).

## What it can do now
- `ping` (proves the link works)
- `project.inspect` on a folder **you approved on this PC**: lists items, shows `package.json` scripts, `git` branch and changed files. It never reads file contents except `package.json`, lists `.env`/key files by name only, and redacts secret-looking text before sending.

## What it refuses
Anything else, including `command` tasks (these need approval, which ships in a later phase) and any folder not on your approved list. The scope check is on the PC; the server's scope is advisory.

## Setup (once, from the `server` folder)
1. In ZEARN's Devices page, press **Pair a device** to get a one-time code.
2. `node scripts/companion.mjs pair https://zearn-backend.onrender.com CODE`
3. `node scripts/companion.mjs folders add C:\dev\ZEARN-AI`
4. In ZEARN, grant this device **files.read** (Devices page).
5. `node scripts/companion.mjs run` (leave the window open), or `node scripts/companion-install.mjs` to start at login.

Your device secret is stored in `%USERPROFILE%\.zearn\companion.json`, encrypted with Windows DPAPI (only your Windows user on this PC can decrypt it). Revoking the device in ZEARN makes the companion stop.

## Tested
`tests/companion.test.js` (redaction, folder scope, symlink escape, secret store, runner) and `tests/companionE2E.integration.test.js` (real runner + real routes + real Postgres: ping, inspection of a real git repo, refused folder, command held for approval and never delivered, revoke stops the companion). Plus a manual run of the real CLI against the real routes. **Not yet run on Windows** (the DPAPI path is unit-tested with a fake runner only).

## Limits
Read-only tasks are short, so a cancel is noticed at the next poll (within seconds). No terminal, no file writes, no screen or input control yet.

## Running commands (approvals)

Off by default. Four gates must all pass before anything runs on your PC:

1. **Server permission**: on the Devices page press "Allow commands (I approve each one)". Commands are always level 3, so this never lets one run by itself.
2. **Your approval**: each request appears in "Needs your approval" with the exact command, folder and warnings. Approval is bound to that action (a hash of device + command + folder), lasts 10 minutes, works once, and is refused if the command is on the never-allowed list or the permission was switched off meanwhile.
3. **This PC's own switch**: `node scripts/companion.mjs commands on` (and `commands off` to refuse everything). Stored locally; the server cannot change it.
4. **Local checks on the PC**: the companion recomputes the action hash, re-runs the safety check, and only runs inside folders you approved with `folders add`.

While it runs: output streams back with secrets redacted, a time limit applies (default 120 s, max 600 s), Cancel kills the whole process tree, secrets in environment variables (TOKEN, SECRET, PASSWORD, KEY...) are not passed to the command, and PowerShell is started with `-NoProfile -NonInteractive` (execution policy RemoteSigned for that process only).

Limits, honestly: the never-allowed list is a safety net, not a sandbox. An approved command runs with your Windows user's rights, so read what you approve. Windows behaviour (PowerShell quoting, `taskkill`) is covered by code but has only been tested on Linux so far; try `git status` first.

## The ZEARN orb (small assistant window)

`node scripts/companion.mjs orb` opens `orb.html` as a small app-style Edge/Chrome window: an orb (or a robot face, tap it to switch) that shows idle / listening / thinking / speaking / working / needs-approval / error, a Listen button for "Hey Zearn…", a typing box, and Approve/Reject buttons for anything waiting on you. It reuses your ZEARN login and the same safety rules (commands never run without an on-screen Approve).

Float on top: the orb page has a **Float on top** button that moves the orb into a small always-on-top window (browser Document Picture-in-Picture, Chrome or Edge 116+). The orb tab must stay open (it can be minimised); the mic and voice session stay in that tab. Honest limits: it is still a browser feature, so it cannot start at login by itself, you must press the button each time (browsers require a click), and there is no global keyboard shortcut. Voice recognition is your browser's speech service (Chrome/Edge send audio to it while the mic is on); ZEARN records nothing and there is no offline wake-word engine yet. A native always-on-top Windows app (Tauri) with a local wake word is the next step if you want those.

## Run a ZEARN project on your own PC (free sandbox)

No cloud sandbox and no cost: ZEARN sends a finished project to your paired PC and the companion runs it there.

1. Open a project in ZEARN (panel Preview) and press **Run its tests** or **Start it** under "Run on my PC (free)".
2. It appears as "Needs your approval" (here, in Ultron, or on the Devices page). Press Approve. Level 3, so it never runs by itself.
3. The companion downloads the files for THAT approved task only, writes them to `<first approved folder>\zearn-projects\<project>`, and runs fixed commands: `npm test`, or `npm start` on a free local port (and `npm install --ignore-scripts` first if it has dependencies).
4. Output streams back with secrets redacted. For Start, open the printed `http://localhost:PORT` in the browser on that PC. Stop in ZEARN ends it (the whole process tree is killed).

Needs: the companion running, `commands on` on that PC, an approved folder, and "Allow commands" for the device. Safety: the project's own scripts (including install hooks) are checked against the never-allowed list; install scripts never run; paths that escape the folder, `node_modules` and `.git` are refused. It is not a sandbox: an approved project runs with your Windows rights, so only approve projects you asked ZEARN to build. Tested end to end on Linux (real companion, real routes, the farm project's backend answered on a local port); not yet on Windows.
