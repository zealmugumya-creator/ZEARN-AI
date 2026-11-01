/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

// Phone-control policy: what each action is allowed to do and what it needs first.
//   read    - runs immediately (no private content leaves the phone except a screenshot to the local caller)
//   confirm - runs only after the owner approves that exact action
//   blocked - never runs through this helper (do it by hand on the phone)

export const LEVEL = { READ: 'read', CONFIRM: 'confirm', BLOCKED: 'blocked' };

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
const BLOCKED_ACTIONS = new Set([
  'shell', 'install', 'uninstall', 'push', 'pull', 'send_sms', 'call', 'delete',
  'factory_reset', 'reboot', 'grant_permission', 'settings_write',
]);

// Apps where taps/typing/launching are refused: money and credentials.
const SENSITIVE_PACKAGE = /(bank|wallet|momo|mobilemoney|airtel|mtn|pay|stanbic|centenary|dfcu|absa|equity|crypto|binance|authenticator|passwords?|keepass|bitwarden|lastpass)/i;
const PACKAGE_RE = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/;
const SERIAL_RE = /^[A-Za-z0-9._:\-]{3,80}$/;
const KEYS = new Set(['HOME', 'BACK', 'APP_SWITCH', 'VOLUME_UP', 'VOLUME_DOWN', 'WAKEUP']);
const TEXT_RE = /^[A-Za-z0-9 .,@_\-?!:/]{1,200}$/;
const NUMBER_RE = /^\+?[0-9]{3,15}$/;
export const MAX_COORD = 5000;

export function levelOf(action) {
  if (BLOCKED_ACTIONS.has(action)) return LEVEL.BLOCKED;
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
    default: return action;
  }
}
