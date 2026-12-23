// The reason Rakndr exists. When you open YouTube Shorts, the dragon asks what
// you're there for, pauses the video until you answer, and counts every Short.
//
// It never blocks: "Just one" and "Five minutes" always work. It just makes
// you choose, every time, and shows you the count.

import { el } from "./ui.js";
import { question, shortsId } from "../core/shorts.js";
import { shortsLimit } from "../core/state.js";
import { focusLeftMs } from "../core/focus.js";
import { play, poseFor } from "../art/dragon.js";

const CHECK_MS = 400;          // YouTube changes page without reloading, so look often
const SAME_VISIT_MS = 60_000;  // back on Shorts within a minute is the same visit
const FIVE_MINUTES_MS = 5 * 60_000;

const SHORTS_CSS = `
  * { box-sizing: border-box; }
  .count { position: fixed; top: 64px; left: 50%; transform: translateX(-50%); padding: 6px 12px;
           border: 2px solid #2e2a26; border-radius: 999px; background: #faf7f1; color: #1d1b18;
           font: 600 13px/1.2 system-ui, sans-serif; white-space: nowrap; box-shadow: 0 3px 10px rgba(0,0,0,.3);
           pointer-events: none; }
  .count[hidden], .veil[hidden] { display: none; }
  .veil { position: fixed; inset: 0; display: grid; place-items: center; padding: 16px;
          background: rgba(20, 17, 14, .72); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
  .ask { width: min(380px, 100%); padding: 20px 22px; border: 2px solid #2e2a26; border-radius: 14px;
         background: #faf7f1; color: #1d1b18; text-align: center; box-shadow: 0 12px 40px rgba(0,0,0,.45);
         font: 14px/1.45 system-ui, sans-serif; }
  canvas { width: 120px; height: 120px; image-rendering: pixelated; }
  h2 { margin: 6px 0 4px; font-size: 21px; }
  p { margin: 0 0 16px; color: #4a433b; }
  .choices { display: grid; gap: 8px; }
  button { padding: 10px 12px; border: 1px solid #cbb184; border-radius: 8px; background: #fff; color: #1d1b18;
           font: 600 14px system-ui, sans-serif; cursor: pointer; }
  button:hover { background: #f0e2bf; }
  button.leave { border-color: #4f7d48; background: #6fa060; color: #fff; }
  button.leave:hover { background: #4f7d48; }
  button:focus-visible { outline: 3px solid #e59a4a; outline-offset: 2px; }
`;

