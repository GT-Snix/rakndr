// The dragon on every page: sits or roams, can be dragged, shows its stats on
// a click and gets petted on a double click.
//
// Browsers don't load content scripts as modules, so scripts/build.mjs joins
// this file and everything it imports into one plain script.

import { levelFor, shortsLimit, xpForLevel } from "../core/state.js";
import { STORAGE_KEY } from "../core/store.js";
import { placeCard, toPixels, toSpot } from "../core/place.js";
import { pickLine } from "../core/lines.js";
import { focusLeftMs, formatLeft } from "../core/focus.js";
import { facing, play, poseFor } from "../art/pets.js";
import { nounFor } from "../core/species.js";
import { isQuiet } from "../core/settings.js";

const SIZES = { normal: 96, small: 48 }; // whole multiples of 48 keep the pixels crisp
const DOUBLE_CLICK_MS = 260;
const DRAG_START_PX = 5;
const WALK_PX_PER_SECOND = 45;

const CSS = `
  * { box-sizing: border-box; }
  .pet { position: fixed; left: 0; top: 0; padding: 0; border: 0; background: none; cursor: grab;
         touch-action: none; user-select: none; -webkit-user-select: none; border-radius: 12px; }
  .pet.dragging { cursor: grabbing; }
  .pet:focus { outline: none; }
  .pet:focus-visible { outline: 3px solid #e59a4a; }
  .timer { position: absolute; left: 50%; bottom: -8px; transform: translateX(-50%); padding: 1px 7px;
           border: 2px solid #2e2a26; border-radius: 999px; background: #faf7f1; color: #1d1b18;
           font: 700 11px/1.3 system-ui, sans-serif; font-variant-numeric: tabular-nums; pointer-events: none; }
  .timer[hidden] { display: none; }
  .focusing { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px;
              padding: 6px 8px; border-radius: 6px; background: #eef4ea; }
  .focusing[hidden] { display: none; }
  canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; pointer-events: none;
           filter: drop-shadow(0 0 1px rgba(255,250,236,.9)) drop-shadow(0 2px 3px rgba(0,0,0,.3)); }
  .card { position: fixed; left: 0; top: 0; width: 248px; padding: 12px 14px; border: 2px solid #2e2a26;
          border-radius: 10px; background: #faf7f1; color: #1d1b18; box-shadow: 0 6px 20px rgba(0,0,0,.25);
          font: 13px/1.4 system-ui, sans-serif; text-align: left; }
  .card[hidden] { display: none; }
  .line { margin: 0 0 10px; font-size: 14px; font-weight: 600; }
  .row { display: grid; grid-template-columns: 62px 1fr 48px; gap: 8px; align-items: center; margin: 4px 0; }
  .name { color: #6b6357; }
  .value { text-align: right; font-weight: 600; white-space: nowrap; }
  .bar { height: 8px; border-radius: 2px; background: #e6dcc6; overflow: hidden; }
  .fill { height: 100%; }
  .facts { display: flex; justify-content: space-between; margin: 10px 0 0; color: #6b6357; }
  .facts + .buttons { margin-top: 10px; }
  .facts b { color: #1d1b18; }
  .buttons { display: flex; gap: 6px; }
  .buttons { flex-wrap: wrap; }
  .buttons button[hidden] { display: none; }
  .buttons button, .focusing button { flex: 1 1 auto; padding: 5px 4px; border: 1px solid #cbb184; border-radius: 6px; background: #fff;
                    color: #1d1b18; font: inherit; cursor: pointer; }
  .focusing button { flex: 0 0 auto; padding: 3px 10px; }
  .buttons button:hover, .focusing button:hover { background: #f0e2bf; }
  .buttons button:focus-visible { outline: 2px solid #b96f30; }
  .buttons button:disabled { opacity: .45; cursor: default; }
  .hint { margin: 8px 0 0; font-size: 11px; color: #6b6357; }
`;

