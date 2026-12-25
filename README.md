# Rakndr

A small creature that hatches in your browser and keeps you honest about YouTube Shorts.

This is being built in public. Version 1 doesn't exist yet. It's due on December 27, 2026, and this repo shows the progress day by day.

![The five creatures that can hatch: a dragon, a duckling, a tadpole, a red panda cub and a caterpillar, going through their moods](docs/cast.gif)

![The dragon on a web page, showing its stats](docs/on-page.png)

## Why

I lose hours to Shorts. I've tried blocker extensions, and every one of them failed the same way: I switched it off. A wall is easy to tear down when you're the only one who built it.

So Rakndr doesn't block anything. It asks. When you open Shorts, the creature you hatched yourself asks what you're there for, counts how many times you've come back today, and reminds you of the promise you made to it. Study time feeds it. Mindless scrolling leaves it hungry. That's the whole idea: guilt, but also motivation, because it grows when you do.

## What version 1 will do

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

## What it won't do

- It won't stop you from turning it off. Nothing in a browser can, and pretending otherwise is how the other blockers lost me.
- It can't see other apps, only the browser.
- It can't appear on browser-internal pages like `chrome://` or the extension stores.

## Privacy

There are no accounts and no sign-up. Everything stays in your browser, unless you turn on Friends.

If you do, Rakndr posts a small note to public [Nostr](https://nostr.com) relays every 12 hours: your pet's name, what kind it is, its level and streak, and this week's study minutes, Shorts opens and kept days. Nothing about which sites you visit. The note is signed, so nobody can fake yours, but it is not encrypted: anyone who knows your friend code can read it. Turning Friends off replaces it with a note that says you stopped, and every note expires after 30 days anyway. The relays are run by other people; the list is in `src/background/relays.js`.

Your friend code is the start of a key that was made on your computer and never leaves it.

## Install

Not ready yet. When v1 is out, it'll be a zip from Releases for Chrome, Brave, Edge and Arc (load it as an unpacked extension), and a signed file for Firefox that installs in one click.

## Building it yourself

You need Node 22 or newer. There are no other dependencies.

```
npm test          # run the tests
npm run sheet     # redraws docs/sheet-*.png from the pixel art
npm run build     # builds dist/chrome and dist/firefox, plus a zip of each
```

Chrome: open `chrome://extensions`, turn on Developer mode, click Load unpacked, and pick `dist/chrome`.
Firefox: open `about:debugging`, click This Firefox, then Load Temporary Add-on, and pick `dist/firefox/manifest.json`.

## Progress

See [ROADMAP.md](ROADMAP.md) for the plan and [IDEAS.md](IDEAS.md) for the loose notes. Want to draw? [docs/ART.md](docs/ART.md) explains how the creatures are made. Want to write? The things it says are in [src/core/lines.js](src/core/lines.js).

## License

GPL-3.0, with one extra term: if you share a copy or a fork, keep the credit to Rakndr by GT-Snix. See [NOTICE](NOTICE).

Built by GT-Snix, with Claude. The five creatures were drawn with an AI image generator (GPT), then picked, cleaned up and turned into sprites here; see [docs/ART.md](docs/ART.md).
