// Exercise the actual bundled content script with a fake YouTube tab and clock.
import { test } from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { bundle } from "../scripts/bundle.mjs";
import { defaultState, shortsOpened, shortsSwiped } from "../src/core/state.js";

const source = bundle("src/content/shorts.js").replace(/\}\)\(\);\s*$/, "watchShorts();})();");
const flush = () => new Promise(resolve => setImmediate(resolve));

function tab() {
  let now = 1_000_000, state = defaultState(now), poll;
  const elements = [], messages = [];
  const location = { hostname: "www.youtube.com" };
  const document = {
    hidden: false, documentElement: { append() {} },
    querySelectorAll: () => [], querySelector: () => null,
    createElement(tag) {
      const node = {
        tag, style: {}, append(...children) { this.children = children; },
        attachShadow() { return this; }, setAttribute() {}, focus() {},
        addEventListener(type, fn) { this[type] = fn; },
        getContext: () => ({ clearRect() {}, fillRect() {} }),
      };
      elements.push(node);
      return node;
    },
  };
  const runtime = {
    async sendMessage({ type }) {
      messages.push(type);
      if (type === "shorts-open") state = shortsOpened(state);
      if (type === "shorts-swipe") state = shortsSwiped(state);
      return state;
    },
  };
  location.href = "https://www.youtube.com/";
  runInNewContext(source, {
    chrome: { runtime }, location, document, Date: { now: () => now },
    setInterval(fn, ms) { if (ms === 400) poll = fn; }, clearInterval() {},
    matchMedia: () => ({ matches: true }), clearTimeout() {}, setTimeout() {},
  });
  return {
    messages, document, runtime,
    async go(id, elapsed = 400) {
      now += elapsed;
      location.href = "https://www.youtube.com/" + (id ? "shorts/" + id : "");
      poll();
      await flush();
    },
    pick(label) { elements.find(n => n.tag === "button" && n.children[0] === label).click(); },
    title() {
      return elements.find(n => n.className === "veil")?.hidden === false
        ? elements.find(n => n.tag === "h2").textContent : null;
    },
  };
}

test("quick return restores an unanswered question without another open", async () => {
  const t = tab();
  await t.go("first1");
  const title = t.title();
  assert.ok(title);
  await t.go(null);
  assert.equal(t.title(), null);
  await t.go("first1");
  assert.equal(t.title(), title);
  assert.deepEqual(t.messages, ["shorts-open", "get-state"]);
});

test("Just one applies to the chosen Short even on back navigation", async () => {
  const t = tab();
  await t.go("first1");
  t.pick("Just one");
  await t.go("second2");
  assert.equal(t.title(), "That was one.");
  t.pick("Just one");
  await t.go("first1");
  assert.equal(t.title(), "That was one.");
  assert.equal(t.messages.filter(m => m === "shorts-swipe").length, 1);
});

test("five minutes expire off the feed and the question returns once", async () => {
  const t = tab();
  await t.go("first1");
  t.pick("Five minutes");
  await t.go(null, 290_000);
  await t.go("first1", 11_000);
  assert.equal(t.title(), "Five minutes are up.");
  t.pick("Just one");
  await t.go("first1");
  assert.equal(t.title(), null);
});

test("background opens wait for visibility and long absences start fresh", async () => {
  const t = tab();
  t.document.hidden = true;
  await t.go("first1");
  assert.deepEqual(t.messages, []);
  t.document.hidden = false;
  await t.go("first1");
  await t.go(null);
  await t.go("first1", 61_000);
  assert.deepEqual(t.messages, ["shorts-open", "shorts-open"]);
});

test("a late open response cannot interrupt a newer choice", async () => {
  const t = tab();
  const send = t.runtime.sendMessage;
  const delayed = Promise.withResolvers();
  t.runtime.sendMessage = async msg => {
    const result = await send(msg);
    if (msg.type === "shorts-open") await delayed.promise;
    return result;
  };
  await t.go("first1");
  await t.go("second2");
  assert.ok(t.title());
  t.pick("Five minutes");
  delayed.resolve();
  await flush();
  assert.equal(t.title(), null);
});

test("deadline is checked even if the video never changes", async () => {
  const t = tab();
  await t.go("first1");
  t.pick("Five minutes");
  await t.go("first1", 299_000);
  assert.equal(t.title(), null);
  await t.go("first1", 1000);
  assert.equal(t.title(), "Five minutes are up.");
  await t.go("first1");
  assert.deepEqual(t.messages, ["shorts-open", "get-state"]);
});
