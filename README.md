# Rakndr

A small creature that hatches in your browser and keeps you honest about YouTube Shorts.

![An egg in the corner of a page cracks open after a focus session, and a caterpillar comes out and says hello](docs/hatch.gif)

Version 1.0 is out. It was built in public over ten days; [ROADMAP.md](ROADMAP.md) has the log.

## Why

I lose hours to Shorts. I've tried blocker extensions, and every one of them failed the same way: I switched it off. A wall is easy to tear down when you're the only one who built it.

So Rakndr doesn't block anything. It asks. When you open Shorts, the creature you hatched yourself asks what you're there for, counts how many times you've come back today, and reminds you of the promise you made to it. Study time feeds it. Mindless scrolling leaves it hungry. That's the whole idea: guilt, but also motivation, because it grows when you do.

![Opening Shorts: a red panda cub asks "What are you here for?", says it's the 4th time today against a promise of 3, and quotes the reason back. Choosing Leave Shorts goes back to the notes, where it says "Good choice. I'm proud of you."](docs/shorts.gif)

## Who hatches

Your first finished focus session cracks the egg, and the egg decides who's inside: a dragon, a duckling, a tadpole, a red panda cub or a caterpillar. You find out when it hatches, and then it's yours.

![The five creatures going through their moods](docs/cast.gif)

## What it does

- An egg appears when you install it, with a one-page hello and nothing to set up. Your first focus session hatches it, and the egg decides who comes out: a dragon, a duckling, a tadpole, a red panda cub or a caterpillar.
- When it hatches, you name it and make it a promise, like "two hours of study a day and no more than five Shorts", plus why, in your own words. It remembers. You can change the promise, but the change starts the next day, and it keeps count.
- It sits or roams in a corner of whatever page you're on. You can shrink it, hide it, or keep it off certain sites (say, your video calls). The Shorts question still works everywhere.
- Click it once for its stats: level, hunger (how much you've been slacking), mood, energy, and your streak.
- Double click it to pet it.
- Open YouTube Shorts and it asks what you're there for. It also counts opens (3/5 today) and how many Shorts you've swiped.
- A focus timer that feeds it XP.
- Reminders of your promise as system notifications: how yesterday went, an evening nudge if today's study isn't done, and when it gets hungry. Each one at most once.
- Past your Shorts limit, it quotes your own reason back to you.
- A pop-out window that floats over everything on your screen, where the browser supports it (Chrome, Edge, Brave; it also worked in my Firefox 162 tests).
- A settings page, where you can also download everything it knows about you as a file, or erase it all and start from a new egg.
- Friend codes and a weekly leaderboard with friends, with no accounts and no server of mine. It's off until you turn it on.

## Privacy

No accounts, no analytics, no server of mine. Everything stays in your browser unless you turn on Friends, which posts a small signed (not encrypted) weekly summary to public Nostr relays every 12 hours. [PRIVACY.md](PRIVACY.md) lists exactly what's stored, what each permission is for, and what Friends sends. You can download or erase all of it from Settings.

## Install

Rakndr isn't in the browser stores. It's installed from [the latest release](https://github.com/GT-Snix/rakndr/releases/latest).

**Firefox** (version 140 or newer, desktop): there's no Mozilla-signed build yet, and normal Firefox only keeps signed add-ons. For now:

- To try it: download `rakndr-firefox-1.0.0.zip`, unzip it, open `about:debugging`, click This Firefox, then Load Temporary Add-on, and pick `manifest.json` in the unzipped folder. Firefox removes it when it restarts.
- To keep it: in Firefox Developer Edition or Nightly, set `xpinstall.signatures.required` to `false` in `about:config`, then use Install Add-on From File in `about:addons` and pick the zip.

A signed version that installs in one click may come later.

**Chrome, Brave, Edge, Arc, Opera and other Chromium browsers:**

1. Download `rakndr-chrome-1.0.0.zip` and unzip it somewhere you'll keep it. The browser loads it from that folder, so don't delete it.
2. Open the extensions page (`chrome://extensions`, `brave://extensions`, `edge://extensions`).
3. Turn on Developer mode.
4. Click Load unpacked and pick the unzipped folder.

The browser may remind you now and then that a developer-mode extension is installed. That's normal for anything outside the store. Chromium builds don't update themselves: to update, unzip the new version over the old folder and press the reload button on the extension.

After installing, a welcome page opens and an egg appears in the corner of your pages.

## Building it yourself

You need Node 22 or newer. There are no other dependencies.

```
npm test          # run the tests
npm run sheet     # redraws docs/sheet-*.png from the pixel art
npm run build     # builds dist/chrome and dist/firefox, plus a zip of each
```

Chrome: open `chrome://extensions`, turn on Developer mode, click Load unpacked, and pick `dist/chrome`.
Firefox: open `about:debugging`, click This Firefox, then Load Temporary Add-on, and pick `dist/firefox/manifest.json`.

## Helping

Bug reports, ideas, lines for the pet to say, and art are all welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains how it's put together and how to send a change. [docs/ART.md](docs/ART.md) covers the creatures, and [IDEAS.md](IDEAS.md) and [ROADMAP.md](ROADMAP.md) say where it's going. Found a security problem? See [SECURITY.md](SECURITY.md).

## License

GPL-3.0, with one extra term: if you share a copy or a fork, keep the credit to Rakndr by GT-Snix. See [NOTICE](NOTICE).

Built by GT-Snix, with Claude. The five creatures were drawn with an AI image generator (GPT), then picked, cleaned up and turned into sprites here; see [docs/ART.md](docs/ART.md).
