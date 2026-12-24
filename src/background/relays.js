// Talking to Nostr relays over WebSockets: publish one event, ask for some,
// and give up after a few seconds. Relays are public and run by other
// people; we only trust what we can check (see checkEvent in friends.js).

export const RELAYS = ["wss://nos.lol", "wss://relay.primal.net", "wss://relay.damus.io", "wss://nostr.mom"];
const TIMEOUT_MS = 8000;

// One relay. Resolves with { url, published, events, error }; never rejects.
function talk(url, { publish = [], filter = null }) {
  return new Promise((resolve) => {
    const result = { url, published: 0, events: [], error: null };
    const waiting = new Set(publish.map((ev) => ev.id));
    let gotEose = !filter, ws;
    const done = (error = null) => {
      clearTimeout(timer);
      result.error ??= error;
      try { ws?.close(); } catch {}
      resolve(result);
    };
    const timer = setTimeout(() => done(waiting.size || !gotEose ? "timed out" : null), TIMEOUT_MS);
    const maybeDone = () => { if (gotEose && waiting.size === 0) done(); };
    try {
      ws = new WebSocket(url);
    } catch (err) {
      done(String(err));
      return;
    }
    ws.onopen = () => {
      for (const ev of publish) ws.send(JSON.stringify(["EVENT", ev]));
      if (filter) ws.send(JSON.stringify(["REQ", "rakndr", filter]));
      maybeDone();
    };
    ws.onmessage = (msg) => {
      let data;
      try { data = JSON.parse(msg.data); } catch { return; }
      if (!Array.isArray(data)) return;
      const [type, a, b] = data;
      if (type === "EVENT" && a === "rakndr" && b && typeof b === "object") result.events.push(b);
      else if (type === "EOSE" && a === "rakndr") { gotEose = true; ws.send(JSON.stringify(["CLOSE", "rakndr"])); }
      else if (type === "OK" && waiting.has(a)) { waiting.delete(a); if (b === true) result.published++; }
      else if (type === "CLOSED" && a === "rakndr") gotEose = true;
      maybeDone();
    };
    ws.onerror = () => done("could not connect");
    ws.onclose = () => done(waiting.size || !gotEose ? "connection closed" : null);
  });
}

// All relays at once. Events come back once each, however many relays had them.
export async function exchange({ publish = [], filter = null }, relays = RELAYS) {
  const results = await Promise.all(relays.map((url) => talk(url, { publish, filter })));
  const seen = new Map();
  for (const r of results) for (const ev of r.events) if (typeof ev.id === "string") seen.set(ev.id, ev);
  return {
    events: [...seen.values()],
    published: results.filter((r) => r.published > 0).length,
    reached: results.filter((r) => !r.error).length,
    results,
  };
}
