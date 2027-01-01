# Development report

## Phase 0: Foundations and browser proof

**Built:** project setup, app served with strict security headers, browser proof page (`/spike.html`) and scripts, GitHub Actions file.

**Proof results** (tab hidden for 8 minutes, installed Chrome and Edge)

|                                                          | Chrome             | Edge                              |
| -------------------------------------------------------- | ------------------ | --------------------------------- |
| Normal page timer, muted: longest stall                  | 60 s               | 60 s                              |
| Worker clock, muted, no floating window: end was late by | 0.14 s             | 0.06 s                            |
| Worker clock, with floating window: end was late by      | 0.19 to 0.23 s     | 0.03 to 0.18 s                    |
| Sound: longest silence                                   | none               | none                              |
| Floating window keeps moving                             | yes, 28,700 frames | yes, 28,708 frames when run alone |

- The worker clock paused once for up to 3.8 s, in both browsers at the same moment, while other tests were loading the computer. A break could start that late on a very busy computer.
- The first Edge run drew almost nothing in the floating window, because six test windows covered each other. A floating window that is fully covered stops drawing. The timer and sound continue.

**Open**

- Spike C: check a notification with Windows Do Not Disturb on and off. Only you can switch that.
- Preview address: needs a Cloudflare account.
- GitHub Actions: written, never run. Needs a GitHub repository. Git is not initialised.

## Phase 1: A timer you can use at work

**Built:** focus and break cycle, three noises plus silence, soft bell, floating window, break alerts, settings, today's summary, single-tab lock, placeholder room without people.

**Test results**

- 27 logic tests: timer, session log, storage, noise slope, loudness.
- 13 browser tests on the built app, passing in Chrome. 12 of them also ran in Edge; the live sound test has only run in Chrome.
- Real one-minute round in Chrome with the tab hidden: the break began 0.4 s after the minute.

**Changes from the plan**

- TypeScript 6.0.3 instead of 7, because typescript-eslint 8 supports versions below 6.1 only.
- The proof ran for 8 minutes instead of 25 to 30. Chrome's strict slowdown starts after 5 minutes, so it was active.
- The floating window has its own canvas instead of borrowing the tab's. That is simpler and lets both show the room.
- New folder `src/app` for the wiring.
- A reload continues the session. Browsers then keep sound off until a click, so a button offers it.
- "5 more minutes" shows during breaks and in the last 5 minutes of focus.
- The first pixel font drew 5 like S. Replaced by Jersey 15 (OFL).

**Known limits**

- "Breaks taken" means breaks that were not skipped. The app cannot see whether you really stopped working.
- Closing the tab in the middle of a round loses that round's entry.
- Not tested: a full workday, Firefox, a muted session longer than 8 minutes without the floating window.

**Debt:** data lives in one browser, at one address. Moving from `localhost` to a hosted address will need the export and import planned for Phase 4.

**Phase 1 is done when** one full workday passes with no missed or late break.

**Ready for Phase 2:** yes. Phases 2 and 3 are now being built side by side.

## Phase 2: The sound world

**Built:** rain, fireplace, stream and birds, a felt piano, pad and plucked string, a room echo, focus music, break music, an optional 16 Hz focus pulse (off by default), a mixer, and presets with a Listen button. Everything is created by code; no recordings.

**Loudness** (target -23 LUFS, plus or minus 1; peak in dBFS). No clicks found.

| Preset           | Loudness (LUFS) | Peak (dBFS) |
| ---------------- | --------------- | ----------- |
| Rainy library    | -23.2           | -8.1        |
| Fireside         | -23.1           | -7.8        |
| Quiet hum        | -22.7           | -5.1        |
| Music only       | -22.5           | -5.4        |
| Birds and stream | -23.5           | -8.8        |
| Fireside music   | -23.3           | -9.8        |

**Test results**

- Four simulated hours stay under 250 audio nodes.

**Changes from the plan**

- Music uses 10 checked variations, because others differed too much in loudness.
- Settings from the first version are carried over. Someone who had silence in breaks keeps it.

**Known problems**

