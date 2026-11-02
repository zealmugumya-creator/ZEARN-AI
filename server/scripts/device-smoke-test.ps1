# Copyright (C) 2026 Mugumya Zeal. All rights reserved.
#
# Smoke test for the ZEARN device foundation against a running deployment.
# Run it in Windows PowerShell from the server folder, with the fake companion
# running in a SECOND window (see ZEARN_DEVICE_PAIRING_AND_SYNC.md).
#
#   .\scripts\device-smoke-test.ps1 -Base https://zearn-backend.onrender.com
#
# Your password is typed into a hidden prompt and never written to disk or echoed.
# NOTE: written for Windows PowerShell 5.1; not executed in the environment that produced it.

param([Parameter(Mandatory = $true)][string]$Base)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$Base = $Base.TrimEnd('/')

function Call($Method, $Path, $Headers, $Body) {
  $req = @{ Method = $Method; Uri = "$Base$Path"; TimeoutSec = 120 }
  if ($Headers) { $req.Headers = $Headers }
  if ($null -ne $Body) { $req.ContentType = 'application/json'; $req.Body = ($Body | ConvertTo-Json -Depth 6) }
  Invoke-RestMethod @req
}

Write-Host "Waking the server (a sleeping free Render service can take about a minute)..."
$email = Read-Host "ZEARN account email"
$secure = Read-Host "Password" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
  $login = Call 'Post' '/api/auth/login' $null @{ email = $email; password = $plain }
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  $plain = $null
}
if (-not $login.token) { throw 'Login did not return a session token.' }
$auth = @{ Authorization = "Bearer $($login.token)" }

Write-Host "`n1) Requesting a pairing code..."
try {
  $code = Call 'Post' '/api/devices/pairing-codes' $auth $null
} catch {
  Write-Host "Pairing code request failed. If this says 401/404 the device feature is probably not enabled on the server yet." -ForegroundColor Red
  throw
}
Write-Host "   Pairing code: $($code.code)   (valid 10 minutes, works once)" -ForegroundColor Green
Write-Host "`n   In a SECOND PowerShell window run:"
Write-Host "     cd C:\dev\ZEARN-AI\server"
Write-Host "     node scripts/fake-companion.mjs pair $Base $($code.code) `"Smoke test PC`""
Write-Host "     node scripts/fake-companion.mjs run"
Read-Host "`n   Press Enter here once the companion says 'Polling ...'"

Write-Host "`n2) Devices on your account:"
$devices = (Call 'Get' '/api/devices' $auth $null).devices
$devices | Format-Table name, platform, status, online -AutoSize
$device = $devices | Where-Object { $_.status -eq 'active' -and $_.online } | Select-Object -First 1
if (-not $device) { throw 'No online device found. Is the companion window still polling?' }

Write-Host "3) Queueing a ping task..."
$task = (Call 'Post' "/api/devices/$($device.id)/tasks" $auth @{ kind = 'ping' }).task
Write-Host "   Task $($task.id) is $($task.status)"
$final = $null
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Seconds 2
  $view = Call 'Get' "/api/device-tasks/$($task.id)" $auth $null
  if (@('succeeded', 'failed', 'cancelled') -contains $view.task.status) { $final = $view; break }
}
if (-not $final) { throw 'The task did not finish within 60 seconds.' }
Write-Host "   Result: $($final.task.status)   events: $(($final.events | ForEach-Object { $_.type }) -join ', ')" -ForegroundColor Green

Write-Host "`n4) A command task must be held for approval, never run:"
Call 'Put' "/api/devices/$($device.id)/permissions/terminal.run" $auth @{ enabled = $true; auto_max_level = 2 } | Out-Null
$cmd = Call 'Post' "/api/devices/$($device.id)/tasks" $auth @{ kind = 'command'; payload = @{ command = 'echo hello' } }
Write-Host "   status: $($cmd.task.status)   approval_required: $($cmd.approval_required)"
Call 'Post' "/api/device-tasks/$($cmd.task.id)/cancel" $auth $null | Out-Null
Call 'Put' "/api/devices/$($device.id)/permissions/terminal.run" $auth @{ enabled = $false } | Out-Null
if ($cmd.task.status -ne 'awaiting_approval') { Write-Host '   UNEXPECTED: a command was not held for approval.' -ForegroundColor Red }

$answer = Read-Host "`nRevoke this test device now? (y/N)"
if ($answer -eq 'y') {
  $r = Call 'Post' "/api/devices/$($device.id)/revoke" $auth $null
  Write-Host "   Revoked. Open tasks cancelled: $($r.cancelled_tasks). The companion window should now stop with 'Device revoked'." -ForegroundColor Green
}
Write-Host "`nDone."
