// Settings page. Opened from the popup, the pet's card, or the browser's
// extension settings.

import { play, poseFor } from "../art/pets.js";
import { aNoun, callIt } from "../core/species.js";
import { exportData } from "../core/settings.js";
import { levelFor, shortsLimit } from "../core/state.js";
import { askForPages, canSeePages } from "../core/access.js";

const $ = (id) => document.getElementById(id);
const send = (message) => chrome.runtime.sendMessage(message);
const set = async (settings) => render(await send({ type: "set-settings", settings }));

let current, shown, stopPet;
function render(state) {
  if (!state || state.error) return;
  current = state;
  const { dragon, settings, promise, friends } = state;
  const key = `${poseFor(dragon)}/${dragon.species}`;
  if (key !== shown) { stopPet?.(); shown = key; stopPet = play($("dragon"), poseFor(dragon), dragon.species); }
  $("who").textContent = dragon.stage === "egg" ? "Your egg hasn't hatched yet." : `${callIt(dragon)}, ${aNoun(dragon)}, level ${levelFor(dragon.xp)}.`;

  $("show").checked = !settings.hidden;
  for (const r of document.querySelectorAll('input[name="size"]')) r.checked = r.value === settings.size;
  for (const r of document.querySelectorAll('input[name="mode"]')) r.checked = r.value === settings.mode;
  if (document.activeElement !== $("quiet") && !$("quiet").dataset.dirty) $("quiet").value = settings.quietSites.join("\n");

  $("limit-free").hidden = !!promise;
  $("limit-promise").hidden = !promise;
  if (promise) $("limit-text").textContent = `Your promise: at most ${shortsLimit(state)} Shorts opens a day.`;
  else if (document.activeElement !== $("limit")) $("limit").value = settings.shortsLimit;

  $("notifications").checked = settings.notifications;
  $("friends-text").textContent = friends.on
    ? `On. Your code is ${friends.code}. ${friends.list.length} friend${friends.list.length === 1 ? "" : "s"} added.`
    : "Off. Nothing is shared.";
}

$("show").addEventListener("change", (e) => set({ hidden: !e.target.checked }));
for (const r of document.querySelectorAll('input[name="size"], input[name="mode"]')) {
  r.addEventListener("change", () => set({ [r.name]: r.value }));
}
$("notifications").addEventListener("change", (e) => set({ notifications: e.target.checked }));
$("limit").addEventListener("change", (e) => {
  const n = Math.round(Number(e.target.value));
  if (Number.isFinite(n) && n >= 0 && n <= 50) set({ shortsLimit: n });
  else e.target.value = current.settings.shortsLimit;
});

$("quiet").addEventListener("input", () => { $("quiet").dataset.dirty = "1"; $("quiet-said").textContent = ""; });
$("quiet-save").addEventListener("click", async () => {
  await set({ quietSites: $("quiet").value.split(/\n/) });
  delete $("quiet").dataset.dirty;
  $("quiet").value = current.settings.quietSites.join("\n");
  const n = current.settings.quietSites.length;
  $("quiet-said").textContent = n ? `Saved. It stays off ${n} site${n === 1 ? "" : "s"}.` : "Saved. It shows up everywhere.";
});

$("open-promise").addEventListener("click", () => send({ type: "open-promise" }));
$("open-friends").addEventListener("click", () => chrome.tabs.create({ url: chrome.runtime.getURL("friends/friends.html") }));

$("download").addEventListener("click", () => {
  const blob = new Blob([exportData(current, Date.now())], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `rakndr-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
});

// Two clicks, no pop-up dialog: the first arms the button for a few seconds.
let armTimer;
$("erase").addEventListener("click", async () => {
  const b = $("erase");
  if (!b.classList.contains("armed")) {
    b.classList.add("armed");
    b.textContent = "Click again to erase it all";
    $("erase-said").textContent = current.dragon.stage === "egg"
      ? "This resets everything to a new egg."
      : `${callIt(current.dragon)} will be gone for good, with your promise, streak and history. You'll start from a new egg.`;
    armTimer = setTimeout(disarm, 5000);
    return;
  }
  clearTimeout(armTimer);
  disarm();
  render(await send({ type: "erase-everything" }));
  $("erase-said").textContent = "Erased. A new egg is waiting.";
});
function disarm() {
  $("erase").classList.remove("armed");
  $("erase").textContent = "Erase everything";
  $("erase-said").textContent = "";
}

async function checkAccess() { $("access").hidden = await canSeePages(); }
$("access-fix").addEventListener("click", async () => { await askForPages(); checkAccess(); });

$("version").textContent = chrome.runtime.getManifest().version;
chrome.storage.onChanged.addListener((changes, area) => { if (area === "local" && changes.rakndr?.newValue) render(changes.rakndr.newValue); });
render(await send({ type: "get-state" }));
checkAccess();
