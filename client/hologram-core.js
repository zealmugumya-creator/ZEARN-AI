/**
 * ZEARN hologram avatar: pure logic (no DOM, no WebGL) so it can be unit tested.
 * Rendering lives in hologram.html. Visuals come from this validated data only;
 * nothing here ever evaluates code.
 */

export const AVATAR_STATES = ['idle', 'listening', 'thinking', 'speaking', 'pointing', 'walking', 'sitting'];

export const CLOTHING = {
  suit: { jacket: true, shirt: true, tie: false },
  suit_tie: { jacket: true, shirt: true, tie: true },
  shirt: { jacket: false, shirt: true, tie: false },
};
export const HAIR_STYLES = ['short', 'textured', 'bald', 'long'];
export const ANIMATION_STYLES = ['calm', 'natural', 'energetic'];

export const DEFAULT_PROFILE = Object.freeze({
  clothing: 'suit',
  hair: 'textured',
  primary: '#3ce3b0',
  accent: '#3bc9ff',
  height: 1.0,
  animationStyle: 'natural',
  voice: 'charon',
});

const HEX = /^#[0-9a-f]{6}$/i;
const VOICES = ['achird', 'sulafat', 'charon'];

/** Returns a safe profile: unknown or invalid values fall back to defaults. */
export function validateProfile(input) {
  const src = input && typeof input === 'object' ? input : {};
  const d = DEFAULT_PROFILE;
  const height = Number(src.height);
  return {
    clothing: Object.prototype.hasOwnProperty.call(CLOTHING, src.clothing) ? src.clothing : d.clothing,
    hair: HAIR_STYLES.includes(src.hair) ? src.hair : d.hair,
    primary: typeof src.primary === 'string' && HEX.test(src.primary) ? src.primary : d.primary,
    accent: typeof src.accent === 'string' && HEX.test(src.accent) ? src.accent : d.accent,
    height: Number.isFinite(height) ? Math.min(1.15, Math.max(0.85, height)) : d.height,
    animationStyle: ANIMATION_STYLES.includes(src.animationStyle) ? src.animationStyle : d.animationStyle,
    voice: VOICES.includes(src.voice) ? src.voice : d.voice,
  };
}

/**
 * State machine with a blend value. `weights` always sums to 1 and moves
 * smoothly toward the target state so the renderer can blend poses.
 */
export function createAvatarState(initial = 'idle') {
  let target = AVATAR_STATES.includes(initial) ? initial : 'idle';
  const weights = Object.fromEntries(AVATAR_STATES.map(s => [s, s === target ? 1 : 0]));
  return {
    get target() { return target; },
    weights,
    set(next) {
      if (!AVATAR_STATES.includes(next)) return false;
      target = next;
      return true;
    },
    update(dt, blendSeconds = 0.35) {
      const k = Math.min(1, Math.max(0, dt) / Math.max(0.01, blendSeconds));
      let sum = 0;
      for (const s of AVATAR_STATES) {
        const goal = s === target ? 1 : 0;
        weights[s] += (goal - weights[s]) * k;
        if (weights[s] < 0.001) weights[s] = 0;
        sum += weights[s];
      }
      if (sum > 0) for (const s of AVATAR_STATES) weights[s] /= sum;
      return weights;
    },
  };
}

/** Smooths a raw 0..1 audio level into a mouth opening (fast attack, slower release). */
export function createMouthSmoother() {
  let value = 0;
  return {
    update(level, dt) {
      const goal = Math.min(1, Math.max(0, Number.isFinite(level) ? level : 0));
      const rate = goal > value ? 18 : 9;
      value += (goal - value) * Math.min(1, rate * Math.max(0, dt));
      return value;
    },
    get value() { return value; },
  };
}

/** RMS of a Uint8 time-domain analyser buffer (128 = silence) mapped to 0..1. */
export function levelFromTimeDomain(bytes) {
  if (!bytes || !bytes.length) return 0;
  let sum = 0;
  for (let i = 0; i < bytes.length; i++) {
    const v = (bytes[i] - 128) / 128;
    sum += v * v;
  }
  return Math.min(1, Math.sqrt(sum / bytes.length) * 3.2);
}

