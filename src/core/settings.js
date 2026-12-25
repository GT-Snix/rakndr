// Settings: checking what's sent in, and the list of quiet sites where the
// pet stays off the page. The Shorts question still runs everywhere; quiet
// sites only hide the pet.

export const QUIET_MAX = 50;

// One site per line, or separated by commas or spaces. Accepts full links
// and keeps only the host: "https://docs.google.com/x" -> "docs.google.com".
// A site needs a dot in it, so stray words are dropped.
export function parseSites(text) {
  const out = [];
  for (const raw of String(text ?? "").split(/[\s,]+/)) {
    let s = raw.trim().toLowerCase();
    if (!s) continue;
    s = s.replace(/^[a-z]+:\/\//, "").replace(/[/?#].*$/, "").replace(/:\d+$/, "").replace(/^\*\./, "").replace(/^www\./, "");
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s) || s.length > 253) continue;
    if (!out.includes(s)) out.push(s);
  }
  return out.slice(0, QUIET_MAX);
}

// Is this page's host on the list? "google.com" covers "docs.google.com" too.
export function isQuiet(hostname, sites) {
  const host = String(hostname ?? "").toLowerCase().replace(/^www\./, "");
  return (sites ?? []).some((s) => host === s || host.endsWith("." + s));
}

// Keep only known settings with sensible values. Anything else is dropped.
export function cleanSettings(patch) {
  const p = patch && typeof patch === "object" ? patch : {};
  const out = {};
  if (typeof p.hidden === "boolean") out.hidden = p.hidden;
  if (p.size === "normal" || p.size === "small") out.size = p.size;
  if (p.mode === "sit" || p.mode === "roam") out.mode = p.mode;
  if (typeof p.notifications === "boolean") out.notifications = p.notifications;
  if (Number.isInteger(p.shortsLimit) && p.shortsLimit >= 0 && p.shortsLimit <= 50) out.shortsLimit = p.shortsLimit;
  if (p.spot && Number.isFinite(p.spot.x) && Number.isFinite(p.spot.y)) {
    out.spot = { x: Math.min(1, Math.max(0, p.spot.x)), y: Math.min(1, Math.max(0, p.spot.y)) };
  }
  if (Array.isArray(p.quietSites)) out.quietSites = parseSites(p.quietSites.join("\n"));
  return out;
}

// What "Download my data" saves: the state, never the friends secret key
// (that lives under its own storage key and isn't included).
export function exportData(state, now) {
  return JSON.stringify({ app: "rakndr", exportedAt: new Date(now).toISOString(), state }, null, 2);
}
