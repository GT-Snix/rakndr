// First page anyone sees, right after installing.

import { play } from "../art/pets.js";
import { askForPages, canSeePages } from "../core/access.js";

const $ = (id) => document.getElementById(id);
const send = (message) => chrome.runtime.sendMessage(message);

play($("dragon"), "egg");

function showRunning() {
  $("start-box").hidden = true;
  $("started").hidden = false;
}

$("start").addEventListener("click", async () => {
  const state = await send({ type: "focus-start", minutes: 25 });
  if (state && !state.error) showRunning();
});
$("settings").addEventListener("click", () => chrome.runtime.openOptionsPage());

async function checkAccess() { $("access").hidden = await canSeePages(); }
$("access-fix").addEventListener("click", async () => { await askForPages(); checkAccess(); });

const state = await send({ type: "get-state" });
if (state?.focus) showRunning();
if (state && state.dragon.stage !== "egg") {
  // Reinstalled over an old pet: nothing to welcome.
  $("start-box").hidden = true;
}
checkAccess();
