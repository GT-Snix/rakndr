import { levelFor } from "../core/state.js";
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
  $("shorts").textContent = `${today.shortsOpens}/${state.promise?.shortsLimit ?? settings.shortsLimit}`;
  $("streak").textContent = `${streak.count} day${streak.count === 1 ? "" : "s"}`;
  $("hidden").checked = settings.hidden;
}

$("hidden").addEventListener("change", async (e) => {
  render(await chrome.runtime.sendMessage({ type: "set-settings", settings: { hidden: e.target.checked } }));
});

render(await chrome.runtime.sendMessage({ type: "get-state" }));
