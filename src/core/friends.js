// Friend codes and the leaderboard. No accounts and no server of ours:
// each install has its own Nostr key, posts a small signed summary to public
// Nostr relays, and reads its friends' summaries back.
//
// A friend code is the first 50 bits of your public key, written in
// Crockford base32 as XXXXX-XXXXX. Anyone can claim a code in a tag, so
// every summary is checked: valid signature, and a public key that really
// starts with that code. Once a friend is found, their key is pinned.

import { dayKey, levelFor } from "./state.js";
import { fromHex, sha256, sign, toHex, verify } from "./schnorr.js";
import { SPECIES_IDS } from "./species.js";

export const KIND = 30078;          // Nostr "app-specific data", replaceable per key + d tag
export const D_TAG = "rakndr";
export const SYNC_EVERY_MINUTES = 12 * 60;
export const FRIENDS_MAX = 50;
export const NICK_MAX = 20;
const EXPIRES_AFTER_S = 30 * 24 * 3600; // relays drop a summary nobody refreshed for a month

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford: no I, L, O, U

export function codeFor(pubkeyHex) {
  let bits = BigInt("0x" + pubkeyHex.slice(0, 13)) >> 2n; // 52 bits -> 50
  let out = "";
  for (let i = 0; i < 10; i++) {
    out = ALPHABET[Number(bits & 31n)] + out;
    bits >>= 5n;
  }
  return `${out.slice(0, 5)}-${out.slice(5)}`;
}

// What people type: any case, spaces or dashes, and the usual mix-ups.
export function parseCode(text) {
  const clean = String(text ?? "").toUpperCase().replace(/[\s-]/g, "")
    .replace(/[IL]/g, "1").replace(/O/g, "0");
  if (clean.length !== 10 || [...clean].some((c) => !ALPHABET.includes(c))) return null;
  return `${clean.slice(0, 5)}-${clean.slice(5)}`;
}

export function emptyFriends() {
  return { on: false, code: null, pubkey: null, list: [], lastSync: null, lastError: null };
}

// --- your own summary ------------------------------------------------------

// The last seven days, today included.
export function weekStats(state, now) {
  const keys = new Set();
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    keys.add(dayKey(d.getTime()));
  }
  const days = [...state.history.filter((d) => keys.has(d.date)), state.today];
  return {
    study: days.reduce((n, d) => n + (d.studyMinutes || 0), 0),
    shorts: days.reduce((n, d) => n + (d.shortsOpens || 0), 0),
    kept: days.filter((d) => d.kept).length,
    days: days.length,
  };
}

// Everything a friend gets to see. Nothing about which sites you visit.
export function summary(state, now) {
  const { dragon, streak } = state;
  return {
    v: 1,
    name: dragon.name ?? null,
    stage: dragon.stage,
    species: dragon.species ?? null,
    level: levelFor(dragon.xp),
    streak: streak.count,
    best: streak.best,
    week: weekStats(state, now),
  };
}

export async function eventId(ev) {
  const json = JSON.stringify([0, ev.pubkey, ev.created_at, ev.kind, ev.tags, ev.content]);
  return toHex(await sha256(new TextEncoder().encode(json)));
}

export async function signEvent(secretHex, pubkeyHex, { kind, tags, content }, now) {
  const ev = { pubkey: pubkeyHex, created_at: Math.floor(now / 1000), kind, tags, content };
  ev.id = await eventId(ev);
  ev.sig = toHex(await sign(fromHex(secretHex), fromHex(ev.id)));
  return ev;
}

// The summary as a signed Nostr event, or a "stopped sharing" one. Relays
// keep only the newest per key, so the "stopped" note replaces your numbers.
// (A NIP-09 deletion request would also delete that note, and then friends
// would just keep seeing your old numbers.)
export function summaryEvent(secretHex, state, now, { off = false } = {}) {
  const { pubkey, code } = state.friends;
  const content = JSON.stringify(off ? { v: 1, off: true } : summary(state, now));
  const tags = [["d", D_TAG], ["c", code], ["expiration", String(Math.floor(now / 1000) + EXPIRES_AFTER_S)]];
  return signEvent(secretHex, pubkey, { kind: KIND, tags, content }, now);
}

// --- reading friends -------------------------------------------------------

const isHex = (s, len) => typeof s === "string" && s.length === len && /^[0-9a-f]+$/.test(s);
const tag = (ev, name) => ev.tags?.find((t) => Array.isArray(t) && t[0] === name)?.[1];

