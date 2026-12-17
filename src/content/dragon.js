// The dragon on every page. Day 1 only shows that it's alive: a small egg
// in the corner. The real sprite, roaming, stats and petting come on Day 3.

(async () => {
  if (window.top !== window) return; // not inside iframes
  if (document.getElementById("rakndr-root")) return;

  const state = await chrome.runtime.sendMessage({ type: "get-state" }).catch(() => null);
  if (!state || state.error || state.settings.hidden) return;

  // A shadow root keeps page styles out and ours in.
  const host = document.createElement("div");
  host.id = "rakndr-root";
  host.style.cssText = "all: initial; position: fixed; right: 16px; bottom: 16px; z-index: 2147483646;";
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `
    <style>
      .egg { width: 28px; height: 34px; border-radius: 50% 50% 46% 46% / 60% 60% 40% 40%;
             background: #e9dcc0; box-shadow: inset -4px -5px 0 #c9b48a, 0 2px 6px rgba(0,0,0,.25);
             cursor: pointer; animation: wobble 4s ease-in-out infinite; transform-origin: 50% 90%; }
      @keyframes wobble { 0%, 90%, 100% { transform: rotate(0) } 93% { transform: rotate(-8deg) } 96% { transform: rotate(8deg) } }
    </style>
    <div class="egg" title="Rakndr"></div>`;
  document.documentElement.appendChild(host);
})();
