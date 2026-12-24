// The page where you name the dragon and make it a promise.
// Opened when the egg hatches, from the popup, or from the dragon's card.

import { NAME_MAX, STUDY_CHOICES, WHY_MAX, promiseSentence } from "../core/promise.js";
import { play, poseFor } from "../art/pets.js";
import { SPECIES_INFO, aNoun, callIt } from "../core/species.js";

const $ = (id) => document.getElementById(id);
const send = (message) => chrome.runtime.sendMessage(message);

let stopDragon;
function showDragon(pose, options) {
  stopDragon?.();
  stopDragon = play($("dragon"), pose, current?.dragon.species, options);
}

function fillChoices(selected) {
  const choices = [...new Set([...STUDY_CHOICES, selected])].sort((a, b) => a - b);
  $("study").replaceChildren(...choices.map((m) => new Option(String(m), String(m), false, m === selected)));
}

function showForm(state) {
  const { dragon, promise } = state;
  const terms = promise ? { ...promise, ...promise.next } : null;
  $("form").hidden = false;
  $("done").hidden = true;
  $("name").value = dragon.name ?? "";
  $("name").placeholder = SPECIES_INFO[dragon.species]?.suggest ?? "Kajal";
  if (!promise) $("title").textContent = `It hatched. It's ${aNoun(dragon)}.`;
  fillChoices(terms?.studyMinutes ?? 30);
  $("shorts").value = terms?.shortsLimit ?? state.settings.shortsLimit;
  $("why").value = terms?.why ?? "";
  if (promise) {
    const name = dragon.name ?? callIt(dragon).toLowerCase();
    $("title").textContent = `Your promise to ${name}`;
    $("intro").textContent = "You can change it. That's allowed; people's lives change.";
    $("change-note").hidden = false;
    const times = promise.changes === 1 ? "once" : `${promise.changes} times`;
    $("change-note").textContent = `A change starts tomorrow, so today's promise still counts. ${name} keeps count: changed ${promise.changes ? times : "never"} so far.`;
    $("submit").textContent = "Change my promise";
  }
  $("name").focus();
}

function showDone(state, { changed }) {
  const { dragon, promise } = state;
  const terms = { ...promise, ...promise.next };
  $("form").hidden = true;
  $("done").hidden = false;
  $("done-title").textContent = changed ? "Promise changed." : "Promise made.";
  $("done-promise").textContent = promiseSentence(terms);
  $("done-why").textContent = terms.why ? `"${terms.why}"` : "";
  $("done-note").textContent = changed && promise.next
    ? `It starts tomorrow. ${dragon.name} will remember both.`
    : `${dragon.name} will remember it, and remind you when it matters.`;
  showDragon("happy");
  $("again").focus();
}

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("error").textContent = "";
  $("submit").disabled = true;
  const hadPromise = !!current.promise;
  const reply = await send({
    type: "make-promise",
    promise: {
      name: $("name").value,
      studyMinutes: Number($("study").value),
      shortsLimit: $("shorts").value === "" ? NaN : Number($("shorts").value),
      why: $("why").value,
    },
  });
  $("submit").disabled = false;
  if (reply?.error) {
    $("error").textContent = reply.error;
    return;
  }
  current = reply;
  showDone(reply, { changed: hadPromise });
});

$("again").addEventListener("click", () => { showDragon(poseFor(current.dragon)); showForm(current); });
$("name").maxLength = NAME_MAX;
$("why").maxLength = WHY_MAX;

let current = await send({ type: "get-state" });
const { dragon } = current;
if (dragon.stage === "egg") {
  $("egg").hidden = false;
  showDragon("egg");
} else if (!dragon.name && Date.now() - (dragon.hatchedAt ?? 0) < 30 * 60_000) {
  // Just hatched: let them watch it happen before asking anything.
  showDragon("hatch", { once: true, done: () => showDragon("happy") });
  showForm(current);
} else {
  showDragon(poseFor(dragon));
  showForm(current);
}