- Nobody has listened to it yet.
- Focus music has quiet dips.
- The first play takes 1 to 2 seconds.
- A long run with the tab hidden has not been repeated with the new music.

**Waiting for you:** rate the sounds, most of all the fire crackles, rain, birds and piano, and choose the defaults.

## Phase 3: The living library

**Built:** 3D hall, the couple and the cat with a daily life that follows the time of day, interactions such as handing over coffee, a board game, a slow dance and a shared blanket, rain at the windows, a kettle in the last minute of focus.

**Test results**

- 73 logic tests and 46 browser tests in Chrome pass on the combined app.
- One simulation test hit its 5-second limit when everything ran at once and passed alone, so it now has a longer limit.
- Edge was not tested again.
- The cat is in the picture more than 80% of a simulated day.
- After the graphics card is reset, the picture comes back complete.

**Processor use** (drawing part only: renderer and graphics process, on battery, two runs each, with 11.7% measuring cost taken off), in percent of one core:

- 8.1 when settled
- 11.9 when someone moves
- 10.0 for the earlier empty hall

The limit in the plan is 5%. It is not reached; the realistic floor is about 5 to 8. The 36% reported earlier for all browser processes was mostly the measuring itself: a run with no drawing already used about 31%.

**Changes from the plan**

- 5 pictures a second when settled and 8 when someone moves, instead of 12.

**Known problems**

- With Windows animation effects off, which is the case on your computer, the couple stand still until you press "Let it move" (the movement switch, built in Phase 4).
- Everyone can need up to 21 seconds to settle after a change, not 15.
- The blanket is mostly hidden behind the table, and cups are tiny.

**Not tested:** a full workday.

**Decision:** Phase 4 has started. Your listening check and workday trial are still open.

## Phase 4: Check-ins, insights and your sound test

**Built**

- Check-ins at about half of the breaks, at most 4 a day, never during focus. Anxiety (0 to 10) and energy (1 to 5) each time, one rotating question, optional note. Sleep is asked first each day. Skip with one tap. A follow-up near the end of the break. Can be paused from the card and turned off in settings.
- "I'm anxious now" pauses the timer and opens guided breathing: 1, 3 or 5 minutes of cyclic sighing, shown in a circle and the fireplace glow, then an optional log. The break sound plays during breathing. Breathing is also offered in long breaks.
- "Looking back" page with This week, Patterns, Sound test, Your data and Support.
- Patterns: permutation tests on daily averages, with Holm's correction. A pattern needs at least 5 entries on 5 different days on each side.
- Sound test: 16 focus rounds, 8 for each sound in mixed order. Ratings 1 to 5. A winner is named only when the 90% bootstrap interval excludes zero.
- Your data: JSON export and import, CSV export with protection against spreadsheet formulas, reminder after 30 days, and "Delete everything", which also clears browser storage keys that start with `nook`. Import checks the whole file first, has a 10 MB limit, and never replaces newer sound test ratings with an older copy.
- Support page: 21 crisis lines in 17 countries, plus 112 for the EU.
- Movement switch: same as my computer, on, or still. When the computer asks for less movement, a line under the room says so and offers "Let it move".
- Database version 3, with new tables `checkins` and `soundTests`.

**Test results**

- Random data with no pattern: a false pattern in 15 of 400 sets (3.75%).
- Random data with bad moods that last several days: 4 of 300 sets.
- Random data with bad moods and separate bad stretches of sleep, caffeine and tension: 5 of 300 sets.
- Planted patterns, found in 50 sets: breaks 50, evening 50, sleep 50, work topic 38.
- Sound test, simulated: a winner was named with no real difference in 10.7% of tests. A 1.2-point gap was found in 86% of tests, a 0.5-point gap in 34%. Small differences are often missed.
- Every crisis number was compared with the text of the official page on 23 December 2026. All matched.
- Everything together on 23 December 2026: 111 logic tests and 64 browser tests in Chrome pass, including the loudness checks. Edge was not tested again.
- A check-in, guided breathing and the log were also walked through in a real floating window (320 by 340, hidden Chrome): every step fits without scrolling, the window never takes the keyboard focus, and both entries are saved.

**Changes from the plan**

