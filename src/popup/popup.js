import { levelFor, shortsLimit } from "../core/state.js";
import { play, poseFor } from "../art/dragon.js";
import { focusLeftMs, formatLeft } from "../core/focus.js";

const $ = (id) => document.getElementById(id);

let pose, stop;
function showPose(next) {
  if (next === pose) return;
  stop?.();
  pose = next;
  stop = play($("dragon"), pose);
}

let current, clock;
function render(state) {
  current = state;
  const { dragon, today, settings, streak } = state;
  showPose(poseFor(dragon));
  $("stage").textContent = dragon.stage === "egg"
    ? "An egg. Start a focus session to hatch it."
    : `${dragon.name ?? "Your dragon"} is a ${dragon.stage}.`;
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
  $("streak").textContent = `${streak.count} day${streak.count === 1 ? "" : "s"}`;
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
$("stop").addEventListener("click", async () => render(await chrome.runtime.sendMessage({ type: "focus-stop" })));
// Follow changes made elsewhere, like a session finishing while the popup is open.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.rakndr?.newValue) render(changes.rakndr.newValue);
});

render(await chrome.runtime.sendMessage({ type: "get-state" }));
