// Background worker: owns the state and the daily clock.
// Chrome runs this as a service worker, Firefox as a background script.

import { leftShorts, pet, shortsOpened, shortsSwiped } from "../core/state.js";
import { finishFocus, passTime, startFocus } from "../core/focus.js";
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

const FOCUS = "rakndr-focus";

// Every minute: time passes for the dragon, and a finished session pays out.
// Sessions are also finished by their own alarm, so they end on the second.
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === TICK || alarm.name === FOCUS) tick();
});

async function tick() {
  let result = null;
  await update((state, now) => {
    const done = finishFocus(passTime(state, now), now);
    result = done.result;
    return done.state;
  });
  if (result) notifyFinished(result);
}

async function stopFocus() {
  let result = null;
  const state = await update((s, now) => {
    const done = finishFocus(passTime(s, now), now, { early: true });
    result = done.result;
    return done.state;
  });
  await chrome.alarms.clear(FOCUS);
  if (result?.levelUp) notify("Level up", `Your dragon reached level ${result.levelUp}.`);
  return state;
}

async function beginFocus(minutes) {
  const state = await update((s, now) => startFocus(passTime(s, now), minutes, now));
  await chrome.alarms.create(FOCUS, { when: state.focus.endsAt });
  return state;
}

function notifyFinished({ minutes, xp, levelUp }) {
  const more = levelUp ? ` Your dragon reached level ${levelUp}!` : "";
  notify("Focus session done", `${minutes} minutes, +${xp} XP. Your dragon ate well.${more}`);
}

async function notify(title, message) {
  const { settings } = await load();
  if (!settings.notifications) return;
  chrome.notifications.create({
    type: "basic",
    iconUrl: chrome.runtime.getURL("icons/icon-128.png"),
    title,
    message,
  });
}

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
    case "focus-start":
      return beginFocus(msg.minutes);
    case "focus-stop":
      return stopFocus();
    case "pet":
      return update(pet);
    default:
      throw new Error(`unknown message: ${msg?.type}`);
  }
}
