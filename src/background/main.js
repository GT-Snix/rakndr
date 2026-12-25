// Background worker: owns the state and the daily clock.
// Chrome runs this as a service worker, Firefox as a background script.

import { leftShorts, pet, shortsOpened, shortsSwiped } from "../core/state.js";
import { finishFocus, passTime, startFocus } from "../core/focus.js";
import { makePromise, reminders } from "../core/promise.js";
import { callIt, nounFor } from "../core/species.js";
import { load, save, update } from "../core/store.js";
import { cleanSettings } from "../core/settings.js";
import {
  D_TAG, KIND, SYNC_EVERY_MINUTES, addFriend, applyEvents, codeFor, removeFriend, summaryEvent,
} from "../core/friends.js";
import { publicKey, randomSecret, toHex } from "../core/schnorr.js";
import { exchange } from "./relays.js";

const TICK = "rakndr-tick";

async function start() {
  // load() applies any day rollover; saving it stores the result.
  await save(await load());
  // Wake up every minute so day rollovers and timers happen on time.
  await chrome.alarms.create(TICK, { periodInMinutes: 1 });
  await chrome.alarms.create(FRIENDS, { periodInMinutes: SYNC_EVERY_MINUTES, delayInMinutes: 1 });
}

const FRIENDS = "rakndr-friends";

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  await start();
  // First install: say hello properly, once.
  if (reason === "install") chrome.tabs.create({ url: chrome.runtime.getURL("welcome/welcome.html") });
});
chrome.runtime.onStartup.addListener(start);

const FOCUS = "rakndr-focus";

// Every minute: time passes for the dragon, and a finished session pays out.
// Sessions are also finished by their own alarm, so they end on the second.
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === TICK || alarm.name === FOCUS) tick();
  if (alarm.name === FRIENDS) syncFriends();
});

// Every minute: time passes, a finished session pays out, reminders go out.
async function tick() {
  let result = null, notes = [];
  await update((state, now) => {
    const done = finishFocus(passTime(state, now), now);
    result = done.result;
    const due = reminders(done.state, now);
    notes = due.notes;
    return due.state;
  });
  if (result) notifyFinished(result, (await load()).dragon);
  for (const n of notes) notify(n.title, n.message, n.id);
}

async function stopFocus() {
  let result = null;
  const state = await update((s, now) => {
    const done = finishFocus(passTime(s, now), now, { early: true });
    result = done.result;
    return done.state;
  });
  await chrome.alarms.clear(FOCUS);
  if (result?.levelUp) notify("Level up", `${callIt(state.dragon)} reached level ${result.levelUp}.`);
  return state;
}

async function beginFocus(minutes) {
  const state = await update((s, now) => startFocus(passTime(s, now), minutes, now));
  await chrome.alarms.create(FOCUS, { when: state.focus.endsAt });
  return state;
}

function notifyFinished({ minutes, xp, levelUp, hatched }, pet) {
  if (hatched) {
    // The big moment: open the page where you name it and make your promise.
    notify("Your egg hatched", `${minutes} minutes of focus did it. It's a ${nounFor(pet)}! Come and give it a name.`, "rakndr-hatched");
    openPromise();
    return;
  }
  const who = callIt(pet);
  const more = levelUp ? ` ${who} reached level ${levelUp}!` : "";
  notify("Focus session done", `${minutes} minutes, +${xp} XP. ${who} ate well.${more}`);
}

const PROMISE_PAGE = "promise/promise.html";
function openPromise() {
  return chrome.tabs.create({ url: chrome.runtime.getURL(PROMISE_PAGE) });
}

// Clicking a notification about the promise opens it.
chrome.notifications.onClicked.addListener((id) => {
  chrome.notifications.clear(id);
  if (id === "rakndr-hatched" || id === "rakndr-day") openPromise();
});

async function notify(title, message, id = "") {
  const { settings } = await load();
  if (!settings.notifications) return;
  chrome.notifications.create(id, {
    type: "basic",
    iconUrl: chrome.runtime.getURL("icons/icon-128.png"),
    title,
    message,
  });
}

