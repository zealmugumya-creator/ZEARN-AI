/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

// Phone-control policy: what each action is allowed to do and what it needs first.
//   read    - runs immediately (no private content leaves the phone except a screenshot to the local caller)
//   confirm - runs only after the owner approves that exact action
//   dangerous - runs only if the helper was started with ZEARN_PHONE_DANGEROUS=true AND you type a one-time code
//               on the PC console after reading the exact action (so the HUD/voice/AI cannot approve it itself)
//   blocked - never runs through this helper (do it by hand on the phone)

export const LEVEL = { READ: 'read', CONFIRM: 'confirm', DANGEROUS: 'dangerous', BLOCKED: 'blocked' };

const ACTION_LEVELS = {
  battery: LEVEL.READ,
  device_info: LEVEL.READ,
  foreground: LEVEL.READ,
  screenshot: LEVEL.READ,
  notifications: LEVEL.CONFIRM, // notification text is private
  tap: LEVEL.CONFIRM,
  swipe: LEVEL.CONFIRM,
  key: LEVEL.CONFIRM,
  type_text: LEVEL.CONFIRM,
  open_app: LEVEL.CONFIRM,
  dial: LEVEL.CONFIRM, // opens the dialer with a number; never places the call
};

// Things this helper refuses outright, whatever the request says.
const BLOCKED_ACTIONS = new Set(['push', 'pull', 'delete', 'grant_permission', 'settings_write']);

const DANGEROUS_ACTIONS = new Set(['send_sms', 'call', 'install', 'uninstall', 'shell', 'reboot', 'factory_reset']);

// Apps where taps/typing/launching are refused: money and credentials.
const SENSITIVE_PACKAGE = /(bank|wallet|momo|mobilemoney|airtel|mtn|pay|stanbic|centenary|dfcu|absa|equity|crypto|binance|authenticator|passwords?|keepass|bitwarden|lastpass)/i;
const PACKAGE_RE = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/;
const SERIAL_RE = /^[A-Za-z0-9._:\-]{3,80}$/;
const KEYS = new Set(['HOME', 'BACK', 'APP_SWITCH', 'VOLUME_UP', 'VOLUME_DOWN', 'WAKEUP']);
const TEXT_RE = /^[A-Za-z0-9 .,@_\-?!:/]{1,200}$/;
const NUMBER_RE = /^\+?[0-9]{3,15}$/;
export const MAX_COORD = 5000;
const EMERGENCY_RE = /^\+?(999|112|911|997|995)$/;
const PROTECTED_PACKAGE = /^(android$|com\.android\.|com\.samsung\.android\.|com\.sec\.|com\.google\.android\.(gms|gsf|packageinstaller|permissioncontroller)|com\.whatsapp$)/;
// Commands that have their own approved action with a clearer prompt; the raw shell may not be used to sidestep them.
const SHELL_REDIRECTED = /(\breboot\b|\bwipe\b|factory|recovery|\bpm\s+(un)?install\b|\bcmd\s+package\b|android\.intent\.action\.(CALL|DIAL)|\bsms\b|isms|\bsvc\b|\bsu\b|\bsetprop\b|\bdd\s)/i;

export function levelOf(action) {
  if (BLOCKED_ACTIONS.has(action)) return LEVEL.BLOCKED;
  if (DANGEROUS_ACTIONS.has(action)) return LEVEL.DANGEROUS;
  return ACTION_LEVELS[action] || LEVEL.BLOCKED; // unknown actions are blocked, not allowed
}

export function isSensitivePackage(pkg) {
  return typeof pkg === 'string' && SENSITIVE_PACKAGE.test(pkg);
}

export function validSerial(serial) {
  return typeof serial === 'string' && SERIAL_RE.test(serial);
}

const int = (v, name) => {
  if (!Number.isInteger(v) || v < 0 || v > MAX_COORD) throw new PolicyError(`${name} must be an integer between 0 and ${MAX_COORD}`);
  return v;
};

export class PolicyError extends Error {
  constructor(message) { super(message); this.name = 'PolicyError'; }
}

