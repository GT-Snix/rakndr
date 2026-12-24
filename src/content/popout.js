// Pop-out: the dragon in its own small window that stays on top of everything,
// even other apps. Uses Document Picture-in-Picture, which only Chromium
// browsers have, so the button only shows up there. The window closes when
// the tab that opened it closes or leaves the page.

import { el } from "./ui.js";
import { play, poseFor } from "../art/pets.js";
import { callIt } from "../core/species.js";
import { focusLeftMs, formatLeft } from "../core/focus.js";
import { pickLine } from "../core/lines.js";

const POPOUT_CSS = `
  * { box-sizing: border-box; }
  html, body { height: 100%; }
  body { margin: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;
         padding: 10px; background: #faf7f1; color: #1d1b18; font: 13px/1.35 system-ui, sans-serif; text-align: center;
         user-select: none; -webkit-user-select: none; }
  canvas { width: 144px; height: 144px; image-rendering: pixelated; cursor: pointer; }
  .who { margin: 0; font-weight: 700; font-size: 14px; }
  .say { margin: 0; min-height: 2.7em; color: #4d463d; }
  .clock { margin: 0; font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .clock[hidden], button[hidden] { display: none; }
  button { padding: 5px 14px; border: 1px solid #cbb184; border-radius: 6px; background: #fff; color: #1d1b18;
           font: inherit; font-weight: 600; cursor: pointer; }
  button:hover { background: #f0e2bf; }
`;

export const canPopOut = () => "documentPictureInPicture" in window;

// Opens the window. Must be called from a click. Returns { update, close }.
export async function popOut(state, { send, onClose }) {
  const win = await window.documentPictureInPicture.requestWindow({ width: 240, height: 300 });
  const doc = win.document;
  // A constructed sheet, so the page's content security policy can't block it.
  const sheet = new win.CSSStyleSheet();
  sheet.replaceSync(POPOUT_CSS);
  doc.adoptedStyleSheets = [sheet];
  doc.title = "Rakndr";

  const canvas = el("canvas");
  canvas.width = canvas.height = 48;
  canvas.title = "Double click to pet";
  const who = el("p", "who");
  const say = el("p", "say");
  const clock = el("p", "clock");
  const focus = el("button", "", "Focus 25");
  const stopFocus = el("button", "", "Stop");
  focus.addEventListener("click", () => send({ type: "focus-start", minutes: 25 }));
  stopFocus.addEventListener("click", () => send({ type: "focus-stop" }));
  doc.body.append(canvas, who, say, clock, focus, stopFocus);

  let current, pose, shownKey, stopAnimation, petting, petTimer, ticker;
  const animate = () => {
    const next = petting ? (current.dragon.stage === "egg" ? "eggPetted" : "petted") : poseFor(current.dragon);
    const key = `${next}/${current.dragon.species}`;
    if (key === shownKey) return;
    stopAnimation?.();
    pose = next;
    shownKey = key;
    stopAnimation = play(canvas, pose, current.dragon.species);
  };
  canvas.addEventListener("click", () => { say.textContent = pickLine(poseFor(current.dragon), current); });
  canvas.addEventListener("dblclick", () => {
    petting = true;
    animate();
    say.textContent = pickLine(pose, current);
    clearTimeout(petTimer);
    petTimer = setTimeout(() => { petting = false; animate(); }, 1900);
    send({ type: "pet" });
  });

  function update(state) {
    current = state;
    animate();
    who.textContent = callIt(state.dragon);
    if (!say.textContent) say.textContent = pickLine(poseFor(state.dragon), state);
    focus.hidden = !!state.focus;
    stopFocus.hidden = clock.hidden = !state.focus;
    clearInterval(ticker);
    if (state.focus) {
      const show = () => { clock.textContent = formatLeft(focusLeftMs(current, Date.now())); };
      show();
      ticker = setInterval(show, 1000);
    }
  }

  win.addEventListener("pagehide", () => {
    clearInterval(ticker);
    clearTimeout(petTimer);
    stopAnimation?.();
    onClose();
  }, { once: true });

  update(state);
  return { update, close: () => win.close() };
}