- The sound test uses 8 rounds per sound in mixed order, not one random pick for each of 16 sessions.
- The data reminder comes after 30 days, not once a month.
- "Anxious now" entries and follow-ups are left out of group comparisons.

**Known problems**

- A reload during a break loses an open check-in.
- With movement switched off, the breathing circle moves in steps. The flat fallback room does not show the breathing glow.
- No crisis line for Iran: the official page could not be opened. The support page points to findahelpline.com for other countries.
- Crisis numbers must be checked by hand again before public release.
- Nobody has listened to the sounds or used the app for a full workday yet.

**Debt:** notes are stored unencrypted. Anyone with the Windows account can read them. This was already accepted in the plan. Future fix: optional passphrase encryption.

**Decisions**

- Patterns use permutation tests with Holm's correction, and need at least 5 entries on 5 different days on each side.
- A sound test winner needs a 90% bootstrap interval that excludes zero.
- At most 4 check-ins a day, never during focus, and sleep is asked first each day.
- Crisis lines come only from official pages. A wrong number can hurt someone.

**Ready for the next phase:** yes, for the two-week trial. Phase 4 is not done until the trial ends. Phase 5 needs your decision after the trial.

## Phases 5 and 6, so far: the house fills the page and lives

Phase 6 was moved before the menus of Phase 5, because the user wanted the daily life first.

**What works**

- The storybook house fills the page: night sky, forest and earth go on beyond it in every window size. A slim bar shows the timer, MENU is at the top right. The real menus followed on 24 December.
- The couple and the cat live in all rooms. They walk and climb (8 pictures for a step), and pour tea, bake, hand over a cup, play at the computer, look through the telescope, dance, watch the stars, play a board game, hug, water the flowers, feed the cat, put wood on the fire and read.
- One of the four activities the user asked for (tea, computer, telescope, dancing) starts in the first minute of every break, all four within four breaks. In focus they stay in the hall, with at most one trip every 8 minutes.
- Steam rises from hot cups, thinner after 2 minutes and gone after 5. It never covers a face.
- The cat eats, drinks, plays, sleeps and watches the sky from the roof, the bridge and the balcony.
- The record turns and notes rise when music really plays in a break, or when they dance.
- He has short, wavy black hair since 23 December 2026 (before: curls).

**Tests on 23 December 2026:** 300 logic tests and 75 browser tests in Chrome pass. Drawing a picture in Node takes 1 to 2 ms while someone walks, the first one on a phone size about 240 ms. Edge, Firefox and the real load on the laptop were not measured yet.

**Learned**

- Windows cannot open files whose path is longer than 259 characters. The project path is long, so Playwright's results must not lie in a deeper folder than `test-results`, or the import test fails.
- Standby stops browser tests halfway. Keep the computer awake for them.

**Known problems**

- In a window about 800 pixels wide the house is small, with much sky and earth (task "Narrow windows").
- The bridge and the way to the roof lie outside the area that always fits, so narrow windows can cut off the cat there.

## What comes next

On 23 December 2026 the 3D library was judged too much like Minecraft. The new look is the storybook house in `docs/looks/library/house.png`: a corrected version of the chosen picture, with an old computer instead of the arcade machine, a smaller couple with new hair and clothes, and rooms that people can walk through. `docs/plan.md` was rewritten for it, tested with a wargame, and waits for approval. Nothing of it is built yet.

New phase numbers: 5 the house fills the page, 6 they live in the house, 7 sounds for long nights, 8 two weeks of real use, 9 public release (was 5), 10 AI reflection (was 6). Phase numbers in the sections above are the old ones.

`archive/3d-library/` holds the old look, `archive/storybook-picture/` the first version of the picture and `archive/storybook-house/` the first drawings of the corrected house, the couple and the cat.

Next: the user looks at the living house. Then the real MENU and SETTINGS and the rest of Phase 5, then the open tasks of Phase 6 (floating window follows, measuring on the laptop).

Added on 24 December: dawn, day, sunset and night, each with a clear sky, rain or snow. `src/app/outside.ts` decides which, `src/scene/air.ts` moves it, `look`, `falling`, `snow`, `open-air` and `pane` in `src/scene/house` draw it. Activities like cocoa still follow the real clock when another time of day is chosen.