// Validates and normalises params. Throws PolicyError on anything unexpected.
export function validateParams(action, params = {}) {
  switch (action) {
    case 'battery': case 'device_info': case 'foreground': case 'screenshot': case 'notifications':
      return {};
    case 'tap':
      return { x: int(params.x, 'x'), y: int(params.y, 'y') };
    case 'swipe': {
      const duration = params.duration === undefined ? 300 : params.duration;
      if (!Number.isInteger(duration) || duration < 50 || duration > 3000) throw new PolicyError('duration must be 50-3000 ms');
      return { x1: int(params.x1, 'x1'), y1: int(params.y1, 'y1'), x2: int(params.x2, 'x2'), y2: int(params.y2, 'y2'), duration };
    }
    case 'key': {
      const key = String(params.key || '').toUpperCase();
      if (!KEYS.has(key)) throw new PolicyError(`key must be one of ${[...KEYS].join(', ')}`);
      return { key };
    }
    case 'type_text': {
      if (typeof params.text !== 'string' || !TEXT_RE.test(params.text)) {
        throw new PolicyError('text must be 1-200 characters from letters, digits, space and . , @ _ - ? ! : /');
      }
      return { text: params.text };
    }
    case 'open_app': {
      if (typeof params.package !== 'string' || !PACKAGE_RE.test(params.package)) throw new PolicyError('package must look like com.example.app');
      if (isSensitivePackage(params.package)) throw new PolicyError('that app handles money or passwords and is blocked');
      return { package: params.package };
    }
    case 'dial': {
      if (typeof params.number !== 'string' || !NUMBER_RE.test(params.number)) throw new PolicyError('number must be 3-15 digits, optionally starting with +');
      return { number: params.number };
    }
    case 'send_sms':
      if (typeof params.number !== 'string' || !NUMBER_RE.test(params.number) || EMERGENCY_RE.test(params.number)) throw new PolicyError('number must be 3-15 digits (no emergency numbers)');
      if (typeof params.text !== 'string' || !TEXT_RE.test(params.text)) throw new PolicyError('text must be 1-200 characters from letters, digits, space and . , @ _ - ? ! : /');
      return { number: params.number, text: params.text };
    case 'call':
      if (typeof params.number !== 'string' || !NUMBER_RE.test(params.number) || EMERGENCY_RE.test(params.number)) throw new PolicyError('number must be 3-15 digits (no emergency numbers)');
      return { number: params.number };
    case 'install':
      if (typeof params.apk !== 'string' || params.apk.length > 260 || !/\.apk$/i.test(params.apk) || /[\r\n\0]/.test(params.apk)) throw new PolicyError('apk must be the full path of a .apk file on this PC');
      return { apk: params.apk };
    case 'uninstall':
      if (typeof params.package !== 'string' || !PACKAGE_RE.test(params.package)) throw new PolicyError('package must look like com.example.app');
      if (PROTECTED_PACKAGE.test(params.package)) throw new PolicyError('system and Google core packages cannot be uninstalled here');
      return { package: params.package };
    case 'shell': {
      const cmd = params.command;
      if (typeof cmd !== 'string' || cmd.length < 1 || cmd.length > 300 || /[\r\n\0]/.test(cmd)) throw new PolicyError('command must be one line, 1-300 characters');
      if (SHELL_REDIRECTED.test(cmd)) throw new PolicyError('use the dedicated action for that (reboot, install, uninstall, call, send_sms, factory_reset)');
      return { command: cmd };
    }
    case 'reboot': return {};
    case 'factory_reset': return {};
    default:
      throw new PolicyError(`action "${action}" is not allowed`);
  }
}

// Human-readable description shown on the approval prompt. Never echoes typed text in full.
export function describe(action, p) {
  switch (action) {
    case 'tap': return `Tap the screen at (${p.x}, ${p.y})`;
    case 'swipe': return `Swipe from (${p.x1}, ${p.y1}) to (${p.x2}, ${p.y2})`;
    case 'key': return `Press the ${p.key} key`;
    case 'type_text': return `Type ${p.text.length} characters into the focused field`;
    case 'open_app': return `Open the app ${p.package}`;
    case 'dial': return `Open the dialer with ${p.number} (it will not place the call)`;
    case 'notifications': return 'Read your notification list';
    case 'send_sms': return `SEND SMS to ${p.number}: "${p.text}"`;
    case 'call': return `PLACE A CALL to ${p.number}`;
    case 'install': return `INSTALL ${p.apk}${p.sha256 ? ` (sha256 ${p.sha256})` : ''}`;
    case 'uninstall': return `UNINSTALL ${p.package} and its data`;
    case 'shell': return `RUN ON PHONE: ${p.command}`;
    case 'reboot': return 'REBOOT the phone';
    case 'factory_reset': return 'OPEN THE FACTORY RESET SCREEN (you finish it on the phone itself)';
    default: return action;
  }
}