import { el } from "./ui.js";
import { watchShorts } from "./shorts.js";
import { canPopOut, popOut } from "./popout.js";
import { CHEERS } from "../core/shorts.js";

const view = () => ({ width: document.documentElement.clientWidth || innerWidth, height: innerHeight });

class Pet {
  constructor(state) {
    this.host = el("div");
    this.host.id = "rakndr-root";
    // !important so a page's own styles can't move or hide the dragon.
    this.host.style.cssText =
      "all: initial !important; position: fixed !important; left: 0 !important; top: 0 !important; z-index: 2147483646 !important;";
    // Closed, so pages can't read your stats out of it.
    const root = this.root = this.host.attachShadow({ mode: "closed" });

    const style = el("style");
    style.textContent = CSS;
    this.canvas = el("canvas");
    this.canvas.width = this.canvas.height = 48;
    this.timer = el("span", "timer");
    this.timer.hidden = true;
    this.button = el("button", "pet", this.canvas, this.timer);
    this.button.type = "button";
    this.button.setAttribute("aria-label", "Rakndr: show stats");
    this.button.setAttribute("aria-expanded", "false");
    this.card = el("div", "card");
    this.card.hidden = true;
    this.card.setAttribute("role", "dialog");
    this.card.setAttribute("aria-label", "Rakndr's stats");
    this.buildCard();
    root.append(style, this.button, this.card);

    this.listen();
    this.setState(state);
    document.documentElement.append(this.host);
    this.moveTo(this.home());
    this.animate();
    this.planWalk();
  }

  buildCard() {
    this.line = el("p", "line");
    this.line.setAttribute("aria-live", "polite");
    this.rows = {};
    const row = (key, name, color) => {
      const fill = el("div", "fill");
      fill.style.background = color;
      const value = el("span", "value");
      this.rows[key] = { fill, value };
      return el("div", "row", el("span", "name", name), el("div", "bar", fill), value);
    };
    this.streak = el("b");
    this.studied = el("b");
    this.shorts = el("b");
    this.swiped = el("b");
    const button = (label, onClick) => {
      const b = el("button", "", label);
      b.type = "button";
      b.addEventListener("click", onClick);
      return b;
    };
    this.petButton = button("Pet", () => this.pet());
    this.sizeButton = button("", () => this.set({ size: this.state.settings.size === "small" ? "normal" : "small" }));
    this.modeButton = button("", () => this.set({ mode: this.state.settings.mode === "roam" ? "sit" : "roam" }));
    this.hideButton = button("Hide", () => this.set({ hidden: true }));
    this.focusButton = button("Focus 25", () => this.send({ type: "focus-start", minutes: 25 }));
    this.nameButton = button("Name me", () => { this.closeCard(); this.send({ type: "open-promise" }); });
    this.popButton = button("Pop out", () => this.popOut());
    this.focusLeft = el("span");
    this.focusing = el("div", "focusing", this.focusLeft, button("Stop", () => this.send({ type: "focus-stop" })));
    this.hint = el("p", "hint");
    this.card.append(
      this.line,
      row("level", "Level", "#b96f30"),
      row("hunger", "Hunger", "#a8443f"),
      row("mood", "Mood", "#6fa060"),
      row("energy", "Energy", "#4b94b8"),
      el("div", "facts", el("span", "", "Streak ", this.streak), el("span", "", "Shorts opened ", this.shorts)),
      el("div", "facts", el("span", "", "Studied ", this.studied), el("span", "", "Shorts watched ", this.swiped)),
      this.focusing,
      el("div", "buttons", this.nameButton, this.focusButton, this.petButton, this.popButton, this.sizeButton, this.modeButton, this.hideButton),
      this.hint,
    );
  }

