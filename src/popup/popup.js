import { levelFor, shortsLimit } from "../core/state.js";
import { play, poseFor } from "../art/dragon.js";

const $ = (id) => document.getElementById(id);

let pose, stop;
function showPose(next) {
  if (next === pose) return;
  stop?.();
  pose = next;
  stop = play($("dragon"), pose);
}

function render(state) {
  const { dragon, today, settings, streak } = state;
  showPose(poseFor(dragon));
  $("stage").textContent = dragon.stage === "egg"
    ? "An egg. Start a focus session to hatch it."
    : `${dragon.name ?? "Your dragon"} is a ${dragon.stage}.`;
  $("level").textContent = levelFor(dragon.xp);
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

render(await chrome.runtime.sendMessage({ type: "get-state" }));