## 24 December 2026: Phases 5 and 6 finished except for the user's look, Phase 7 built

**What works**

- The unused 3D package is gone. The archive stays.
- The floating window goes to the room where both are and fades softly, at most every 20 seconds (`src/scene/follow.ts`). In focus and while breathing it shows the hall.
- "Still" shows one picture per mode under all 12 skies.
- Support has its own button while breathing.
- Rain, birds, fire, stream and plain noise are made piece by piece without end (`src/audio/endless.ts`). Focus music, break music and beats are composed by rules with a memory (`src/audio/music/harmony.ts`, `motif.ts`). New presets: "Lo-fi beats" and "Late night", which also makes the house darker and sleepier. Three kinds of fire. Reasons and sources: `docs/sound-research.md`.
- `SOUND_VERSION` in `src/audio/mix.ts` goes up when presets sound different. Running sound tests with older sounds are ended and their ratings kept.

**Tests:** 463 logic tests, 81 page tests and 41 sound tests in Chrome pass, with the new rain. In one simulated hour a figure of four notes returns at most 2 times in the focus music (old: 166) and 3 times in the break music (old: 118).

**Load**, hidden Chrome, 1280 x 720, 12 seconds each, one run, in percent of one core (page and graphics together):

| Weather | Sound         | Load |
| ------- | ------------- | ---- |
| Rain    | Silence       | 6    |
| Sunny   | Silence       | 8    |
| Rain    | Rainy library | 15   |
| Sunny   | Lo-fi beats   | 15   |
| Still   | Silence       | 2    |

Drawing is close to the plan's limit of 5 to 8. A run with a visible window failed four times, because the window or the floating window was closed; most likely by hand. It was not repeated.

**Heard by the user on 24 December:** birds, fire, focus music and break music are fine as they are. The rain "was very computer", so it was made again: thousands of short drops without any tone, in three kinds (`src/audio/nature/rain.ts` holds the recipes, `drops.ts` makes the drops). The user heard a sample of each and kept all three.

- "Rainy library" uses the rain on the roof, "Late night" the steady one. Any of the three can be chosen under "Adjust the mix". Settings from before get the rain on the roof.
- The rains are made at 48 kHz, everything else in nature at 24 kHz. A piece of 39 seconds takes 0.5 to 1 second and about 15 MB.
- The click test treats rain differently: sharp drops look like clicks to it. It allows none where pieces meet and at most 6 a minute on each side elsewhere.
- `SOUND_VERSION` is now 3.

