/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Command classifier, shared by the server (to show a person what they are about
 * to approve, and to refuse approving something never allowed) and by the
 * companion (which re-checks locally, so a compromised server cannot widen it).
 *
 * `blocked` commands can never be approved or run, whatever anyone says.
 * `notes` are plain-language warnings shown on the approval card.
 *
 * This is a safety net, not a sandbox: a determined person can disguise a command.
 * The real protections are the approval, the approved-folder scope, the local
 * opt-in switch, the timeout and the process-tree kill. See docs.
 */

export const MAX_COMMAND_LENGTH = 2000;

const BLOCKED = [
  [/\brm\s+(-[a-z]*r[a-z]*f?|-[a-z]*f[a-z]*r)[a-z]*\s+(\/|~|\*|\/\*|\$home|\$env:userprofile)(\s|$)/i, 'Deleting a whole drive or home folder.'],
  [/\b(del|erase)\b[^\n]*\s\/[sq][^\n]*\s+[a-z]:\\?(\s|$|\*)/i, 'Deleting everything on a drive.'],
  [/\b(rd|rmdir)\b[^\n]*\/s[^\n]*\s+[a-z]:\\?(\s|$)/i, 'Deleting everything on a drive.'],
  [/\bremove-item\b(?=[^\n]*-recurse)[^\n]*\s+['"]?([a-z]:\\?|\$env:(systemroot|windir|userprofile)|\\windows)['"]?(\s|$)/i, 'Deleting a drive, Windows or the user profile.'],
  [/\bformat(\.com)?\s+[a-z]:/i, 'Formatting a drive.'],
  [/\b(diskpart|bcdedit|bootrec|cipher\s+\/w|vssadmin\s+delete|wbadmin\s+delete)\b/i, 'Changing disks, boot or backups.'],
  [/\breg(\.exe)?\s+(add|delete|import|save|load)\b/i, 'Changing the Windows registry.'],
  [/\bnetsh\s+(advfirewall|firewall)\b|\bset-netfirewall|\bdisable-netfirewall|\bset-mppreference\b|\bdisable-windowsoptionalfeature\b/i, 'Changing firewall or security settings.'],
  [/\bset-executionpolicy\b/i, 'Changing the PowerShell security policy.'],
  [/\b(shutdown|restart-computer|stop-computer)\b/i, 'Shutting down or restarting the PC.'],
  [/\bnet(1)?\s+(user|localgroup)\b|\bnew-localuser\b|\badd-localgroupmember\b/i, 'Changing user accounts.'],
  [/\bschtasks(\.exe)?\s+\/create\b|\bregister-scheduledtask\b|\bsc(\.exe)?\s+(create|config|delete)\b|\bnew-service\b/i, 'Creating services or scheduled tasks.'],
  [/\b(sudo|runas)\b|-verb\s+runas/i, 'Running with elevated (administrator) rights.'],
  [/-(e|ec|enc|encodedcommand)\s+[a-z0-9+/=]{20,}/i, 'Hidden (encoded) command.'],
  [/(iwr|irm|invoke-webrequest|invoke-restmethod|curl|wget)\b[^\n|]*\|\s*(iex|invoke-expression|sh|bash|powershell|pwsh)\b/i, 'Downloading and running code in one step.'],
  [/\b(iex|invoke-expression)\b[^\n]*(downloadstring|frombase64string|webclient|iwr|irm)/i, 'Running downloaded or hidden code.'],
  [/\bcertutil\b[^\n]*-urlcache|\bbitsadmin\b[^\n]*\/transfer/i, 'Downloading files with a system tool.'],
  [/\b(mimikatz|lsass|procdump)\b|reg\s+save\s+hklm\\(sam|security|system)|\bcmdkey\b|\bget-credential\b|\.ssh[\\/]id_[a-z0-9]+/i, 'Reading stored passwords or keys.'],
];

const NOTES = [
  [/\bgit\s+push\b/i, 'Pushes code to a remote repository.'],
  [/\bgit\s+(reset\s+--hard|clean\s+-[a-z]*f)/i, 'Throws away uncommitted work.'],
  [/\b(npm|pnpm|yarn|pip|pip3)\s+(install|i|add|uninstall)\b|\bwinget\b|\bchoco\b/i, 'Installs or removes software packages.'],
  [/\b(remove-item|del|erase|rm|rmdir|rd)\b/i, 'Deletes files.'],
  [/\b(deploy|publish|release)\b/i, 'May publish or deploy something.'],
  [/\b(curl|wget|invoke-webrequest|invoke-restmethod|iwr|irm)\b/i, 'Makes network requests.'],
  [/>>?\s*\S|\bout-file\b|\bset-content\b|\badd-content\b|\bmove-item\b|\bmv\b|\bcopy-item\b|\bcp\b/i, 'Writes, moves or copies files.'],
];

export function checkCommand(command) {
  if (typeof command !== 'string' || !command.trim()) return { blocked: true, reason: 'The command is empty.', notes: [] };
  if (command.length > MAX_COMMAND_LENGTH) return { blocked: true, reason: 'The command is too long.', notes: [] };
  if (command.includes('\0')) return { blocked: true, reason: 'The command contains invalid characters.', notes: [] };
  for (const [pattern, reason] of BLOCKED) {
    if (pattern.test(command)) return { blocked: true, reason: `Never allowed: ${reason}`, notes: [] };
  }
  const notes = NOTES.filter(([pattern]) => pattern.test(command)).map(([, note]) => note);
  return { blocked: false, reason: null, notes: [...new Set(notes)] };
}
