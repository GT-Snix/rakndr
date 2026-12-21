// Background worker: owns the state and the daily clock.
// Chrome runs this as a service worker, Firefox as a background script.

import { leftShorts, pet, shortsOpened, shortsSwiped } from "../core/state.js";
import { load, save, update } from "../core/store.js";

const TICK = "rakndr-tick";

async function start() {
  // load() applies any day rollover; saving it stores the result.
  await save(await load());
  // Wake up every minute so day rollovers and timers happen on time.
  await chrome.alarms.create(TICK, { periodInMinutes: 1 });
}

chrome.runtime.onInstalled.addListener(start);
chrome.runtime.onStartup.addListener(start);

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === TICK) update((state) => state);
});

// Pages and the popup talk to the background with small messages.
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  handle(msg).then(reply, (err) => reply({ error: String(err) }));
  return true; // reply comes later
});

async function handle(msg) {
  switch (msg?.type) {
    case "get-state":
      return load();
    case "set-settings":
      return update((s) => ({ ...s, settings: { ...s.settings, ...msg.settings } }));
    case "shorts-open":
      return update(shortsOpened);
    case "shorts-swipe":
      return update(shortsSwiped);
    case "shorts-leave":
      return update(leftShorts);
    case "pet":
      return update(pet);
    default:
      throw new Error(`unknown message: ${msg?.type}`);
  }
}