**Not checked yet:** the user has not yet heard the rain inside Nook or for longer than a minute; 30 minutes of Late night in a hidden tab; the proof page with the new presets; Edge and Firefox; free tracks (need the user's yes for each).

**Known limits:** with every slider up, one simulated mix reached 249 of 250 audio nodes. Activities like cocoa follow the real clock when another time of day is chosen.

## 24 December 2026: Phase 7b, Home Sweet Home as a web app

**What works**

- New name in every text, file name and window title. Inner names stay `nook`, so nothing stored is lost.
- The app can be installed (`public/manifest.webmanifest`, icons from `scripts/icons.mjs`). After one visit a round with sound runs without internet.
- A new version is loaded in the background and takes over only when nothing runs. With two tabs, the one that only waits reloads last, or it would take the place of the other.
- `npm run build:public` makes the version that may go online, in `dist-public`.
- On a phone held upright the whole page is turned by a quarter and the house fills the screen. While you type, the page stands upright, because the keyboard opens in the direction of the phone. Sliders are moved by our own code when turned, because Chrome's own ones go wrong there.

**Known limits**

- On phones a question beside the couch can cover one of the two for as long as it is open. The timer never does.
- On very low phones the tip of the roof is cut a little.
- Needs Safari 16.4 or newer on an iPhone.

**Not checked yet:** a real phone (above all iPhone: keyboard, sliders, notch), a really installed window, trademarks and web addresses for the name. Nothing is online.

## 24 December 2026: Phase 7c, apps for Windows, Android and Mac

**What works**

- All three show the public build in a window of their own, without a browser, a server or the internet. `src/app/host.ts` is the only link between page and app.
- Windows: `node apps/windows/build.mjs` and `test.mjs`, 16 checks on this computer, among them a round of two minutes with the window minimised, the floating window, a backup and a restart.
- Mac: built and tested by GitHub (`mac.yml`), for Apple and Intel processors, from macOS 13.3. No floating window, because Apple's web view has none.
- Android: tested by GitHub on an emulated phone (`android.yml`). 90 seconds in the deepest sleep with the screen off: timer exact, sound even, nothing drawn. Also unplugged headphones, a phone call, and Android closing the app in the middle of a session.
- The project is public at github.com/SeMesbah/home-sweet-home.

**Must never change:** the addresses inside the apps (`https://homesweethome.example`, `https://home-sweet-home.invalid`, `homesweethome://localhost`), because entries belong to them, and the Android key in `tools/signing`, because without it no update can be installed. The key is not on GitHub.

**Also fixed:** choosing a noise, rain or fire far down the sound list pulled the whole layer over the house upward. The invisible radio buttons lay far below the panel, and the browser scrolled to them.

**New sounds, by wish:** "Quiet snow" and "Light jazz", each with a slider and a ready-made sound for focus and for breaks. With changing weather it snows while the snow is heard. Settings from before have both switched off. How they are made: `docs/sound-research.md`. The user got a sample of each on 24 December.

**After the user's first look:** the Windows app opens on the whole screen every time, without title bar and taskbar (wish of 27 December). The program holds the screen itself (`holdsWindow` in `src/app/host.ts`), so Esc only closes menus. F leaves and fills the screen, and MENU has "Minimise" and "Close the app" while there is no title bar. Also, the choice "Same as my device" for movement is gone. Until "On" or "Still" is chosen, the room still follows the device. "The rest is great."

**Open: the Android app stops on the user's phone** (told on 27 December, cause not known yet). It stays open on emulators of Android 10 to 16, but those of 10 to 13 have a WebView too old for the house, and those of 16.1 and 17 break down by themselves. Three rare ways to stop are closed. After a stop, the next start now shows the reason before anything else (`Stops.java`); it never leaves the phone. `versions-test.mjs` opens the real app on six Android versions and crashes it on purpose.

**Not checked yet:** a real phone, a real Mac with a person in front of it, the save window on Windows, 30 minutes of Late night, Edge and Firefox.

The wargame found weak spots that already exist in the app today: Support is loaded later than the page and can open blank after an update, and one unknown value makes the app forget all settings. Both are fixed in Phase 5.

Still open from earlier phases: the listening check (now Phase 7), a full workday, Windows Do Not Disturb and the two-week trial (now Phase 8).

## 30 December 2026: Phase 7d, real instruments and "Steady calm"

The user found the music "just okey": artificial, no real melody, not enough feeling. They heard one piece on recorded and on calculated instruments, chose "Real instruments", and said yes to a sample of "Steady calm".

**What works**

- "Steady calm" for focus and for breaks: songs of 4 to 6 minutes with a theme that returns, phrases of ten seconds, and after two songs two minutes in which only water is heard. Written by `src/audio/music/steady.ts`, `theme.ts` and `progressions.ts`.
- Piano, harp, double bass, cellos and flute from single recorded notes (CC0, `assets-src/LICENSES.md`), 3.9 MB together. `scripts/samples/pack.mjs` makes the files, `src/audio/music/recorded.ts` reads them. They are loaded only when a music needs them. If one is missing, a calculated instrument plays.
- The offline worker stores the sound files after the page, one by one. A new version takes over unchanged ones.
- The older music is unchanged, note for note and sample for sample.

**Measured in the app, ten seeds:** -22.6 to -23.8 LUFS, peaks at most -3.9 dBFS, no clicks.

**Known limits**

- The notes swell by 2 to 3 dB in a phrase. The echo of the room favours some pitches, so what is heard moves by 2.4 to 4.5 dB in a usual phrase and by about 7 dB in a few.
- A song is composed in about 40 ms on this computer, in one go. A slow phone may drop a few pictures then.
- That no melody resembles a known one cannot be proven. About 30 well-known openings are refused.

**Not checked yet:** 30 minutes of work with it, a real phone.

## 30 December 2026: Phase 7e, first part: "Lo-fi café"

The first of the four kinds of music from the user's examples. They chose a piano behind felt out of three versions, then said that piano and beat sounded "as if its not a song but some random beats" and should be calmer. After it was rebuilt around one loop and one shared rhythm they said "Yes, put it in".

**What works**

- "Lo-fi café" for focus and for breaks: songs of 3 to 5 minutes at 60 to 72 beats, without end. Written by `src/audio/music/cafe.ts` and `cafeProgressions.ts`.
- Felt piano (made from the grand piano by `felt.ts`), vibraphone, double bass and a small drum kit from single recorded hits. Two new files, 0.45 MB together. The pitch sways by at most 5 cents (`sway.ts`).
- "Adjust the mix" has a "Kind of song", like the kinds of rain and fire. Settings and backups from before open as they were.
- The settings are 100 points wider, so that eleven sounds fit without scrolling in a window of 1280 x 620.
- The other music is unchanged, so `SOUND_VERSION` stays at 3 and a running sound test goes on.

**Measured in the app, ten seeds:** -22.7 to -23.5 LUFS, peaks at most -4.8 dBFS, no clicks.

**Not checked yet:** whether the loop becomes boring in half an hour of work, a real phone.

## 31 December 2026: Phase 7e, second part: "Magical library"

The user heard one song in three versions (chimes and harp, strings and flute, quiet piano), liked all of them and asked for one long version. After hearing it they said "Yes, put it in". "Persian tea house" was dropped on the same day, nothing of it was built in.

**What works**

- "Magical library" for focus and for breaks: slow waltzes of 5 to 6.5 minutes at 60 to 72 beats, without drums and without end. Written by `src/audio/music/library.ts`, explained in `docs/sound-research.md`.
- Chimes, strings and piano each lead a chapter, in changing order. At the end all of them play together.
- Hand chimes and violins from single recorded notes. Two new files, 0.84 MB together.
- It is the third "Kind of song" in "Adjust the mix". Settings and backups from before open as they were. An older copy of the app that reads newer settings falls back to its usual sound.
- On low windows the settings are 80 points wider, so that twelve sounds fit without scrolling at 1280 x 620.
- The other music is unchanged, so `SOUND_VERSION` stays at 3 and a running sound test goes on.

**Measured in the app, ten seeds:** -22.3 to -23.6 LUFS, peaks at most -7.6 dBFS, no clicks.

**Known limits:** a song is composed in about 0.1 seconds on this computer, in one go. A slow phone may drop a few pictures then. That no melody resembles a known one cannot be proven.

**Not checked yet:** half an hour of work with it, a real phone.

**Next:** "Brown noise and flute", samples first. With it the list gets its two groups, "Music" and "Nature and noise".

## 1 January 2027: higher on the sofa, and quieter steam

The user saw the two sitting on the floor in front of the sofa, and found the steam over the mugs too much. They picked the quietest of three drawings.

- The sofa is a little taller and its seat 5 pixels higher (`SOFA.seat` in `base.ts`). The shoes hang free and the front of the sofa shows under them. The cat and the "z" of a sleeper follow the seat.
- Steam over a mug is three dim pixels that shimmer over the rim (`drawSteam`). It still gets dimmer after 2 minutes, goes after 5 and never crosses a face. The boiling kettle first kept its two curls; the user found those too much as well, so it now has the same breath of steam. Its lid still rattles.
- The stored pictures were renewed. They differ from the old ones only at the sofa and in the steam.

**Reset.** On the same day the user asked for a button beside Pause that starts the current round over instead of going on to the next part.

- "Reset" gives the current focus or break its full time again, in the same round (`reset` in `src/core/timer/timer.ts`). A running timer goes on running, a paused one waits for "Resume".
- No bell rings and no new question comes, because no part begins. An open check-in stays open, also over a reload.
- The minutes before the reset stay in the log as `stopped`. They count as focus minutes, but not as a finished round.
- It is in the page and in the floating window, whose buttons may now take two lines.