// Start over: tell friends you stopped, forget everything, and lay a new egg.
async function eraseEverything() {
  const state = await load();
  if (state.friends.on) await friendsOff().catch(() => {});
  await chrome.alarms.clearAll();
  await chrome.storage.local.clear();
  await start();
  return load();
}

// --- friends --------------------------------------------------------------

// The secret key lives under its own storage key, so it never travels with
// the state that pages and the popup are sent.
const KEY_STORE = "rakndr-key";
async function secretKey() {
  const got = (await chrome.storage.local.get(KEY_STORE))[KEY_STORE];
  if (got) return got;
  const secret = toHex(randomSecret());
  await chrome.storage.local.set({ [KEY_STORE]: secret });
  return secret;
}

async function friendsOn() {
  const secret = await secretKey();
  const pubkey = toHex(publicKey(Uint8Array.from(secret.match(/../g), (h) => parseInt(h, 16))));
  await update((s) => ({ ...s, friends: { ...s.friends, on: true, pubkey, code: codeFor(pubkey) } }));
  return syncFriends({ force: true });
}

async function friendsOff() {
  const state = await load();
  if (state.friends.pubkey) {
    const secret = await secretKey();
    // Replace the summary with "stopped sharing". It must be newer than the
    // last summary, or relays keep that one.
    const now = Math.max(Date.now(), (state.friends.lastSync ?? 0) + 1000);
    await exchange({ publish: [await summaryEvent(secret, state, now, { off: true })] });
  }
  return update((s) => ({ ...s, friends: { ...s.friends, on: false } }));
}

// Post your summary and read your friends'. Every 12 hours, or when asked.
let syncing = null;
const MANUAL_GAP_MS = 60_000;
function syncFriends({ force = false } = {}) {
  syncing ??= (async () => {
    try {
      const state = await load();
      const f = state.friends;
      if (!f.on || !f.pubkey) return state;
      if (!force && f.lastSync && Date.now() - f.lastSync < MANUAL_GAP_MS) return state;
      const secret = await secretKey();
      const now = Date.now();
      const codes = f.list.map((x) => x.code);
      const filter = codes.length ? { kinds: [KIND], "#d": [D_TAG], "#c": codes, limit: 200 } : null;
      const got = await exchange({ publish: [await summaryEvent(secret, state, now)], filter });
      const error = got.reached === 0 ? "Couldn't reach any relay. Are you online?" : null;
      const latest = await load();
      const list = await applyEvents(latest.friends.list, got.events);
      return update((s) => ({
        ...s,
        friends: { ...s.friends, list: mergeList(s.friends.list, list), lastSync: error ? s.friends.lastSync : now, lastError: error },
      }));
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

// Keep friends added or removed while the relays were answering.
const mergeList = (current, fetched) => current.map((f) => fetched.find((x) => x.code === f.code) ?? f);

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
      return update((s) => ({ ...s, settings: { ...s.settings, ...cleanSettings(msg.settings) } }));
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
    case "make-promise": {
      let error = null;
      const state = await update((s, now) => {
        const made = makePromise(s, msg.promise, now);
        error = made.error ?? null;
        return made.state ?? s;
      });
      return error ? { error } : state;
    }
    case "friends-on":
      return friendsOn();
    case "friends-off":
      return friendsOff();
    case "friends-refresh":
      return syncFriends();
    case "friends-add": {
      let error = null;
      const state = await update((s, now) => {
        const added = addFriend(s, msg, now);
        error = added.error ?? null;
        return added.state ?? s;
      });
      if (error) return { error };
      return state.friends.on ? syncFriends({ force: true }) : state;
    }
    case "friends-remove":
      return update((s) => removeFriend(s, msg.code));
    case "erase-everything":
      return eraseEverything();
    case "open-settings":
      await chrome.runtime.openOptionsPage();
      return null;
    case "open-promise":
      await openPromise();
      return null;
    default:
      throw new Error(`unknown message: ${msg?.type}`);
  }
}
