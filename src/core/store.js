// Loads and saves state in the extension's local storage.
// Works in Chrome and Firefox: both expose a promise-based `chrome.storage`.

import { normalize, rollover } from "./state.js";

const KEY = "rakndr";

export async function load(now = Date.now()) {
  const got = await chrome.storage.local.get(KEY);
  return rollover(normalize(got[KEY], now), now);
}

export async function save(state) {
  await chrome.storage.local.set({ [KEY]: state });
  return state;
}

// Read, change, write. `fn` gets the current state and returns the new one.
// Calls are chained so two quick updates can't overwrite each other.
let queue = Promise.resolve();
export function update(fn) {
  const run = queue.then(async () => {
    const now = Date.now();
    const next = await fn(await load(now), now);
    return save({ ...next, lastSeenAt: now });
  });
  queue = run.catch(() => {});
  return run;
}

export function onChange(callback) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[KEY]) callback(changes[KEY].newValue);
  });
}

export const STORAGE_KEY = KEY;