  get size() { return SIZES[this.state.settings.size] ?? SIZES.normal; }
  get isEgg() { return this.state.dragon.stage === "egg"; }
  get roams() {
    return this.state.settings.mode === "roam" && !this.isEgg
      && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  // Roaming happens along the bottom of the window.
  home() {
    const { spot } = this.state.settings;
    return toPixels(this.roams ? { x: spot.x, y: 1 } : spot, view(), this.size);
  }

  setState(state) {
    const before = this.state?.settings;
    const wasEgg = this.state?.dragon.stage === "egg";
    this.state = state;
    const { dragon, streak, today, settings } = state;

    this.button.style.width = this.button.style.height = `${this.size}px`;
    const level = levelFor(dragon.xp);
    const from = xpForLevel(level), to = xpForLevel(level + 1);
    const show = (key, percent, text) => {
      this.rows[key].fill.style.width = `${Math.max(0, Math.min(100, percent))}%`;
      this.rows[key].value.textContent = text;
    };
    show("level", ((dragon.xp - from) / (to - from)) * 100, level);
    for (const key of ["hunger", "mood", "energy"]) show(key, dragon[key], `${Math.round(dragon[key])}%`);
    this.streak.textContent = `${streak.count} day${streak.count === 1 ? "" : "s"}`;
    this.shorts.textContent = `${today.shortsOpens}/${shortsLimit(state)}`;
    this.swiped.textContent = today.shortsSwiped;
    const goal = state.promise?.studyMinutes;
    this.studied.textContent = goal ? `${today.studyMinutes}/${goal} min` : `${today.studyMinutes} min`;
    this.nameButton.hidden = this.isEgg || !!state.promise;
    this.popButton.hidden = !canPopOut() || !!this.popout;
    this.popout?.update(state);
    this.sizeButton.textContent = settings.size === "small" ? "Bigger" : "Smaller";
    this.modeButton.textContent = settings.mode === "roam" ? "Sit" : "Roam";
    this.modeButton.disabled = this.isEgg;
    this.focusButton.hidden = !!state.focus;
    this.focusing.hidden = !state.focus;
    this.runClock();
    this.hint.textContent = this.isEgg
      ? "Finish a focus session to hatch it. Drag to move it."
      : "Drag to move. Bring it back from the toolbar icon if you hide it.";

    if (!before) return;
    if (wasEgg && !this.isEgg) this.hatch();
    this.animate();
    const moved = wasEgg !== this.isEgg || ["size", "mode"].some((k) => before[k] !== settings[k])
      || before.spot.x !== settings.spot.x || before.spot.y !== settings.spot.y;
    if (moved && !this.drag) {
      this.moveTo(this.home());
      this.planWalk();
    }
  }

  // --- animation -----------------------------------------------------------

  // The egg just hatched: play it once, then say hello.
  hatch() {
    this.stopWalking();
    this.hatching = true;
    this.stopAnimation?.();
    this.pose = "hatch";
    this.poseKey = null;
    this.stopAnimation = play(this.canvas, "hatch", this.state.dragon.species, {
      once: true,
      done: () => {
        this.hatching = false;
        this.animate();
        if (!this.state.promise) this.openCard(`I'm out! A ${nounFor(this.state.dragon)}. You did that. Will you give me a name?`);
      },
    });
  }

  animate() {
    if (this.hatching) return;
    const pose = document.hidden ? null
      : this.petting ? (this.isEgg ? "eggPetted" : "petted")
      : this.walking ? "walk"
      : poseFor(this.state.dragon);
    // The kind matters too: the same pose looks different on a duckling.
    const key = `${pose}/${this.state.dragon.species}`;
    if (key === this.poseKey) return;
    this.stopAnimation?.();
    this.pose = pose;
    this.poseKey = key;
    this.stopAnimation = pose ? play(this.canvas, pose, this.state.dragon.species) : null;
  }

  // --- moving --------------------------------------------------------------

  moveTo({ left, top }, ms = 0) {
    this.at = { left, top };
    this.button.style.transition = ms ? `transform ${ms}ms linear` : "none";
    this.button.style.transform = `translate(${left}px, ${top}px)`;
    if (!this.card.hidden) this.moveCard();
  }

  moveCard() {
    const at = placeCard(this.at, this.size, { width: this.card.offsetWidth, height: this.card.offsetHeight }, view());
    this.card.style.transform = `translate(${at.left}px, ${at.top}px)`;
  }

  stopWalking() {
    clearTimeout(this.walkTimer);
    if (!this.walking) return;
    const { left, top } = this.button.getBoundingClientRect();
    this.walking = false;
    this.moveTo({ left, top });
    this.animate();
  }

  // Turn to look where it's going. Each drawing faces one way; mirror it for the other.
  face(way) {
    const flip = way !== facing(this.state.dragon.species);
    this.canvas.style.transform = flip ? "scaleX(-1)" : "";
  }

  // Wait a few seconds, stroll somewhere along the bottom, repeat.
  planWalk() {
    this.stopWalking();
    if (!this.roams || this.hatching || document.hidden || this.drag || this.petting || !this.card.hidden) return;
    this.walkTimer = setTimeout(() => {
      const target = toPixels({ x: Math.random(), y: 1 }, view(), this.size);
      const ms = (Math.abs(target.left - this.at.left) / WALK_PX_PER_SECOND) * 1000;
      this.walking = true;
      this.face(target.left >= this.at.left ? "right" : "left");
      this.animate();
      this.moveTo(target, ms);
      this.walkTimer = setTimeout(() => {
        this.walking = false;
        this.animate();
        this.planWalk();
      }, ms);
    }, 3000 + Math.random() * 6000);
  }

  // --- clicks, drags and keys ----------------------------------------------

  listen() {
    const stop = new AbortController();
    this.abort = () => stop.abort();
    const on = (target, type, fn) => target.addEventListener(type, fn, { signal: stop.signal });

    // Keep what you do to the dragon from reaching the page underneath.
    for (const type of ["click", "dblclick", "pointerdown", "pointerup", "mousedown", "mouseup", "keydown", "keyup", "keypress"]) {
      on(this.host, type, (e) => {
        if (type === "pointerdown") this.byPointer = true;
        if (type === "keydown") {
          if (e.key === "Escape") this.closeCard();
          else this.byPointer = false;
        }
        e.stopPropagation();
      });
    }

    on(this.button, "pointerdown", (e) => {
      if (e.button !== 0) return;
      this.stopWalking();
      this.button.setPointerCapture(e.pointerId);
      this.drag = { x: e.clientX, y: e.clientY, from: this.at, moved: false };
    });
    on(this.button, "pointermove", (e) => {
      if (!this.drag) return;
      const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
      if (!this.drag.moved && Math.hypot(dx, dy) < DRAG_START_PX) return;
      this.drag.moved = true;
      this.button.classList.add("dragging");
      // Going through a spot and back keeps it inside the window.
      const free = { left: this.drag.from.left + dx, top: this.drag.from.top + dy };
      this.moveTo(toPixels(toSpot(free, view(), this.size), view(), this.size));
    });
    const drop = () => {
      const drag = this.drag;
      if (!drag) return;
      this.drag = null;
      this.button.classList.remove("dragging");
      this.ignoreClick = drag.moved; // the click that ends a drag isn't a click
      if (drag.moved) {
        this.set({ spot: toSpot(this.at, view(), this.size) });
        this.letGo();
      }
      this.planWalk();
    };
    on(this.button, "pointerup", drop);
    on(this.button, "pointercancel", drop);

    on(this.button, "click", (e) => {
      // detail is 0 when the click came from the keyboard.
      if (e.detail !== 0 && this.ignoreClick) { this.ignoreClick = false; return; }
      if (this.clickTimer) {
        clearTimeout(this.clickTimer);
        this.clickTimer = null;
        this.pet();
        return;
      }
      this.clickTimer = setTimeout(() => {
        this.clickTimer = null;
        this.card.hidden ? this.openCard() : this.closeCard();
      }, e.detail === 0 ? 0 : DOUBLE_CLICK_MS);
    });

    on(document, "pointerdown", (e) => { if (e.target !== this.host) this.closeCard(); });
    on(document, "visibilitychange", () => { this.animate(); this.planWalk(); });
    on(window, "resize", () => { this.moveTo(this.home()); this.planWalk(); });
  }

  // After a mouse or touch, hand the keyboard back to the page, so shortcuts
  // like space to pause a video keep working. Keyboard users keep their place.
  letGo() { if (this.byPointer) this.root.activeElement?.blur(); }

  openCard(line = pickLine(poseFor(this.state.dragon), this.state)) {
    this.stopWalking();
    this.line.textContent = line;
    this.card.hidden = false;
    this.button.setAttribute("aria-expanded", "true");
    this.moveCard();
  }

  closeCard() {
    if (this.card.hidden) return;
    this.card.hidden = true;
    this.button.setAttribute("aria-expanded", "false");
    this.letGo();
    this.planWalk();
  }

  pet() {
    this.stopWalking();
    clearTimeout(this.petTimer);
    this.petting = true;
    this.animate();
    if (!this.card.hidden) {
      this.line.textContent = pickLine(this.pose ?? "petted", this.state);
      this.moveCard();
    }
    this.petTimer = setTimeout(() => {
      this.petting = false;
      this.animate();
      this.planWalk();
    }, 1900);
    if (this.card.hidden) this.letGo();
    this.send({ type: "pet" });
  }

  async popOut() {
    this.closeCard();
    try {
      this.popout = await popOut(this.state, {
        send: (m) => this.send(m),
        onClose: () => { this.popout = null; this.popButton.hidden = !canPopOut(); },
      });
      this.popButton.hidden = true;
    } catch {
      // Refused, for example without a click. The button stays.
    }
  }

  // --- talking to the background -------------------------------------------

  set(settings) { this.send({ type: "set-settings", settings }); }

  send(message) {
    // This fails once the extension is reloaded or removed: the page still has
    // the old dragon, which can't do anything any more, so take it away.
    try {
      chrome.runtime.sendMessage(message).catch(() => { if (!chrome.runtime?.id) this.remove(); });
    } catch {
      this.remove();
    }
  }

  // While a focus session runs, a countdown sits under the dragon.
  runClock() {
    clearInterval(this.clock);
    this.timer.hidden = !this.state.focus;
    if (!this.state.focus) return;
    const show = () => {
      const left = formatLeft(focusLeftMs(this.state, Date.now()));
      this.timer.textContent = left;
      this.focusLeft.textContent = `Focusing: ${left} left`;
    };
    show();
    this.clock = setInterval(show, 1000);
  }

  remove() {
    this.popout?.close();
    clearInterval(this.clock);
    this.abort();
    this.stopAnimation?.();
    for (const t of [this.walkTimer, this.petTimer, this.clickTimer]) clearTimeout(t);
    this.host.remove();
    if (onPage === this) onPage = null;
  }
}

const CHEER_KEY = "rakndr-cheer";
let onPage = null; // the dragon on this page, if it isn't hidden

function show(state) {
  if (!state || state.error) return;
  if (state.settings.hidden || isQuiet(location.hostname, state.settings.quietSites)) onPage?.remove();
  else if (onPage) onPage.setState(state);
  else onPage = new Pet(state);
}

// Only real web pages, only the page itself (no iframes), only once.
if (window.top === window && document.contentType === "text/html" && !document.getElementById("rakndr-root")) {
  // Every tab follows the saved state, so moving the dragon in one moves it in all.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[STORAGE_KEY]) show(changes[STORAGE_KEY].newValue);
  });
  chrome.runtime.sendMessage({ type: "get-state" }).then((state) => {
    show(state);
    // Set by the Shorts question when you chose to leave: say well done.
    if (sessionStorage.getItem(CHEER_KEY)) {
      sessionStorage.removeItem(CHEER_KEY);
      onPage?.openCard(CHEERS[Math.floor(Math.random() * CHEERS.length)]);
    }
  }, () => {});
  watchShorts();
}
