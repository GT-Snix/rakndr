# Contributing

Thanks for looking. Rakndr is small on purpose, and I'd like it to stay that way, but there's plenty of room for help: art, words, bug fixes, other browsers, other sites.

## Easy ways in

- **Lines.** Everything the pet says is in [`src/core/lines.js`](src/core/lines.js), and the Shorts question's words are in [`src/core/shorts.js`](src/core/shorts.js). Keep them short, kind, and a little guilty. Each kind of creature has a few deadpan lines of its own in `SPECIES_LINES`.
- **Art.** [docs/ART.md](docs/ART.md) explains how the creatures are made and how to add one. Hand-drawn ones would be especially welcome; the current five were made with an AI image generator.
- **Bugs.** Use the bug template. Say which browser and version, and what you expected to happen.
- **Ideas.** Use the idea template. [IDEAS.md](IDEAS.md) and [ROADMAP.md](ROADMAP.md) say where things are heading.

## Setting up

You need Node 22 or newer. There are no dependencies to install.

```
npm test          # all the tests, a few seconds
npm run build     # dist/chrome and dist/firefox, plus a zip of each
```

Load `dist/chrome` with Load unpacked at `chrome://extensions` (Developer mode on), or `dist/firefox/manifest.json` with Load Temporary Add-on at `about:debugging`. After a change, rebuild and press the reload button on the extension.

Other scripts: `npm run cast` (rebuild sprites from `art/source/`), `npm run sheet` (redraw `docs/sheet-*.png`), `npm run icons` (toolbar icons).

## How it's put together

```
src/
  core/        pure logic, no browser APIs except store.js and access.js. Tested in Node.
    state.js     the saved state and the rules that change it (rollover, streaks, petting)
    focus.js     focus sessions, XP, hunger and mood over time, hatching
    promise.js   the promise and the reminders
    shorts.js    spotting Shorts and the question's wording
    friends.js   friend codes, signed summaries, the leaderboard
    schnorr.js   BIP-340 signatures for Nostr, in plain BigInt
    settings.js  checking settings, quiet sites
    species.js   the five creatures' names
    lines.js     what it says
    place.js     where the pet and its card go on screen
  art/         cast.js (generated sprites) and pets.js (moods and animation)
  background/  main.js owns the state and the clock; relays.js talks to Nostr
  content/     what runs on web pages: the pet, the Shorts question, the pop-out
  popup/ promise/ friends/ settings/ welcome/   the extension's own pages
scripts/       build, bundle, sprite import, icons, sheets
test/          node --test files, one per core module
```

The background worker is the only thing that writes state. Pages and the popup send it small messages (`{ type: "focus-start", minutes: 25 }` and so on, listed in `handle()` in `src/background/main.js`) and redraw when storage changes.

## A few rules

- **No dependencies.** Not at runtime, not for the build. It keeps the extension easy to read and easy to trust.
- **Logic goes in `src/core/`, with a test.** If it can be a pure function, make it one.
- **No `innerHTML` on web pages.** YouTube and other sites block it. Use the `el()` helper in `src/content/ui.js`. The pet lives in a closed shadow root so pages can't style it.
- **Content scripts are bundled into one file** by `scripts/bundle.mjs`, which joins the modules and drops the `import`/`export` lines. So top-level names must be unique across every file the content script imports. The tests catch clashes.
- **One code base for Chrome and Firefox.** Use `chrome.*` with promises; both browsers support it. If something only works in one, check for it and hide the button in the other (see the pop-out).
- **Privacy is part of the design.** Nothing new leaves the browser without being off by default, explained in [PRIVACY.md](PRIVACY.md), and in the same pull request.
- **Plain words** in anything a person reads: the UI, the README, commit messages.

## Pull requests

1. Fork, make a branch, make the change.
2. `npm test` passes, and you've loaded the build in at least one browser and tried what you changed.
3. Say what changed and why. A screenshot helps for anything visible.

Small pull requests get looked at faster. For something big, open an issue first so we can agree on it before you spend the time.

By sending a pull request you agree that your contribution is licensed under the GPL-3.0, like the rest of Rakndr, with the attribution term in [NOTICE](NOTICE).

## Be decent

Be kind to people, especially people who are new. Criticise code, not whoever wrote it. Harassment of any kind gets you removed. Nothing here is worth making someone feel bad about.
