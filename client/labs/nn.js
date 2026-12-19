// ZEARN Labs — a tiny real neural network (2 inputs -> H hidden -> 1 output).
// Same algorithm as the lesson's xor.py: sigmoid units, binary cross-entropy loss,
// full-batch gradient descent. Pure functions, no DOM, so it can be tested.

export const XOR_X = [[0, 0], [0, 1], [1, 0], [1, 1]];
export const XOR_Y = [0, 1, 1, 0];

export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normal(r) { // Box-Muller
  const u = Math.max(r(), 1e-12), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export const sig = x => 1 / (1 + Math.exp(-x));

export function createNet({ hidden = 2, seed = 1 } = {}) {
  const H = Math.max(1, Math.min(8, Math.round(hidden)));
  const r = rng(seed);
  return {
    H, seed, step: 0,
    W: Array.from({ length: 2 }, () => Array.from({ length: H }, () => normal(r))), // input -> hidden
    b: new Array(H).fill(0),
    V: Array.from({ length: H }, () => normal(r)), // hidden -> output
    c: 0,
  };
}

export function forward(net, x) {
  const h = net.b.map((bj, j) => sig(x[0] * net.W[0][j] + x[1] * net.W[1][j] + bj));
  const z = h.reduce((s, hj, j) => s + hj * net.V[j], net.c);
  return { h, p: sig(z) };
}

export function loss(net, X = XOR_X, Y = XOR_Y) {
  let l = 0;
  X.forEach((x, i) => {
    const p = Math.min(1 - 1e-12, Math.max(1e-12, forward(net, x).p));
    l += -(Y[i] * Math.log(p) + (1 - Y[i]) * Math.log(1 - p));
  });
  return l / X.length;
}

// Gradients of the mean cross-entropy loss. For a sigmoid output, dL/dz = (p - y) / N.
export function gradients(net, X = XOR_X, Y = XOR_Y) {
  const N = X.length, H = net.H;
  const gW = [new Array(H).fill(0), new Array(H).fill(0)];
  const gb = new Array(H).fill(0), gV = new Array(H).fill(0);
  let gc = 0;
  X.forEach((x, i) => {
    const { h, p } = forward(net, x);
    const d = (p - Y[i]) / N;
    gc += d;
    for (let j = 0; j < H; j++) {
      gV[j] += h[j] * d;
      const g = d * net.V[j] * h[j] * (1 - h[j]);
      gW[0][j] += x[0] * g; gW[1][j] += x[1] * g; gb[j] += g;
    }
  });
  return { gW, gb, gV, gc };
}

export function trainStep(net, lr = 1, X = XOR_X, Y = XOR_Y) {
  const { gW, gb, gV, gc } = gradients(net, X, Y);
  for (let j = 0; j < net.H; j++) {
    net.W[0][j] -= lr * gW[0][j]; net.W[1][j] -= lr * gW[1][j];
    net.b[j] -= lr * gb[j]; net.V[j] -= lr * gV[j];
  }
  net.c -= lr * gc;
  net.step++;
  return net;
}

export function predictions(net, X = XOR_X) { return X.map(x => forward(net, x).p); }
export function correctCount(net, X = XOR_X, Y = XOR_Y) {
  return predictions(net, X).filter((p, i) => (p >= 0.5 ? 1 : 0) === Y[i]).length;
}

export function train(net, steps, lr = 1) { for (let i = 0; i < steps; i++) trainStep(net, lr); return net; }
export function cloneNet(net) { return JSON.parse(JSON.stringify(net)); }

export const LESSON_SEED = 18;
