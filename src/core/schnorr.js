// BIP-340 Schnorr signatures on secp256k1, the signatures Nostr uses.
// Browsers don't have this curve built in, so here it is in plain BigInt
// math, checked in test/schnorr.test.mjs against the BIP-340 test vectors.
// Not constant-time. Fine for signing leaderboard stats; don't reuse it
// for anything that guards money.

const P = 2n ** 256n - 2n ** 32n - 977n;
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const G = [
  0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n,
  0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n,
];

const mod = (a, m = P) => ((a % m) + m) % m;

function pow(base, exp, m = P) {
  let result = 1n;
  base = mod(base, m);
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % m;
    base = (base * base) % m;
    exp >>= 1n;
  }
  return result;
}

const inv = (a) => pow(a, P - 2n);

// Points in Jacobian coordinates [X, Y, Z]; Z = 0 is the point at infinity.
const INFINITY = [0n, 1n, 0n];
const toJ = ([x, y]) => [x, y, 1n];

function double([X, Y, Z]) {
  if (Z === 0n || Y === 0n) return INFINITY;
  const YY = (Y * Y) % P;
  const S = (4n * X * YY) % P;
  const M = (3n * X * X) % P;
  const X3 = mod(M * M - 2n * S);
  return [X3, mod(M * (S - X3) - 8n * YY * YY), (2n * Y * Z) % P];
}

function add(a, b) {
  if (a[2] === 0n) return b;
  if (b[2] === 0n) return a;
  const [X1, Y1, Z1] = a, [X2, Y2, Z2] = b;
  const Z1Z1 = (Z1 * Z1) % P, Z2Z2 = (Z2 * Z2) % P;
  const U1 = (X1 * Z2Z2) % P, U2 = (X2 * Z1Z1) % P;
  const S1 = (Y1 * Z2 * Z2Z2) % P, S2 = (Y2 * Z1 * Z1Z1) % P;
  if (U1 === U2) return S1 === S2 ? double(a) : INFINITY;
  const H = mod(U2 - U1), R = mod(S2 - S1);
  const HH = (H * H) % P, HHH = (H * HH) % P, V = (U1 * HH) % P;
  const X3 = mod(R * R - HHH - 2n * V);
  return [X3, mod(R * (V - X3) - S1 * HHH), (H * Z1 * Z2) % P];
}

function multiply(point, k) {
  let result = INFINITY, addend = toJ(point);
  while (k > 0n) {
    if (k & 1n) result = add(result, addend);
    addend = double(addend);
    k >>= 1n;
  }
  return result;
}

// Back to [x, y], or null for infinity.
function affine([X, Y, Z]) {
  if (Z === 0n) return null;
  const zi = inv(Z), zi2 = (zi * zi) % P;
  return [(X * zi2) % P, (Y * zi2 * zi) % P];
}

function liftX(x) {
  if (x >= P) return null;
  const c = mod(x ** 3n + 7n);
  const y = pow(c, (P + 1n) / 4n);
  if ((y * y) % P !== c) return null;
  return [x, y % 2n === 0n ? y : P - y];
}

// --- bytes -----------------------------------------------------------------

export const toHex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
export function fromHex(hex) {
  if (typeof hex !== "string" || hex.length % 2 || /[^0-9a-f]/i.test(hex)) throw new Error("bad hex");
  return Uint8Array.from(hex.match(/../g) ?? [], (h) => parseInt(h, 16));
}
const toInt = (bytes) => BigInt("0x" + (toHex(bytes) || "0"));
const toBytes = (n) => fromHex(n.toString(16).padStart(64, "0"));
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};

export async function sha256(bytes) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}

const tags = new Map();
async function taggedHash(tag, ...parts) {
  if (!tags.has(tag)) tags.set(tag, await sha256(new TextEncoder().encode(tag)));
  const t = tags.get(tag);
  return sha256(concat(t, t, ...parts));
}

// --- BIP-340 -----------------------------------------------------------------

// The x-only public key for a 32-byte secret key.
export function publicKey(secret) {
  const d = toInt(secret);
  if (d <= 0n || d >= N) throw new Error("bad secret key");
  return toBytes(affine(multiply(G, d))[0]);
}

export async function sign(secret, message, aux = crypto.getRandomValues(new Uint8Array(32))) {
  const d0 = toInt(secret);
  if (d0 <= 0n || d0 >= N) throw new Error("bad secret key");
  const [px, py] = affine(multiply(G, d0));
  const d = py % 2n === 0n ? d0 : N - d0;
  const masked = toBytes(d ^ toInt(await taggedHash("BIP0340/aux", aux)));
  const k0 = mod(toInt(await taggedHash("BIP0340/nonce", masked, toBytes(px), message)), N);
  if (k0 === 0n) throw new Error("bad nonce");
  const [rx, ry] = affine(multiply(G, k0));
  const k = ry % 2n === 0n ? k0 : N - k0;
  const e = mod(toInt(await taggedHash("BIP0340/challenge", toBytes(rx), toBytes(px), message)), N);
  return concat(toBytes(rx), toBytes(mod(k + e * d, N)));
}

export async function verify(publicKeyBytes, message, signature) {
  if (publicKeyBytes.length !== 32 || signature.length !== 64) return false;
  const point = liftX(toInt(publicKeyBytes));
  if (!point) return false;
  const r = toInt(signature.subarray(0, 32)), s = toInt(signature.subarray(32));
  if (r >= P || s >= N) return false;
  const e = mod(toInt(await taggedHash("BIP0340/challenge", signature.subarray(0, 32), publicKeyBytes, message)), N);
  const R = affine(add(multiply(G, s), multiply(point, N - e)));
  return !!R && R[1] % 2n === 0n && R[0] === r;
}

export function randomSecret() {
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const n = toInt(bytes);
    if (n > 0n && n < N) return bytes;
  }
}
