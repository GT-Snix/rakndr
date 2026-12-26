# Privacy

Short version: Rakndr keeps everything in your browser. There are no accounts, no analytics, no ads and no server of mine. The one exception is Friends, which is off until you turn it on, and is explained in full below.

Last updated: December 26, 2026, for version 0.9. It will be checked again for 1.0.

## What it keeps, and where

Everything is saved in your browser's extension storage on your own computer (`chrome.storage.local`). It isn't synced to your browser account and it isn't sent anywhere. It holds:

- your pet: what kind it is, its name, level, XP, hunger, mood, energy, and when it hatched
- your promise and its "why", if you wrote one
- today's numbers: minutes studied, Shorts opened, Shorts swiped, times you chose to leave
- up to 120 past days of those same numbers, for streaks and the weekly leaderboard
- your settings, including the list of quiet sites you typed in
- if you turned on Friends: your friend code, your friends' codes and the last summaries they posted, and a private key (more below)

It does not keep which sites you visit, your browsing history, page contents, the titles or links of Shorts you watch, or anything you type into pages.

## What it looks at on pages

The pet is drawn on every web page, so the extension runs a small script on every page. That script:

- draws the pet and its card
- checks whether the page is YouTube Shorts (only on youtube.com), and if so counts opens and swipes and shows the question
- checks the page's host name against your quiet sites list

That's all it reads. Nothing about the page is saved or sent, apart from the counts above.

## Permissions, one by one

- **Access to all websites** (`<all_urls>`): to put the pet on any page and to notice YouTube Shorts. Browsers word this one scarily ("read and change all your data on all websites"), because that's what it could do. What Rakndr actually does with it is the list just above, and the code is here to check.
- **Storage**: to save the state described above.
- **Alarms**: to wake up once a minute for timers and the daily rollover, and every 12 hours for Friends.
- **Notifications**: for focus sessions ending and promise reminders. You can switch them off in Settings.

## Friends

Off by default. If you turn it on:

- Your browser makes a random key pair. The private half stays in your browser's extension storage and is never shown to pages, never sent, and never included in "Download my data". Your friend code is the first part of the public half.
- Every 12 hours (or when you press Refresh), Rakndr posts one small note to four public [Nostr](https://nostr.com) relays: `nos.lol`, `relay.primal.net`, `relay.damus.io` and `nostr.mom`. The note holds your pet's name, kind, stage and level, your current and best streak, and this week's study minutes, Shorts opens and kept days. Like every Nostr note, it also carries the time it was posted.
- The note is **signed, not encrypted**. Nobody can fake a note in your name, but anyone who knows your friend code can read it, and the relays can read it too.
- It also asks those relays for the latest notes from the friend codes you added.
- The relays are run by other people, not by me. Like any server, they see your IP address when your browser connects to them. Their own privacy policies apply.
- Every note carries a 30 day expiry, which most relays respect. Turning Friends off posts a replacement note that says you stopped sharing, so your numbers stop showing up for friends.

## Download and erase

Settings has two buttons:

- **Download my data** saves everything in the list above as a JSON file, except the Friends private key.
- **Erase everything** turns Friends off (posting the "stopped sharing" note), deletes everything Rakndr stored, including the key, and starts over from a new egg.

Removing the extension from your browser deletes its storage too. If you had Friends on, do Erase everything first, or your last note stays on the relays until it expires.

## Changes

If this ever changes, it'll change here first, in the same commit as the code, and the change will be in the release notes.

Questions: open an issue on [GitHub](https://github.com/GT-Snix/rakndr/issues).
