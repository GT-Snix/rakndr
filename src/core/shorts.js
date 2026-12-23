// Spotting YouTube Shorts, and the words the dragon uses when you open one.
// Pure functions, so they're tested in Node.

const SHORTS = /^https:\/\/(?:www\.|m\.)?youtube\.com\/shorts\/([\w-]{5,})/;

// The Short's id if this address is one, otherwise null.
export function shortsId(url) {
  return SHORTS.exec(url)?.[1] ?? null;
}

export function ordinal(n) {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${suffix}`;
}

// What the dragon asks. `why` is "open", "one-done" or "time-up".
// `reason` is the why you gave in your promise; it comes back once you're past the limit.
export function question(why, { opens, limit, swiped, focusMinutesLeft = 0, reason = "" }) {
  const asked = ask(why, { opens, limit, swiped });
  if (why === "open" && opens > limit && reason) asked.detail += ` You also said why: "${reason}"`;
  if (focusMinutesLeft > 0) {
    const left = focusMinutesLeft === 1 ? "1 minute" : `${focusMinutesLeft} minutes`;
    asked.detail = `You're in a focus session, ${left} left. ${asked.detail}`;
  }
  return asked;
}

function ask(why, { opens, limit, swiped }) {
  if (why === "one-done") {
    return { title: "That was one.", detail: "Still here for something?" };
  }
  if (why === "time-up") {
    const n = swiped === 1 ? "one Short" : `${swiped} Shorts`;
    return { title: "Five minutes are up.", detail: `You watched ${n} this visit.` };
  }
  const times = `That's the ${ordinal(opens)} time today.`;
  let detail;
  if (opens === 1) detail = "First time on Shorts today.";
  else if (opens < limit) detail = `${times} You said ${limit} at most.`;
  else if (opens === limit) detail = `${times} It's the last one you promised yourself.`;
  else detail = `${times} You said ${limit}.`;
  return { title: "What are you here for?", detail };
}

export const CHEERS = [
  "You left. I saw that.",
  "Good choice. I'm proud of you.",
  "Back to the real stuff. Let's go.",
];