export async function checkEvent(ev) {
  try {
    if (!ev || ev.kind !== KIND || !isHex(ev.pubkey, 64) || !isHex(ev.id, 64) || !isHex(ev.sig, 128)) return false;
    if (!Array.isArray(ev.tags) || typeof ev.content !== "string" || !Number.isInteger(ev.created_at)) return false;
    if (await eventId(ev) !== ev.id) return false;
    return await verify(fromHex(ev.pubkey), fromHex(ev.id), fromHex(ev.sig));
  } catch {
    return false;
  }
}

const num = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);

// Friends' summaries are written by other people: keep only what we expect.
export function readSummary(content) {
  let raw;
  try { raw = JSON.parse(content); } catch { return null; }
  if (!raw || typeof raw !== "object") return null;
  if (raw.off) return { off: true };
  const w = raw.week ?? {};
  return {
    name: typeof raw.name === "string" ? [...raw.name.trim()].slice(0, 20).join("") || null : null,
    stage: ["egg", "hatchling", "young", "adult"].includes(raw.stage) ? raw.stage : "egg",
    species: SPECIES_IDS.includes(raw.species) ? raw.species : null,
    level: num(raw.level, 999) || 1,
    streak: num(raw.streak, 100000),
    best: num(raw.best, 100000),
    week: { study: num(w.study, 7 * 24 * 60), shorts: num(w.shorts, 100000), kept: num(w.kept, 7), days: num(w.days, 7) },
  };
}

// Matches the events relays sent back to your friends list.
// Returns the new list.
export async function applyEvents(list, events) {
  const best = new Map(); // code -> newest valid event
  for (const ev of events) {
    const code = tag(ev, "c");
    const friend = list.find((f) => f.code === code);
    if (!friend || tag(ev, "d") !== D_TAG || codeFor(ev.pubkey) !== code) continue;
    if (friend.pubkey && friend.pubkey !== ev.pubkey) continue; // pinned to the first key seen
    const seen = best.get(code);
    if (seen && seen.created_at >= ev.created_at) continue;
    if (!(await checkEvent(ev))) continue;
    best.set(code, ev);
  }
  return list.map((f) => {
    const ev = best.get(f.code);
    if (!ev || (f.updatedAt && f.updatedAt >= ev.created_at * 1000)) return f;
    const stats = readSummary(ev.content);
    return stats ? { ...f, pubkey: ev.pubkey, stats, updatedAt: ev.created_at * 1000 } : f;
  });
}

// --- your list -------------------------------------------------------------

export function addFriend(state, input, now) {
  const code = parseCode(input.code);
  const f = state.friends;
  if (!code) return { error: "That doesn't look like a friend code. They look like 7KQ2M-XD94A." };
  if (code === f.code) return { error: "That's your own code. Send it to a friend instead." };
  if (f.list.some((x) => x.code === code)) return { error: "They're already on your list." };
  if (f.list.length >= FRIENDS_MAX) return { error: `That's ${FRIENDS_MAX} friends already.` };
  const nick = [...String(input.nick ?? "").trim().replace(/\s+/g, " ")].slice(0, NICK_MAX).join("");
  const friend = { code, nick: nick || null, pubkey: null, stats: null, updatedAt: null, addedAt: now };
  return { state: { ...state, friends: { ...f, list: [...f.list, friend] } } };
}

export function removeFriend(state, code) {
  const f = state.friends;
  return { ...state, friends: { ...f, list: f.list.filter((x) => x.code !== code) } };
}

// Everyone with numbers, you included, best week first.
export function ranking(state, now) {
  const me = { me: true, code: state.friends.code, label: "You", stats: { ...summary(state, now) }, updatedAt: now };
  const rows = [me, ...state.friends.list.map((f) => ({
    code: f.code,
    label: f.nick ?? f.stats?.name ?? f.code,
    stats: f.stats,
    updatedAt: f.updatedAt,
  }))];
  const score = (r) => (r.stats && !r.stats.off ? r.stats.week : null);
  return rows.sort((a, b) => {
    const sa = score(a), sb = score(b);
    if (!sa || !sb) return sa ? -1 : sb ? 1 : 0;
    return sb.study - sa.study || sb.kept - sa.kept || sa.shorts - sb.shorts;
  });
}