export function watchShorts() {
  let visit = null;    // { seen: Set of ids, allowed: null | "one" | timestamp, leftAt }
  let lastId;
  let ui = null;
  let stopPausing = null;
  let fiveTimer = null;

  const send = (message) => chrome.runtime.sendMessage(message).catch(() => null);

  function build() {
    const host = el("div");
    host.id = "rakndr-shorts";
    host.style.cssText =
      "all: initial !important; position: fixed !important; left: 0 !important; top: 0 !important; z-index: 2147483647 !important;";
    const root = host.attachShadow({ mode: "closed" });
    const style = el("style");
    style.textContent = SHORTS_CSS;

    const count = el("div", "count");
    count.hidden = true;
    const canvas = el("canvas");
    canvas.width = canvas.height = 24;
    const title = el("h2");
    const detail = el("p");
    const choice = (label, className, onPick) => {
      const b = el("button", className, label);
      b.type = "button";
      b.addEventListener("click", onPick);
      return b;
    };
    const leave = choice("Leave Shorts", "leave", () => answer("leave"));
    const ask = el("div", "ask", canvas, title, detail, el("div", "choices",
      leave,
      choice("Just one", "", () => answer("one")),
      choice("Five minutes", "", () => answer("five")),
    ));
    ask.setAttribute("role", "alertdialog");
    ask.setAttribute("aria-modal", "true");
    ask.setAttribute("aria-labelledby", "t");
    title.id = "t";
    const veil = el("div", "veil", ask);
    veil.hidden = true;
    root.append(style, count, veil);

    // Keys and clicks on the question stay with the question, so YouTube's
    // shortcuts (space, arrows) don't act behind it.
    for (const type of ["keydown", "keyup", "keypress", "click", "pointerdown", "wheel", "touchstart"]) {
      host.addEventListener(type, (e) => e.stopPropagation(), { passive: type === "wheel" || type === "touchstart" });
    }
    document.documentElement.append(host);
    return { host, count, veil, canvas, title, detail, leave, stopDragon: null };
  }

  // Keep every video paused while the question is up. YouTube likes to
  // restart them, so this checks again and again until you answer.
  function pauseVideos() {
    const pause = () => document.querySelectorAll("video").forEach((v) => { if (!v.paused) v.pause(); });
    pause();
    const timer = setInterval(pause, 250);
    return () => clearInterval(timer);
  }

  async function ask(why, state) {
    state ??= await send({ type: "get-state" });
    if (!state || state.error || !shortsId(location.href)) return;
    ui ??= build();
    const { title, detail } = question(why, {
      opens: state.today.shortsOpens,
      limit: shortsLimit(state),
      swiped: visit?.seen.size ?? 0,
      focusMinutesLeft: Math.ceil(focusLeftMs(state, Date.now()) / 60_000),
      reason: state.promise?.why ?? "",
    });
    ui.title.textContent = title;
    ui.detail.textContent = detail;
    ui.stopDragon?.();
    ui.stopDragon = play(ui.canvas, poseFor(state.dragon));
    ui.veil.hidden = false;
    stopPausing ??= pauseVideos();
    ui.leave.focus();
  }

  function close() {
    if (!ui || ui.veil.hidden) return;
    ui.veil.hidden = true;
    ui.stopDragon?.();
    ui.stopDragon = null;
    stopPausing?.();
    stopPausing = null;
  }

  async function answer(choice) {
    close();
    if (choice === "leave") {
      visit = null;
      await send({ type: "shorts-leave" });
      sessionStorage.setItem("rakndr-cheer", "1"); // the dragon says well done on the next page
      location.assign("/");
      return;
    }
    if (choice === "one") {
      visit.allowed = "one";
    } else {
      visit.allowed = Date.now() + FIVE_MINUTES_MS;
      clearTimeout(fiveTimer);
      fiveTimer = setTimeout(() => {
        if (visit && shortsId(location.href)) ask("time-up");
        else if (visit) visit.allowed = null;
      }, FIVE_MINUTES_MS);
    }
    document.querySelector("video")?.play().catch(() => {});
  }

  function showCount(state) {
    if (!ui || !state || state.error) return;
    const visitCount = visit?.seen.size ?? 0;
    const shorts = visitCount === 1 ? "Short" : "Shorts";
    ui.count.textContent = `${visitCount} ${shorts} this visit · ${state.today.shortsSwiped} today`;
    ui.count.hidden = !shortsId(location.href);
  }

  async function check() {
    const id = shortsId(location.href);
    if (id === lastId) return;
    lastId = id;

    if (!id) {
      if (visit) visit.leftAt = Date.now();
      close();
      if (ui) ui.count.hidden = true;
      return;
    }

    if (!visit || (visit.leftAt && Date.now() - visit.leftAt > SAME_VISIT_MS)) {
      clearTimeout(fiveTimer);
      visit = { seen: new Set([id]), allowed: null, leftAt: null };
      const state = await send({ type: "shorts-open" });
      ui ??= build();
      showCount(state);
      ask("open", state);
      return;
    }

    visit.leftAt = null;
    if (visit.seen.has(id)) return showCount(await send({ type: "get-state" }));
    visit.seen.add(id);
    const state = await send({ type: "shorts-swipe" });
    showCount(state);
    if (visit.allowed === "one") {
      visit.allowed = null;
      ask("one-done", state);
    } else if (typeof visit.allowed === "number" && Date.now() > visit.allowed) {
      ask("time-up", state);
    }
  }

  setInterval(() => { check(); }, CHECK_MS);
  check();
}
