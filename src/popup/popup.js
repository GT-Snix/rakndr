import { levelFor, shortsLimit } from "../core/state.js";
import { play, poseFor } from "../art/pets.js";
import { aNoun } from "../core/species.js";
import { focusLeftMs, formatLeft } from "../core/focus.js";
import { promiseSentence } from "../core/promise.js";
import { ranking } from "../core/friends.js";
import { ordinal } from "../core/shorts.js";

const $ = (id) => document.getElementById(id);

let pose, stop;
function showPose(next) {
  next = `${next}/${current?.dragon.species}`;
  if (next === pose) return;
  stop?.();
  pose = next;
  stop = play($("dragon"), pose.split("/")[0], current?.dragon.species);
}

let current, clock;
function render(state) {
  current = state;
  const { dragon, today, settings, streak } = state;
  showPose(poseFor(dragon));
  $("stage").textContent = dragon.stage === "egg"
    ? "An egg. Finish a focus session to hatch it."
    : dragon.name ? `${dragon.name}, ${aNoun(dragon)}.` : `${aNoun(dragon)[0].toUpperCase()}${aNoun(dragon).slice(1)}. It needs a name.`;
  const p = state.promise;
  $("name-me").hidden = dragon.stage === "egg" || !!p;
  $("promise").hidden = !p;
  if (p) {
    $("promise-text").textContent = promiseSentence(p);
    $("promise-why").textContent = p.why ? `"${p.why}"` : "";
    $("promise-next").textContent = p.next ? `From tomorrow: ${promiseSentence(p.next)}` : "";
  }
  $("level").textContent = levelFor(dragon.xp);
  const goal = state.promise?.studyMinutes;
  $("studied").textContent = goal ? `${today.studyMinutes}/${goal} min` : `${today.studyMinutes} min`;
  $("idle").hidden = !!state.focus;
  $("running").hidden = !state.focus;
  clearInterval(clock);
  if (state.focus) {
    const tickClock = () => { $("left").textContent = formatLeft(focusLeftMs(current, Date.now())); };
    tickClock();
    clock = setInterval(tickClock, 1000);
  }
  $("shorts").textContent = `${today.shortsOpens}/${shortsLimit(state)}`;
  $("swiped").textContent = today.shortsSwiped;
  $("shorts-left").textContent = today.shortsLeft ?? 0;
  $("streak").textContent = `${streak.count} day${streak.count === 1 ? "" : "s"}`;
  const f = state.friends;
  if (!f.on) $("friends-rank").textContent = "Friends: off";
  else if (!f.list.length) $("friends-rank").textContent = "Friends: add your first";
  else {
    const ranked = ranking(state, Date.now()).filter((r) => r.stats && !r.stats.off);
    const place = ranked.findIndex((r) => r.me) + 1;
    $("friends-rank").textContent = `Friends: ${ordinal(place)} of ${ranked.length} this week`;
  }
  $("hidden").checked = settings.hidden;
  $("small").checked = settings.size === "small";
  $("roam").checked = settings.mode === "roam";
}

const toSettings = {
  hidden: (on) => ({ hidden: on }),
  small: (on) => ({ size: on ? "small" : "normal" }),
  roam: (on) => ({ mode: on ? "roam" : "sit" }),
};
for (const [id, settings] of Object.entries(toSettings)) {
  $(id).addEventListener("change", async (e) => {
    render(await chrome.runtime.sendMessage({ type: "set-settings", settings: settings(e.target.checked) }));
  });
}

for (const b of document.querySelectorAll("[data-minutes]")) {
  b.addEventListener("click", async () => {
    render(await chrome.runtime.sendMessage({ type: "focus-start", minutes: Number(b.dataset.minutes) }));
  });
}
for (const [id, page] of [["name-me", "promise"], ["promise-open", "promise"], ["friends", "friends"]]) {
  $(id).addEventListener("click", async () => {
    await chrome.tabs.create({ url: chrome.runtime.getURL(`${page}/${page}.html`) });
    window.close();
  });
}
$("settings").addEventListener("click", () => { chrome.runtime.openOptionsPage(); window.close(); });
$("stop").addEventListener("click", async () => render(await chrome.runtime.sendMessage({ type: "focus-stop" })));
// Follow changes made elsewhere, like a session finishing while the popup is open.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.rakndr?.newValue) render(changes.rakndr.newValue);
});

render(await chrome.runtime.sendMessage({ type: "get-state" }));