export const QUALITY_LEVELS = [
  { name: 'low', pointScale: 0.35, pixelRatio: 1, lines: false },
  { name: 'medium', pointScale: 0.65, pixelRatio: 1.25, lines: true },
  { name: 'high', pointScale: 1, pixelRatio: 1.75, lines: true },
];

/** Adaptive quality: step down on slow frames, step up only after a long stable run. */
export function createQualityController(startIndex = 2) {
  let index = Math.min(QUALITY_LEVELS.length - 1, Math.max(0, startIndex));
  const frames = [];
  let cooldown = 0;
  return {
    get level() { return QUALITY_LEVELS[index]; },
    sample(frameMs) {
      if (!Number.isFinite(frameMs) || frameMs <= 0) return this.level;
      frames.push(frameMs);
      if (frames.length > 90) frames.shift();
      if (cooldown > 0) { cooldown--; return this.level; }
      if (frames.length < 45) return this.level;
      const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
      if (avg > 24 && index > 0) { index--; frames.length = 0; cooldown = 90; }
      else if (avg < 12 && frames.length >= 90 && index < QUALITY_LEVELS.length - 1) { index++; frames.length = 0; cooldown = 240; }
      return this.level;
    },
  };
}

/** Procedural pose in radians for a joint set, blended across state weights. */
export function computePose(weights, t, style = 'natural', mouth = 0) {
  const amp = style === 'calm' ? 0.7 : style === 'energetic' ? 1.35 : 1;
  const w = weights;
  const breathe = Math.sin(t * 1.6) * 0.012 * amp;
  const sway = Math.sin(t * 0.7) * 0.02 * amp;
  const walkPhase = t * 4.2;
  const pose = {
    chestY: breathe,
    hipsX: sway * (1 - w.walking),
    headX: 0, headY: 0, headZ: 0,
    armL: { x: 0.04, z: 0.06 }, armR: { x: 0.04, z: -0.06 },
    foreL: 0.08, foreR: 0.08,
    legL: 0, legR: 0, kneeL: 0, kneeR: 0,
    hipsY: 0, sit: w.sitting,
    mouth,
  };
  // listening: head tilts toward the user and nods slowly
  pose.headZ += w.listening * 0.1;
  pose.headX += w.listening * (0.04 + Math.sin(t * 1.1) * 0.03 * amp);
  // thinking: looks up and away, hand toward chin
  pose.headY += w.thinking * (0.35 + Math.sin(t * 0.9) * 0.05);
  pose.headX -= w.thinking * 0.12;
  pose.armR.x += w.thinking * -1.15; pose.foreR += w.thinking * -1.1;
  // speaking: small head motion and gesturing hand
  pose.headY += w.speaking * Math.sin(t * 1.7) * 0.08 * amp;
  pose.headX += w.speaking * Math.sin(t * 2.3) * 0.04 * amp;
  pose.armL.x += w.speaking * (-0.35 + Math.sin(t * 2.1) * 0.18 * amp); pose.foreL += w.speaking * -0.6;
  // pointing: right arm extended forward-out
  pose.armR.x += w.pointing * -1.35; pose.armR.z += w.pointing * -0.15; pose.foreR += w.pointing * -0.1;
  pose.headY += w.pointing * -0.2;
  // walking: leg and arm swing
  const swing = Math.sin(walkPhase) * w.walking;
  pose.legL = swing * 0.55; pose.legR = -swing * 0.55;
  pose.kneeL = Math.max(0, -Math.sin(walkPhase)) * w.walking * 0.6;
  pose.kneeR = Math.max(0, Math.sin(walkPhase)) * w.walking * 0.6;
  pose.armL.x += -swing * 0.45; pose.armR.x += swing * 0.45;
  pose.hipsY = Math.abs(Math.sin(walkPhase)) * 0.025 * w.walking;
  // sitting: thighs forward, knees bent
  pose.legL += -1.45 * w.sitting; pose.legR += -1.45 * w.sitting;
  pose.kneeL += 1.5 * w.sitting; pose.kneeR += 1.5 * w.sitting;
  return pose;
}

/** Blink timing: returns eyelid closure 0..1 for time t with a deterministic schedule. */
export function blinkAmount(t) {
  const period = 3.4;
  const phase = (t % period);
  const start = period - 0.18;
  if (phase < start) return 0;
  const p = (phase - start) / 0.18;
  return Math.sin(Math.min(1, p) * Math.PI);
}
