// The friends page: turn sharing on, your code, add friends, the leaderboard.

import { ranking } from "../core/friends.js";
import { play, poseFor } from "../art/pets.js";
import { SPECIES_INFO, callIt } from "../core/species.js";

const $ = (id) => document.getElementById(id);
const send = (message) => chrome.runtime.sendMessage(message);
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };

function ago(time, now = Date.now()) {
  const m = Math.round((now - time) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} hour${h === 1 ? "" : "s"} ago`;
  return `${Math.round(h / 24)} days ago`;
}

let current, pose, stopDragon;
function render(state) {
  if (!state || state.error) return;
  current = state;
  const next = `${poseFor(state.dragon)}/${state.dragon.species}`;
  if (next !== pose) { stopDragon?.(); pose = next; stopDragon = play($("dragon"), poseFor(state.dragon), state.dragon.species); }
  const f = state.friends;
  $("off").hidden = f.on;
  $("on").hidden = !f.on;
  if (!f.on) return;
  $("code").textContent = f.code;

  const rows = ranking(state, Date.now());
  let place = 0;
  $("rows").replaceChildren(...rows.map((r) => {
    const s = r.stats;
    const who = el("td", "who", el("b", "", r.label));
    if (r.me) who.append(el("span", "", `${callIt(state.dragon)}, level ${s.level}`));
    else if (s && !s.off) {
      const noun = s.stage === "egg" ? "an egg" : SPECIES_INFO[s.species]?.noun ?? "pet";
      who.append(el("span", "", `${s.name ? `${s.name}, ${noun}` : noun[0].toUpperCase() + noun.slice(1)}, level ${s.level} · ${ago(r.updatedAt)}`));
    }
    const remove = el("td");
    if (!r.me) {
      const x = el("button", "x", "×");
      x.type = "button";
      x.title = x.ariaLabel = `Remove ${r.label}`;
      x.addEventListener("click", async () => render(await send({ type: "friends-remove", code: r.code })));
      remove.append(x);
    }
    if (!s || s.off) {
      const why = s?.off ? "Stopped sharing." : `Not found yet. They need to add Rakndr and turn on sharing. Code ${r.code}.`;
      const wait = el("td", "wait", why);
      wait.colSpan = 4;
      return el("tr", "", el("td", "", "–"), who, wait, remove);
    }
    place += 1;
    const tr = el("tr", r.me ? "me" : "",
      el("td", "", String(place)), who,
      el("td", "", `${s.week.study} min`),
      el("td", "", `${s.week.kept}/7`),
      el("td", "", String(s.week.shorts)),
      el("td", "", `${s.streak} d`),
      remove);
    return tr;
  }));
  $("empty").hidden = f.list.length > 0;
  $("sync").textContent = f.lastSync
    ? `Last refreshed ${ago(f.lastSync)}. Refreshes on its own every 12 hours.`
    : "Not refreshed yet.";
  $("sync-error").textContent = f.lastError ?? "";
}

async function busy(button, work) {
  button.disabled = true;
  try { return await work(); } finally { button.disabled = false; }
}

$("turn-on").addEventListener("click", (e) => busy(e.currentTarget, async () => render(await send({ type: "friends-on" }))));
$("turn-off").addEventListener("click", (e) => busy(e.currentTarget, async () => render(await send({ type: "friends-off" }))));
$("refresh").addEventListener("click", (e) => busy(e.currentTarget, async () => render(await send({ type: "friends-refresh" }))));
$("copy").addEventListener("click", async () => {
  await navigator.clipboard.writeText(current.friends.code);
  $("copy").textContent = "Copied";
  setTimeout(() => { $("copy").textContent = "Copy"; }, 1500);
});
$("add").addEventListener("submit", (e) => {
  e.preventDefault();
  busy(e.submitter ?? $("add").querySelector("button"), async () => {
    $("add-error").textContent = "";
    const reply = await send({ type: "friends-add", code: $("friend-code").value, nick: $("friend-nick").value });
    if (reply?.error) { $("add-error").textContent = reply.error; return; }
    $("friend-code").value = $("friend-nick").value = "";
    render(reply);
  });
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.rakndr?.newValue) render(changes.rakndr.newValue);
});

render(await send({ type: "get-state" }));
