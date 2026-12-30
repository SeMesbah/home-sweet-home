# Development Plan: Nook

**Status (30 December 2026):** Phases 0 to 7d are built, their open points are named in each phase. **Phase 7e, the four kinds of music from your examples, has begun: "Lo-fi café" is in the app, "Persian tea house" comes next.** Phases 8 to 10 are the trial, the public release and the AI reflection. Every open phase ends with a "Risk Audit"; tasks that came out of it are marked `[WARGAME]`. The earlier plan is kept in `archive/plan-before-storybook.md`.

## 1. Project Overview & Current State

Nook is a cozy focus timer that runs in the browser. A couple and their cat live in a storybook library house, cut open like a level in a side-scrolling game. They read while you work and live their life in the house when you rest. Calm sound supports each mode, and short check-ins help you see your own patterns.

**Who it is for:** you first, for remote work. Later the public.

**The look:** `docs/looks/library/house.png`, the corrected version of the storybook house you chose. On your screen it will sit like `docs/looks/library/house-in-chrome.png`. The code that draws it is in `archive/storybook-house/`; the first version is kept in `c-storybook-house.png`.

### Your wishes and where they are

| You asked for                                                                | Where                                     |
| ---------------------------------------------------------------------------- | ----------------------------------------- |
| Menu and settings open like a game, from the top corner                      | Phase 5                                   |
| The room is the main page and fills Chrome                                   | Phase 5                                   |
| No title on the page                                                         | Phase 5                                   |
| Arcade style, not like Minecraft, everything in the library                  | Phase 5, the picture you chose            |
| An old computer in the right room, windows and shelves in their right places | Phase 5, already in the corrected picture |
| A smaller couple with room to walk, and their new hair and clothes           | drawn in Phase 5, walking in Phase 6      |
| Full screen                                                                  | Phase 5                                   |
| The couple interact, drink coffee, have a daily life                         | Phase 6                                   |
| More fire sounds, free and generated lo-fi, mellow beats for all-nighters    | Phase 7                                   |
| 24 Dec: cat ladder, coffee table, one at the computer, shorter arms          | Phase 6, part "Your corrections"          |
| Two weeks of use before anything goes public                                 | Phase 8                                   |
| 30 Dec: music like your six examples, and one made purely after science      | Phase 7d, then 7e                         |

### What works today

- Timer with breaks that start by themselves, sound made by the app, check-ins, guided breathing, patterns, sound test, backup and a support page.
- 129 logic tests and 64 browser tests in Chrome pass (23 December 2026).

### What is wrong or missing

- **The look.** The 3D hall is too much like Minecraft for you. It is also heavy: 591 KB of code before compression, and 8 to 12% of one processor core for drawing, against a goal of 5%.
- **The page is a form with a picture in it.** The room is 320 × 180 at the top, and everything else is a long list below.
- **There is no version history.** Git was never started, so a bad change cannot be undone step by step.
- **Preparation from the last days is half-finished:** `src/scene/view.ts`, `src/scene/portrait.ts` and the frame argument in `src/scene/scene.ts` exist, but the app does not use them yet. Phase 5 replaces or finishes all three.
- A reload during a break loses an open check-in.
- Nobody has listened to the sounds yet, and nobody has used the app for a full workday.
- Never tested: Windows Do Not Disturb, Firefox, Edge with Phase 4, the GitHub Actions file, hosting.

### Assumptions (tell me if one is wrong)

- "Main page in Chrome" means that the room fills the whole browser page. Making Nook the page Chrome opens with needs an address of its own, which comes in Phase 9.
- It stays night outside, as in the picture. Dawn, day and sunset become a setting in Phase 6.
- In focus time both sit on the sofa and read, as in the picture. In breaks they use the whole house.
- You use Chrome on a 1920 × 1200 screen with Windows scaling at 150%. Other sizes work too, but this one is checked first.
- Your settings, sessions and check-ins stay. Nothing you have saved is lost by the redesign.

## 2. Architecture & Scalability Principles

```
           timer (pure logic, the only source of truth)
              |  publishes: idle / focus / break / long break
   +----------+-----------+-------------+
 audio      scene      check-ins     floating window
                          |
                 browser database --> insights, export
                          |  (Phase 10, opt-in only)
                 small server endpoint --> Claude
```

| Part             | Choice                                                                                     | Why                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| App              | TypeScript 6.0.x, Vite 8, React 19 for menus and boxes                                     | Works today                                                                                        |
| House            | Flat pixel art drawn by code on a Canvas 2D, without a game engine                         | The chosen picture was already drawn by code, so it can move into the app unchanged. three.js goes |
| Sound            | Web Audio. The app composes everything; from Phase 7d single notes may be recordings (CC0) | Can be measured in tests                                                                           |
| Data             | IndexedDB through Dexie 4, checked with Zod 4                                              | Stays on your computer                                                                             |
| Beside your work | Document Picture-in-Picture                                                                | Small always-on-top window                                                                         |
| Hosting          | Cloudflare static hosting (Phase 9), one endpoint (Phase 10)                               | No server until AI is added                                                                        |
| Tests            | Vitest and Playwright with the installed Chrome                                            | Logic, sound, pictures and full flows                                                              |

**Rules for every phase**

1. `src/core` has no browser code. Audio, scene and check-ins listen to the timer and never import each other. `src/app/nook.ts` connects them.
2. The timer stores the time a phase ends. It never counts ticks.
3. Stored records have `id`, `createdAt`, `schemaVersion`. A **new field** gets a default for missing and for unknown values and **no new version number**: old backups then still import, and an older build of the app ignores the field instead of dropping all settings. Only a field that changes its meaning gets a new version, and then the upgrade must also run on import (`src/data/backup.ts`) and in the export (`src/ui/patterns/YourData.tsx`). Backups of every earlier phase must still import.
4. Server routes start at `/api/v1/`.
5. The house is described in one data file, `src/scene/house/map.ts`: rooms, floors, doors, ladders, lamps and places to be. A new room or piece of furniture needs an entry there and a drawing, no new logic.
6. What people do is data as well: `src/scene/life/activities.ts`.
7. Every text the user sees is in `src/ui/strings.ts` or `src/ui/strings.patterns.ts`.
8. All art is original.

### The picture and the page

- One drawn pixel always covers a whole number of screen pixels, so the art stays sharp. On your screen that is 4. `viewFor` in `src/scene/view.ts` decides it.
- These drawn pixels must always fit: x 28 to 452, y 6 to 220. That is the whole house from the top of the roof to the floor. Below it is only earth, which the timer bar may cover. In a normal Chrome window on your screen about 480 × 236 are visible, in full screen 480 × 300. Windows that are too small even at one screen pixel per drawn pixel show the middle of the hall.
- Around the house, sky, stars, trees and earth continue for as far as the window goes. They are drawn for the size that is needed, so no window shows an edge.
- The timer, the buttons and the menus are normal page elements on top of the picture. That keeps them readable, clickable with the keyboard and visible to screen readers.

### The house, in pixels of the corrected picture

The exact numbers are in `archive/storybook-house/map.json`.

| Room            | People walk from x to x              | Feet stand at y | What is there                                                                                                      | How to get in                                                     |
| --------------- | ------------------------------------ | --------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Hall            | 146–334                              | 208             | fire (x 162), sofa (seats 206 and 226), tea table (262), arched window (266), cat's books (289), bookshelves (210) | –                                                                 |
| Music corner    | 52–116                               | 208             | gramophone (86), shelf (58)                                                                                        | doorway from the hall, x 124–138                                  |
| Kitchen         | 52–116                               | 148             | counter (64), stove with kettle (90), mugs                                                                         | ladder from the music corner, x 112; from outside over the bridge |
| Computer corner | 364–432                              | 208             | old computer on a desk (393), chair (366), printer, small shelf                                                    | doorway from the hall, x 342–356                                  |
| Balcony         | 364–436                              | 147             | stool (390), flowers, lanterns, a closed door                                                                      | ladder from the computer corner, x 430                            |
| Attic           | 188–292, comfortable from 200 to 280 | 92              | telescope (206), round window (240), cushion (262), shelf (188)                                                    | stair from the hall, x 333 up to a hatch at x 280–301             |
| Cellars         | –                                    | –               | books and barrels, only to look at                                                                                 | –                                                                 |

Standing people are 16 to 17 wide and 36 high. His hair makes him up to 20 wide at the head and 38 high. Sitting they are 29 (her) and 32 (him) high. In the attic he fits from x 188 to 292, so nobody walks further than that. All rooms on the ground are connected, so one can walk from x 52 to 432 without a break. A test picture with standing figures in every room, doorway, ladder and stair is in `archive/storybook-house/proof.png`.

**The library wall.** Books run as one wide band under the ceiling of the hall: over the fireplace, over the sofa and as one row above the arched window. The frames are thin and dark, the rows are full, and the garland hangs under the case over the sofa. All bookcases in the house share this look (`bookcase` in `archive/storybook-house/base.mjs`). Nothing touches the stair, the window or the ceiling beam. Another version, with a ship picture over the fireplace, is `docs/looks/library/house-ship-picture.png` (`overFire: false`).

**How they look.** She has long brown hair, green eyes, an orange cardigan over a cream top and light blue jeans. He has short, wavy black hair (no curls, the user's wish of 23 December 2026) with a side parting, a loose fringe and lilac-grey strands (`HIM_SITS`), pale skin, a black polo shirt and grey joggers. Their colours are the lists `HER` and `HIM` in `src/scene/figures/people.ts`.

### How you see at a glance which mode it is

|          | Focus                                   | Break                           | Not running                |
| -------- | --------------------------------------- | ------------------------------- | -------------------------- |
| People   | both on the sofa, reading               | together, anywhere in the house | each doing something small |
| Light    | the hall glows, the other rooms are dim | lamps are on in every room      | half lit                   |
| Movement | very little                             | more, but never fast            | little                     |

The dim rooms also solve this look's weak point: it has the most small details, and they should not pull your eyes while you work.

### Limits for movement

- Nothing flashes more than 3 times a second.
- During focus one thing changes every 40 to 90 seconds. A trip to another room happens at most once in 8 minutes. The 8 minutes are my starting guess, to be checked in your trial.
- With movement set to "Still", or when the computer asks for less movement, nobody walks and the fire stands still.

### How the work is done

- One main session plans, reviews and tests. Everything that is drawn is made by the stronger model (Opus), one room or one figure at a time, and looked at before it is accepted. Sonnet agents write the code, Haiku agents the documents. Two agents never change the same file at the same time.
- Each phase ends with a tagged version in the local history, so the app can go back to it.

⚠️ DEBT: data lives in one browser on one computer. Fine for one person. Future fix: optional encrypted sync, only if testers ask for it.

## 3. Security Principles

- **Nothing leaves the device before Phase 10.** The security policy (`default-src 'self'; connect-src 'self'`) makes the browser enforce this. `config/security-headers.ts` is the only place for headers.
- **Mood data counts as health data under GDPR.** Keeping it on the device avoids most of that burden. Anything sent anywhere needs separate, explicit, withdrawable consent.
- **A wellness tool, not a treatment.** Public text says "cozy focus timer with calming sound", never "treats" or "controls anxiety". No diagnosis scores.
- **No accounts and no tracking.** There is nothing to log in to before Phase 9, and no analytics after it.
- **Secrets:** none before Phase 10. Then the API key lives only in Worker secrets.
- **Packages:** as few as possible, pinned by the lockfile, checked with `npm audit --audit-level=high`.

| Risk (OWASP)         | Where it applies here | Answer                                                                 |
| -------------------- | --------------------- | ---------------------------------------------------------------------- |
| A03 Injection        | notes, imported files | plain text only, Zod checks every import, tested with script injection |
| A05 Misconfiguration | headers               | one file, checked by a browser test                                    |
| A06 Vulnerable parts | npm packages          | lockfile, audit, fewer packages (three.js goes)                        |
| A08 Data integrity   | backups, migrations   | whole file checked before anything is written, 10 MB limit             |
| A02, A04, A09        | only the AI endpoint  | Phase 10                                                               |

⚠️ DEBT: notes are stored unencrypted, so anyone using your Windows account can read them. Accepted for personal use. Future fix: optional passphrase encryption, decided in Phase 9.

## 4. Phases

**Sizes:** S = one task for one agent. M = a few rounds of build and fix.

**Order:** 5 → 6 → 7 → 7b → 7c → 7d → 7e → 8 → 9 → 10. The new music comes before the trial, because no sound may change during it. Two tasks of Phase 7, "Lo-fi beats" and "Fire sounds", only create sound and can run beside Phase 6. All other tasks of Phase 7 wait until Phase 6 is tagged, because they change the house or the saved settings. A phase is only tagged when no other phase has unfinished changes in the folder.

### Phases 0 to 4: done

Details, numbers and known problems are in `docs/development_report.md`.

| Phase            | Built                                                       | Still open, moved to                                             |
| ---------------- | ----------------------------------------------------------- | ---------------------------------------------------------------- |
| 0 Foundations    | project, checks, security headers, browser proof            | Do Not Disturb check → 8. GitHub Actions and preview address → 9 |
| 1 Timer          | rounds, breaks, alerts, floating window, today's summary    | a full workday → 8                                               |
| 2 Sound          | noises, rain, fire, stream, birds, music, mixer, presets    | listening check, lo-fi, more fire, late night → 7                |
| 3 Living library | daily life of the couple and the cat, in 3D                 | the 3D look is replaced in 5 and 6, its daily life is kept       |
| 4 Check-ins      | check-ins, breathing, patterns, sound test, backup, support | two-week trial → 8                                               |

### Phase 5: The house fills the page

**Goal:** Opening Nook feels like opening a game: the chosen house fills the page, and everything else opens from the corner.

**MVP definition:** The storybook house fills any window, sharp and lit. The couple read on the sofa in focus and share a blanket in breaks, and the cat sleeps on its books. They do not walk yet. The timer bar, MENU, SETTINGS, check-ins, breathing and Looking back all work in the new style. You can work with it the same day.

**Test plan:**

1. `npm run check`, `npm run build`, `npm run test:e2e`: all pass, after every task and not only at the end.
2. Open Nook in Chrome on your screen: whole house visible, no title, no scroll bar, no blurred pixels. Compare with `docs/looks/library/house-in-chrome.png`.
3. Repeat at 1280 × 720, 1366 × 768, 2560 × 1440, half a screen, and 390 × 844 with a pixel ratio of 3 (phone). Also with the bookmarks bar shown. The house always fits, the timer never covers the couple, and every button lies completely inside the window.
4. Using only the keyboard: start, pause, open MENU, open SETTINGS, change the sound, close with Esc, log a check-in.
5. Before the new page is opened for the first time in your own browser, make a backup with "Your data". Import it into a test profile: all entries and settings are back.
6. In the browser's network list: nothing leaves the page's own address.
7. The house is on the page within 1 second after opening, and drawing it takes under 300 ms on your computer.

**Tasks:**

_A. Safety net and drawing_

- [x] (S) **Local history.** Run `git init -b main` in the project folder, check that `.gitignore` covers `node_modules`, `dist` and `test-results`, add `nook-backup-*` and `nook-check-ins-*` to it, commit everything as "Nook before the storybook house" and tag it `phase-4`. Only on this computer, nothing is uploaded.
- [x] (S) **[WARGAME] Settings survive a step back.** Let `loadSettings` in `src/data/db.ts` read each field on its own: a field that is missing or unknown gets its default, all others stay. Store one example backup per finished phase in `src/data/fixtures/`, starting with `phase-4.json` made of invented entries. Vitest: each one imports, and settings with one unknown value keep every other value.
- [x] (S) **Drawing kit.** `src/scene/pixels/picture.ts` holds whole-number colours and what glows, for any part of the world (`Frame`); `src/scene/pixels/light.ts` holds the lamps (`LightMap`) and writes the lit pixels (`develop`). No browser code. The pixels are the same as with the archived kit.
- [x] (M) **The house.** Move the files of `archive/storybook-house/` into `src/scene/house/` as TypeScript, with the same names (`base`, `outside`, `frame`, `stair`, `kitchen`, `music`, `hall`, `fireplace`, `sofa`, `computer`, `balcony`, `attic`, `cellar`, `light`). Each room has its own seed, so they can be moved one by one in any order. `house.ts` puts them together like `house-new.mjs` and returns two layers: `behind` (everything figures pass in front of) and `front`. The couple, the cat, the timer and the buttons are not part of it. Before the first file is moved, draw the archived house without figures once and store its unlit and lit pixels in `src/scene/house/fixtures/`. Vitest: unlit pixels are equal, lit ones differ by at most 2 per colour. Later changes to the picture replace the stored pixels on purpose and are named in the report.
- [x] (S) **Beyond the edges.** Let `outside.ts` draw sky, stars, clouds, trees and earth for any view, also left of 0, right of 480, above 0 and below 270. Tall windows get more sky and more earth with roots, stones and small glowing mushrooms. Vitest: no empty pixel for the views of 1920 × 944, 3440 × 1440, 960 × 944 and 1170 × 2100 screen pixels.
- [x] (M) **Light.** Write `src/scene/pixels/light.ts` from `light` and `bloom` of the archived kit. The lamps, their rooms and colours come from `archive/storybook-house/map.json` and move into `src/scene/house/map.ts`, each with its room. Three settings: focus (hall as in the picture, other rooms at about 30%), rest (all lamps on), idle (about 60%). The fire has 3 brightness steps and changes at most 3 times a second. Guided breathing drives the fire glow in 20 steps. The lit picture is made once per room and lamp setting and kept, so a normal frame only copies it and one room can change without the others. Figures take the light of the place where they are.
- [x] (M) **The couple and the cat, sitting.** Move `archive/storybook-house/figures/figures.mjs` into `src/scene/figures/people.ts` and `cat.ts`, unchanged for reading on the sofa. Draw two more poses in the same style with the same heads and colours: both under a blanket with mugs and leaning together (rest), and one reading while the other holds a mug (idle). The cat sleeps, or sits awake. Small life: blink, page turn, steam, the cat's breathing. Check faces at normal size first, then enlarged 10 times. The user sees the new poses at the checkpoint.

- [x] (S) **[WARGAME] One place that draws.** Rewrite `src/scene/scene.ts`: `draw(context, state, view)` puts `behind`, figures, `front` and light together for exactly the view it is given, one drawing per window size. Remove the shared 320 × 180 picture and the old positions in `src/scene/view.ts`. Keep the rule that one failed picture does not stop the next. Do this before "Full page".

_Checkpoint: before the menus are built, you see the real page on your screen. Until part B is done, the house lies behind the old page._

_B. The page_

- [x] (S) **Full page.** Finish `src/scene/view.ts` with the area from section 2 (`page`: x 28–452, y 6–220, spare height goes 35% above and 65% below; a window that is still too small is centred on the hall) and `close` for the floating window (the hall, x 138–342, y 100–212). Change `src/ui/Room.tsx` to a canvas that fills its window, uses `devicePixelContentBoxSize`, and draws again at once, in the same step, when the size or the Windows scaling changes. The observer belongs to the window the canvas is in (`new host.ResizeObserver`), otherwise the floating window stays blank while the tab is hidden. Without `devicePixelContentBoxSize`, use the CSS size times `devicePixelRatio`. Vitest for the sizes in test step 3 and for 1920 × 890 (bookmarks bar). Remove the early `return` in `src/scene/view.test.ts` that skips windows where the house does not fit.
- [x] (S) **Narrow windows.** In a window about 800 pixels wide the house is drawn at half the size it could have, because one drawn pixel always covers whole screen pixels and the area that must fit is a few pixels too wide. Find a way to use the next larger size there (a slightly smaller must-fit area, or steps of half a size) without blurring, and without cutting off anyone. _Done from 800 screen pixels of width on, if the window is also high enough (680)._
- [x] (S) **Timer bar.** Write `src/ui/game/TimerBar.tsx`: one slim bar at the bottom centre with phase, clock, progress and round, as in `house-in-chrome.png`. When the view shows 262 drawn rows or more, use the taller box from `docs/looks/library/house.png`. Before a session it holds "Start focus". Left and right of it, so that they never cover the couple, are the buttons: "I'm anxious now" on the left, Pause or Resume, Rest now or Skip break, and 5 more minutes (same rules as today) on the right. In narrow windows they form a row under the bar. They appear on mouse movement, touch, any key or keyboard focus, and hide after 4 seconds of stillness while a session runs. Hiding only makes them transparent, so the Tab key still finds them. They never hide while the mouse or the keyboard focus is on them, while the session is paused, or while a message or question is shown. The clock never hides. No text is smaller than 16 CSS pixels, so on phones the bar is larger than the drawing around it. "Turn sound back on" shows here after a reload.
- [x] (M) **Game menu.** Write `src/ui/game/GameMenu.tsx`: MENU at the top right drops down a framed panel in 0.15 s, in stepped pixels, over the dimmed but living house. Entries: Continue, "I'm anxious now" (always there; a long break adds "Breathe with me" below it, as today), Looking back, Floating window, Full screen, Support, End session, and today's summary at the bottom. Arrow keys move, Enter chooses, Esc closes and gives the keyboard focus back to the button. Only one panel is open at a time, and a check-in that arrives meanwhile waits until the panel is closed. The frame and this rule are built here and used again by the settings. With less movement it appears at once.
- [x] (M) **Settings menu.** Write `src/ui/game/SettingsMenu.tsx` in the same frame with tabs on its left side: Sound, Rhythm, Room, Check-ins, Alerts. Volume and both sounds go to Sound, the custom minutes to Rhythm, movement to Room, alerts and "Open the floating window when I start" to Alerts. Move the existing controls out of `SettingsPanel` in `src/ui/App.tsx` without changing what they do. Sliders look like game sliders and stay real `<input type="range">`. Fits into 1280 × 620 CSS pixels without scrolling, except the open mix.
- [x] (S) **Dialogue box.** Show check-ins, focus rating, breathing and the log after it in one framed box at the bottom, with the cat's face on the left like in a story game (`src/scene/portrait.ts`, 32 × 32, drawn properly). The clock stays visible in a thin strip. Arrow keys only move between the answers of a scale; Enter, Space or a click answers, so that no rating is saved by accident. Esc does nothing here, and the box never takes the keyboard focus by itself. Skip stays one tap. The questions and their timing do not change.
- [x] (S) **Looking back and Support.** Open `src/ui/patterns/Patterns.tsx` as a large framed panel over the dimmed house instead of a separate page. Same content, same colours for the charts, Esc closes. Support moves out of the part that is loaded later into the main bundle, so that it opens even without a network or after an update.
- [x] (S) **Things to click in the house.** Real buttons without a visible box over the gramophone (opens Sound), the old computer (opens Looking back) and the fire (opens MENU with "I'm anxious now" selected; it does not pause the session by itself, because the fire is large and easily clicked by accident). On hover or keyboard focus the thing gets a bright outline and a small label. Positions come from `src/scene/house/map.ts`.
- [x] (S) **Full screen.** A button in the menu and the F key, only without Ctrl, Alt or the Windows key and not while an input, a list or a text field has the focus. Esc leaves it, and an open panel closes together with it. MENU, SETTINGS and the button row hide after 4 seconds without mouse movement, the clock stays. Without support in the browser the entry is not shown.
- [x] (S) **No title on the page.** Remove the visible heading and the tagline, after the timer bar shows the round. Keep a heading only for screen readers, and keep the time in the browser tab.
- [x] (S) **Floating window.** The same style in 320 × 340: the hall, the clock, the buttons, and the dialogue box in place of the room while a question is open. Nothing scrolls, nothing is cut off, and it never takes the keyboard focus.
- [x] (S) **Open check-in survives a reload.** Keep the draft of an open check-in in `sessionStorage` under `nook-checkin`, next to `nook-running` in `src/data/db.ts`, checked with Zod when it is read. Store the round and the start time of its break with it, and restore it only if both still match and check-ins are switched on. Remove it when it is saved, skipped or its break ends, and after an import or "Delete everything".

_C. Clean up_

- [x] (S) **[WARGAME] No message gets lost.** Before anything is deleted from `src/ui/App.tsx`, give each of these a place on the new page: loading, "open in another tab" with its button, the three messages (computer slept, not saved, sound failed), the support line after a very high answer, "Let it move", "Turn sound back on", the sound test label and the paused state. The floating window also keeps the support line, "Let it move" and the volume. Messages never hide by themselves. One browser test each for "not saved", the support line and the other tab.
- [x] (S) **[WARGAME] Never a blank page.** Add an error boundary around Looking back and a second one around the whole page. Both show the crisis lines and a "Reload" button. Browser test: block the file of Looking back and the network, then open Looking back and Support. The clock goes on, and Support shows its lines.
- [x] (S) **[WARGAME] Tests that see what you see.** Layout tests check that every button and the clock lie completely inside the window, in the tab and in the floating window, instead of only looking for scroll bars. Tests for hidden buttons read the real visibility. The fire test looks at the fire's place in the house and still requires a warmer picture in breaks than in focus.
- [x] (S) **Remove the 3D look.** Delete `src/scene/library/`, `src/scene/room.ts`, `three` and `@types/three`. `archive/3d-library/` stays. `src/scene/life/` stays as it is, unused but tested, until Phase 6. Until then `src/scene/figures/still.ts` picks the sitting pose from the mood.
- [x] (M) **Tests.** Every task above moves the browser tests it breaks: same behaviour, new places. This last task adds: no scroll bar at the six sizes, keyboard only, Esc everywhere, hidden buttons return, one panel at a time, the house is drawn with the security headers on.
- [x] (S) **Documents.** Update `CLAUDE.md` ("Where things are") and `docs/development_report.md`.

**If it goes wrong**

- Drawing the house takes longer than 300 ms on your computer: draw it once during the build and ship it as an image from our own address.
- The timer bar covers the couple at a common size: the bar gets smaller, the house does not.
- Saved entries or settings are missing after the first start of the new page: stop, go back to `phase-4` and import the backup made before it.
- You don't like the real page at the checkpoint: stop, change the picture, and build no menus until it is right.
- Everything goes wrong: go back to the version tagged `phase-4`.

**Scalability notes:** The house as data makes later rooms, seasons or a second look cheap. ⚠️ DEBT: the figures cannot walk yet. Acceptable because the app is already useful like this. Fix: Phase 6.

**Security checklist:**

- [x] No new package. `npm audit --audit-level=high` is clean after three.js is gone (A06)
- [ ] Sizes and positions are set through element properties, so `style-src 'self'` stays as strict as it is. No package that writes styles into the page, and all styles are loaded from the start, because the floating window copies them when it opens (A05)
- [ ] Notes and imported text are still shown as plain text, injection tests pass on the new boxes (A03)
- [ ] The kept check-in draft is checked with Zod when it is read, and "Delete everything" removes it (A08)
- [x] "I'm anxious now" and Support are never more than two clicks away _While breathing, Support has a button of its own._

**Definition of Done:**

- [ ] All tasks checked
- [ ] Test plan passes
- [ ] You have seen the page on your own screen and said yes
- [ ] `docs/development_report.md` updated, version tagged `phase-5`

#### Risk Audit

| Move/Task                        | Expected Observation                                        | Likely Failure                                                                                                                                                               | Causal Action                                              | Counter-Move                     | Prevention (added to plan)                                                                                                   |
| -------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Moving the house into the app    | The picture in the app equals the archived one              | [HIGH] The test can never pass, and an agent loosens it until it proves nothing. Rooms shared one stream of random numbers, and the file wrote pictures when it was imported | Splitting and changing the picture in one step             | Move the rooms again, one by one | The archived house now has one file and one seed per room, stored pixels to compare with, and the task moves it file by file |
| New page instead of the old list | Every message and safety button of today is still there     | [HIGH] "Not saved", the support line after a very high answer, "Let it move" and the other-tab page disappear, because no task named them                                    | The page is rebuilt from a list of new parts               | Bring them back from `phase-4`   | [WARGAME] No message gets lost                                                                                               |
| Looking back and Support         | Support opens in every situation                            | [HIGH] A blank page after an update or without a network, because Support is loaded later and nothing catches the error (`src/ui/App.tsx`, `lazy`)                           | Support shares a file with the charts                      | Reload the page                  | Support in the main bundle, [WARGAME] Never a blank page                                                                     |
| "I'm anxious now"                | Always one click away                                       | [HIGH] It is missing in long breaks. The plan said "Breathe with me" replaces it; today both are shown                                                                       | A wrong sentence in the plan                               | Add it again                     | Sentence corrected, browser test in a long break                                                                             |
| Dialogue box                     | A rating is saved only when you mean it                     | [HIGH] One press of an arrow key saves an answer, or Esc stores half an entry                                                                                                | "Arrow keys answer a scale", "Esc everywhere"              | Delete the wrong entry           | Arrows only move, Esc does nothing in the box                                                                                |
| Full page                        | The house stays large on your screen                        | [HIGH] With a bookmarks bar the picture drops from 4 to 3 and shrinks by a quarter: only 24 screen pixels were spare                                                         | The area that must fit included the ground under the house | Hide the bookmarks bar           | Area ends at y 220, tested with 890 pixels of height                                                                         |
| Browser tests                    | A hidden or cut button turns a test red                     | [HIGH] Tests stay green, because a page without scrolling never shows a scroll bar and transparent buttons count as visible                                                  | Tests are moved in one go at the end                       | Compare with pictures by hand    | [WARGAME] Tests that see what you see                                                                                        |
| Saved settings                   | Rhythm, sounds and volume survive an update and a step back | [HIGH] An older or newer build finds one value it does not know, takes defaults for all of them, and the next change saves them (`loadSettings` in `src/data/db.ts`)         | All fields are read as one block                           | Import the backup                | [WARGAME] Settings survive a step back                                                                                       |
| Canvas in the floating window    | Sharp and never blank                                       | [MED] It stays blank after resizing while the tab is hidden                                                                                                                  | The size observer belongs to the hidden tab                | Close and open the window        | Task text: observer of its own window, draw at once                                                                          |
| Open check-in after a reload     | The same question once, in the same break                   | [MED] An old draft appears in a later break or after an import                                                                                                               | The draft does not know its break                          | Skip it                          | Round and start time are stored with it                                                                                      |
| Clicking the fire                | Nothing you did not want                                    | [MED] A stray click during focus pauses your work                                                                                                                            | The fire is large and starts breathing directly            | Continue the session             | The click opens the menu first                                                                                               |
| Drawing the scene                | The page shows the new house                                | [MED] The old 3D drawing stays in use or the build breaks, because no task owned `src/scene/scene.ts`                                                                        | Missing task                                               | Go back one commit               | [WARGAME] One place that draws                                                                                               |

**Fork trigger:** if you want changes at the checkpoint, make them in the picture first. Menus and hotspots wait, because their positions come from it.

**Fork trigger:** if drawing takes over 300 ms in the browser, first keep the unlit layers in memory. Only if that is not enough, ship the house as an image.

**RECON NEEDED:** how high is the page in your everyday Chrome? At the checkpoint, read `innerHeight * devicePixelRatio` in your window. Below 860 the picture drops to 3, and the area must be made smaller before the menus are built.

### Phase 6: They live in the house

**Goal:** The couple and the cat have a daily life in all the rooms, and one glance tells you whether it is time to work or to rest.

**Order:** You asked for this phase on 23 December, so it comes before the rest of Phase 5 (MENU, SETTINGS and the clean-up). Those follow afterwards.

**MVP definition:** In a break they walk through the house, make coffee, pour tea, hand each other a cup, dance by the gramophone, play an old game together at the computer and look at the sky through the telescope. The cat eats in the kitchen, wanders through all rooms and goes outside to look at the sky. Hot cups steam so that you can see it. In focus the couple come home to the sofa and read.

**Test plan:**

1. A simulated day of 8 hours, with 20 different seeds: nobody gets stuck, stops outside a named place, shares a ladder, or does a break activity during focus. Everyone has settled 45 seconds after a change of mode, also when the bell rings while both are at the telescope.
2. In the simulated focus time: at most one trip to another room in 8 minutes.
3. Set focus and break to 1 minute and watch a full round: kitchen lamp and kettle, bell, lamps go on, they meet, bell, back to the sofa.
4. Drawing cost, measured with `scripts/real-run.mjs` after the task "Measure" has adapted it (on battery, two runs, rain on): at most 5% of one core when settled, 8% when someone walks.
5. Show someone two pictures, one in focus and one in a break: they can tell which is which without reading.

**Tasks:**

- [x] (M) **Map.** Complete `src/scene/house/map.ts` with the table from section 2 and `archive/storybook-house/map.json`: floors with their walkable x range, doorways, ladders, the stair with its hatch, a picture frame for each room (for the floating window), and named places to be (position, which way to look, height of the seat). Vitest: every place stands on a floor or a seat and can be reached from every other place, and a standing figure of 17 × 36, and one with a head 22 wide and 38 high, fit everywhere they can walk, hatch and doorways included (the doorways are 41 high and 14 wide, people pass them in front of the frame).
- [x] (M) **Ways.** Replace `src/scene/life/routes.ts` with `ways.ts`: the shortest way over floors, doors and ladders. Walking 18 drawn pixels a second, climbing 12. A ladder, or the stair together with its hatch, is one link with one lock. The lock is taken when stepping on and freed when stepping off. Whoever waits, at either end, stands 12 pixels to the side. A new plan halfway turns around on the spot if that way is shorter. The cat takes ladders in small jumps and ignores the lock. Two people may pass each other on a floor, the one behind is drawn 3 pixels higher. Vitest: both want to go in opposite directions; the bell rings while someone is halfway up.
- [x] (M) **Life.** Rewrite where people are in `src/scene/life/life.ts`; the old code calculates in metres on a 3D floor. A position is now a floor or ladder, an x and how far along. Keep the seed, the weighted choice, the memory, the casting of roles, the meetings and the kettle. Delete `places.ts`, `routes.ts` and `sight.ts` with its two tests, and replace `src/scene/figures/still.ts`. Someone who waits for the other waits up to 45 seconds. In a break the next shared scene starts at the earliest 45 seconds after both have arrived. Add the rule for trips during focus from section 2. The same agent does "Ways", "Life" and "Things to do", one after the other, because they cannot be tested apart. `life.test.ts` runs the test plan's step 1.
- [x] (M) **Things to do.** Rewrite `src/scene/life/activities.ts` for the rooms. _Focus:_ read, turn a page, sip, fetch a book from the hall shelf, put a log on the fire, rarely fetch tea from the kitchen. An activity that leaves the hall is marked as a trip and is only chosen when the last trip was 8 minutes ago; the cat and the kettle in the last minute do not count. When nothing is running, there is nothing to distract you from, so everything from the break is allowed, each for themselves more often than together. _Break:_ make coffee or pour tea and hand it over (kitchen), bake biscuits together and carry them to the sofa on a tray (kitchen), feed the cat (kitchen), choose a record and dance slowly (music corner), play an old game or look at pictures together (old computer), water the plants and look out (balcony), look through the telescope (attic), look at the stars side by side (attic or balcony), board game, cocoa under a blanket, a hug, reading aloud, playing with the cat (hall). The parts of the day stay as they are. Long breaks prefer shared activities that last.
- [x] (M) **[WARGAME] People: parts first.** One agent draws `src/scene/figures/parts.ts`: the two colour lists from the corrected picture (she: long brown hair, green eyes, orange cardigan, light blue jeans; he: full curly black hair as in `HIM_SITS`, pale skin, black polo shirt, grey joggers), both heads from the front, the side and behind, bodies, arms and legs, 17 × 36 standing (his hair up to 22 wide and 38 high), 29 and 32 high sitting. Plus one sheet with everything side by side. You see the sheet before anything else is drawn. The next three tasks each own one file (`walk.ts`, `doing.ts`, `together.ts`) and never change `parts.ts`.
- [x] (M) **People: moving.** Draw standing, walking (4 pictures, both directions), climbing (2, from behind) and going through the hatch for both, 17 × 36. Same heads, hair and clothes as on the sofa. Head, body, and arms with what they hold are separate parts, so one drawing serves many activities.
- [x] (M) **People: doing.** Arms and props for reaching, pouring, holding out and taking a cup, drinking, winding the gramophone, typing and using the mouse, watering, looking through the telescope, kneeling at the board game.
- [x] (M) **People: together.** Handing over a cup, slow dance (4 pictures), hug, leaning together, playing side by side. Drawn as pairs, so that hands and shoulders really meet. A pair is only drawn while both have arrived at the same place for the same activity; in every other case two single people are drawn. A cup in the hand disappears when the mode changes. Vitest: change the mode at every 0.2 seconds of a handover and of a dance, there are always two whole people.
- [x] (M) **Cat.** Walk (4), climb, sit, sleep, wash, stretch, jump up and down, eat, drink, play, gaze at the sky from behind, lie by the fire. The cat has favourite places in every room: its bowls in the kitchen (they fill one after someone fed it, and are empty after it has eaten), the keyboard of the computer, the record cabinet while music plays, the warm spot on the sofa when nobody sits there. It goes outside alone, over the bridge or up to the balcony, sits down and looks at the moon and the stars. During focus it does this too, but at most every 8 minutes, because it is small and quiet.
- [x] (S) **Hot cups.** Steam from a cup is clearly visible at normal size: about 9 pixels high, bright near the cup and fading above, four pictures. It is strong when the cup was just filled, thinner after 2 minutes and gone after 5, or when the cup is empty. It never crosses a face. The kettle and the teapot steam too. At most 3 changes a second.
- [x] (S) **Lamps follow them.** In focus the lamp of a small room goes on when someone is in it and off when they leave. In the last minute of focus the kitchen lamp goes on, one person walks to the stove and the kettle steams. With less than 45 seconds of focus left they go at once.
- [x] (S) **Your corrections, 24 December.** (1) The cat went up to the roof through thin air, from the lantern post. It gets a way that one can see, for example a small cat ladder leaning from the bridge against the eave, and touches something on every step; the same check for every other way and place of the cat. (2) The pile of giant books beside the sofa becomes a coffee table with a few books of normal size underneath; the cat sleeps on it. (3) Only one of them plays at the computer while the other does something else elsewhere; the pair pose "playGame" goes. (4) Arms and hands of both are shorter in every pose: never longer than from the shoulder to the hip, raised hands end about at the top of the head, and climbing hands hold the rungs beside the head. (5) Nobody waits for a turn at the telescope: one looks at the stars, the other does something else, then both look out of the round window. (6) They clearly sit on the couch: the blanket ends above the shins, and the seat is two pixels higher.
- [x] (M) **Outside.** Rain around the house and on the roof when the rain sound is on, slow clouds, a shooting star now and then in breaks. Wish of 24 December: daytime with sunny, rainy and snowy days. Two settings in the Room tab: "Time of day" (Follows the clock, default; Day, Sunset, Night) and "Weather" (Changes by itself, default; Sunny, Rain, Snow). The weather is made up on the computer, nothing is asked from the internet. In rain and snow nobody goes outside. Follow rule 3 of section 2: a new field with a default, no new version number. _Done on 24 December. The clouds stand still only in a clear night._
- [x] (S) **Sound and screen.** The record turns and notes rise only while music plays. `src/ui/App.tsx` tells the scene whether music plays, the same way it already does for rain (`raining`); today `music` is always false. The scene imports nothing from `src/audio`. The computer shows a small sleeping cat in focus and moves only in breaks. Browser test: a preset with music turns the record, silence does not.
- [x] (S) **Floating window follows.** It shows the room where both are, and the hall when they are in different rooms. It changes with a soft dither fade, at most once in 20 seconds, and always shows the hall in focus.
- [x] (S) **Less movement.** With "Still", each mode shows one fitting picture: reading in the hall, or cocoa under the blanket. Changes of mode are a simple cut. Rain is a fixed pattern, and clouds, record and screen stand still. _Rain is drawn and tested now._
- [x] (S) **[WARGAME] Back from a pause.** When more than 5 seconds passed since the last picture (hidden tab, sleep, reload), everyone is placed directly where the current mode wants them instead of walking home while you already work. The page and the floating window share one life. Change the test "does not jump after a long pause" in `src/scene/life/life.test.ts` to expect this.
- [x] (S) **Measure.** Adapt `scripts/real-run.mjs` to the new page: today it only measures the floating window during focus and clicks buttons that no longer exist. Add two runs with the page visible, 30 seconds in focus and 30 seconds from the start of a break, both with rain. It opens windows, so warn the user first. Write the numbers into the report. _Measured without a visible window on 24 December; the numbers are in the report._

**If it goes wrong**

- The small rooms distract you during focus: a switch keeps everyone in the hall while you work.
- More than 8% of a core when someone walks: draw only the parts that changed, then lower the number of pictures a second. If it is still above 8%, stop and find the cause before adding activities.
- A walking figure looks wrong after three rounds: that activity starts with a short fade instead of a walk.

**Scalability notes:** New activities, pets, seasons and clothes are data plus drawings. The life simulation has no drawing in it, so it can be tested at high speed. ⚠️ DEBT: both people share one body shape, so other couples can only differ in hair, skin and clothes. Fine for you. Fix: more body shapes, if testers ask in Phase 9.

**Security checklist:**

- [ ] The new setting is checked with Zod, and an unknown value falls back to its default without touching the other settings (A08)
- [ ] The example backups of Phase 4 and Phase 5 and a new one import, a broken one changes nothing (A08)
- [ ] All drawings are original, listed in `assets-src/LICENSES.md` as made for Nook

**Definition of Done:**

- [ ] All tasks checked
- [ ] Test plan passes
- [ ] You have watched one real break and said yes
- [ ] `docs/development_report.md` updated, version tagged `phase-6`

#### Risk Audit

| Move/Task                      | Expected Observation                                             | Likely Failure                                                                                                                                                    | Causal Action                                | Counter-Move                        | Prevention (added to plan)                                     |
| ------------------------------ | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ----------------------------------- | -------------------------------------------------------------- |
| Setting "Outside"              | After a step back to `phase-5`, all other settings are unchanged | [HIGH] The older app finds a version it does not know, takes defaults for everything and saves them. Old backups are refused as damaged. Repeated in a small test | "Settings record version 4 with a migration" | Import the last backup              | No new version number for a new field (rule 3 of section 2)    |
| Coming home to the sofa        | Everyone sits 45 seconds after the bell                          | [HIGH] The old limit of 30 seconds cannot be met: 21 seconds from the attic for one person, about 32 for two                                                      | The limit came from the small 3D room        | Raise the limit, not the speed      | 45 seconds in the test plan and in "Life"                      |
| Ladders and stair              | Nobody waits longer than the other needs                         | [HIGH] Each holds one part of the stair and waits for the other for ever, or someone jumps to another floor when the mode changes halfway                         | Stair and hatch are locked one by one        | Place both directly at their goal   | One link, one lock, turning halfway, with tests                |
| Moving the life into the house | The simulated days pass                                          | [HIGH] Patched code still calculates in metres, people stand in walls. Positions, distances and seats are all 3D (`src/scene/life/life.ts`)                       | The word "move"                              | Start the file again from its tests | Task says rewrite, names what stays, one agent for three tasks |
| Back from a hidden tab         | They sit when you return to your work                            | [HIGH] They walk home for up to half a minute while you already work, because nothing is calculated while the page is hidden                                      | An old test demands exactly this             | Click once into the page            | [WARGAME] Back from a pause                                    |
| Drawing people in three tasks  | They look like the same two people everywhere                    | [MED] Heads, colours and sizes drift apart, and three agents change one file                                                                                      | No shared parts                              | Draw again from the sheet           | [WARGAME] People: parts first                                  |
| Shared scenes                  | Always two whole people and at most one cup                      | [MED] A bell in the middle of a handover leaves half a pair or a floating cup                                                                                     | A pair is one drawing                        | Draw them as single people          | Rule and test in "People: together"                            |
| Trips during focus             | At most one in 8 minutes                                         | [MED] Coffee is chosen like every other quiet activity, so they run to the kitchen all the time                                                                   | The rule is a sentence, not part of the data | Keep everyone in the hall           | Activities are marked as trips                                 |
| Record player                  | It turns when music plays                                        | [MED] It never turns and no test notices, because `music` is always false today                                                                                   | Only the drawing was planned, not the signal | Remove the movement                 | Signal and browser test in "Sound and screen"                  |
| Measure                        | Real numbers for focus and break                                 | [MED] The old script measures only the quiet floating window, so a slow page looks fine                                                                           | "Same script"                                | Look at the task manager            | Task adapts the script first                                   |

**Fork trigger:** if 45 seconds of coming home disturb you at the start of focus, nobody goes to the attic in the last minute of a break.

**Fork trigger:** if a walking figure costs more than 8% with rain, draw the rain every second picture before removing activities.

**RECON NEEDED:** the drawing cost on your laptop can only be measured once people walk. Measure after the first walking figure, not at the end of the phase.

### Phase 7: Sounds for long nights

**Goal:** Sound you want to leave on all day, and through an all-nighter.

**MVP definition:** Lo-fi beats made by the app, three kinds of fire and a "Late night" preset, next to everything that exists today.

**Test plan:**

1. Every preset, 150 seconds rendered without playing it, as `tests/e2e/app.spec.ts` does today: −23 ± 1 LUFS, sample peaks under −3 dBFS, no clicks, and the same seed gives the same result. The limits in the test stay as they are.
2. Four simulated hours with Beats and Late night in the mix: the number of audio nodes stays under 250, and the test proves that beats were really started.
3. 30 minutes of Late night in a hidden tab: no gap longer than 0.2 s.
4. You listen to each new sound for ten minutes while working, and none annoys you.

**Tasks:**

- [ ] (S) **Listening check of what exists.** Export 10 minutes of every preset as files for you, and write down what you like and dislike. Fix what annoys you before adding new sounds.
- [x] (S) **Three kinds of rain.** After the listening on 24 December the rain was replaced: no tones, only drops. Kinds: on the roof, in the garden, steady far away, chosen like the kinds of fire. _Asked for and approved by you from samples._
- [x] (M) **Lo-fi beats.** Write `src/audio/music/lofi.ts`: 70 to 85 BPM with slow swing, soft kick, brushed snare, warm electric piano chords, round bass, light vinyl crackle. No voices, no sudden sounds, dull above 6 kHz. Chords and patterns come from a seed and keep changing. It becomes a channel of its own ("Beats"), so the quiet focus music stays free of drums. This task only creates and measures the sound; the slider and the saved value come with the task "Data". Drums are prepared as one-bar pieces instead of one audio node per hit. Drum attacks take at least 4 ms, so that the click test passes unchanged.
- [x] (M) **Your wish of 24 December: nothing repeats.** Rain, birds, fire and stream are no longer loops of 23 to 83 seconds but endless sound made piece by piece, with slow changes over minutes. Focus and break music get sections, returning but changed motifs and better instruments instead of five fixed phrases and four chords. The reasons and sources are in `docs/sound-research.md`. Tests compare 60 simulated minutes and must fail for the old sounds. A sound test that is still running is ended with a friendly sentence, because its ratings belong to the old sounds. _You still have to listen._
- [x] (S) **Fire sounds.** Extend `src/audio/nature/fire.ts` with three kinds: small hearth (today's), big crackling fire, glowing embers. Each kind is a layer of its own in `src/audio/mix.ts`, like white, pink and brown noise, because `src/audio/mixer.ts` keeps finished sounds by layer name. The small hearth keeps its character of today. The choice sits under the fireplace slider and comes with the task "Data".
- [x] (M) **Late night.** A preset for focus and for breaks: beats in front, soft rain and embers behind them. It has the same loudness as every other preset (−23 LUFS), "quiet" only describes the balance. While it plays, the house is darker, the lamps are warmer and the people are sleepier (they doze, they share the blanket). Breaks keep coming as usual. _There is also a preset "Lo-fi beats" with the beats alone._
- [x] (S) **Data.** In one task: add the beats level (0 when missing) and the kind of fire (small hearth when missing) to `src/audio/mix.ts`, to the saved settings in `src/data/db.ts` and to the sliders. Follow rule 3 of section 2: no new version number. Old settings keep their balance. The sound test accepts the new presets, and running tests keep working.
- [ ] (S) **Free tracks, only with your yes.** Look for lo-fi tracks whose licence allows use inside a public app (CC0 first). For each one, show you the title, the source, the licence and the size, and download only what you approve. List each in `assets-src/LICENSES.md`, serve it from our own address, and match its loudness.
- [x] (S) **[WARGAME] Improved presets reach you.** `loadSettings` in `src/data/db.ts` takes the levels, the noise and the kind of fire from the preset table whenever the saved preset is not "custom" and keeps only the pulse switch. Vitest: a saved "Fireside" with old levels loads with the levels of today's table, a custom mix stays untouched.
- [x] (S) **[WARGAME] Fair sound test.** Before a preset's sound is changed, finish or cancel a running sound test, and write the change into the report. A test must not mix ratings of two different sounds under one name.
- [ ] (S) **[WARGAME] Tests that really hear the new sounds.** Add Beats and Late night to the four-hour test in `src/audio/mixer.test.ts` and let `runProof` in `src/spike/` play a named preset through the real mixer instead of white noise. It opens windows, so warn the user first.

**If it goes wrong**

- The generated beats still sound cheap after three rounds: use approved free tracks instead and leave the generator out.
- No track has a clear licence: use only the generated ones.

**Scalability notes:** Sounds load when they are needed and stay under 15 MB together. A new layer needs an entry in `src/audio/mix.ts` and `src/audio/mixer.ts` and a measured loudness correction there.

**Security checklist:**

- [ ] Every audio file has a recorded source and licence
- [ ] Sound comes only from our own address, the security policy stays unchanged (A05)
- [ ] Downloaded files are checked for type and size before they enter the project (A08)

**Definition of Done:**

- [ ] All tasks checked
- [ ] Test plan passes
- [ ] You have chosen a default for focus and one for breaks
- [ ] `docs/development_report.md` updated, version tagged `phase-7`

#### Risk Audit

| Move/Task                       | Expected Observation                                                  | Likely Failure                                                                                                                                                                  | Causal Action                                             | Counter-Move                                 | Prevention (added to plan)                                                         |
| ------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------- |
| Data: beats and kind of fire    | A backup and settings from Phase 6 load, every slider keeps its place | [HIGH] The new channel exists before the settings know it: the level is lost on reload, the sum becomes "not a number" and all sound stops (`layerGains` in `src/audio/mix.ts`) | Channel and saved setting are added in two separate tasks | Take the channel out until both are ready    | Lo-fi and Fire only create sound, "Data" adds channel, setting and slider together |
| Late night                      | Same measured loudness as the others, house darker                    | [HIGH] "Lower volume" breaks the loudness test, and an agent loosens the test to get it through. The sound test is then unfair                                                  | Quiet is described as volume instead of balance           | Restore the test limits, correct the balance | Wording changed: same loudness, softer balance                                     |
| Tests 1 to 3                    | They fail when a new sound is broken                                  | [HIGH] They pass without ever playing the new sounds: the four-hour test and the hidden-tab proof use their own fixed mixes                                                     | "Add tests" without saying what must be heard             | Play the preset by hand in the proof page    | [WARGAME] Tests that really hear the new sounds                                    |
| Listening check                 | You hear the improved sound the next day                              | [MED] Your settings hold a copy of the old levels, so the fix never arrives                                                                                                     | A preset is saved as numbers                              | Choose the preset again                      | [WARGAME] Improved presets reach you                                               |
| Sound test while presets change | 16 ratings of the same two sounds                                     | [MED] Ratings before and after a change are mixed under one name                                                                                                                | Preset tuned during a running test                        | Discard the test and start a new one         | [WARGAME] Fair sound test                                                          |
| Fire sounds                     | Switching the kind changes the sound at once                          | [MED] Nothing changes, because the first fire stays in the cache                                                                                                                | The kind is only passed to the generator                  | Make each kind a layer                       | Task text now demands one layer per kind                                           |
| Free tracks                     | File, source and licence are listed                                   | [MED] The licence allows use in an app but not in a public code repository                                                                                                      | Only one of both uses is checked                          | Remove the track                             | Licence must allow both, see the line below                                        |

**Fork trigger:** if the generated beats still sound cheap after three rounds, take the approved tracks and play them with a normal audio element from our own address. Decoding them completely costs about 90 MB of memory per track.

**Fork trigger:** if 250 nodes are not enough, shorten the time that beats are planned ahead. Do not raise the limit.

**RECON NEEDED:** for each proposed track, does its licence also allow storing the file in a public code repository? Read it on the original page and show it to the user before downloading.

### Phase 7b: Home Sweet Home, a real web app

Your wish of 24 December 2026: "make the name home sweet home and make it an official webapp, for phone experience rotate it instead of adding depth to the home setup". The technical part of Phase 9 moves here. Going online still needs your yes to a place and an account.

**Goal:** The app is called Home Sweet Home, can be installed like an app, works without internet and fills a phone screen.

**MVP definition:** Chrome offers to install it. Installed, with the internet off, one whole round runs with sound. On a phone held upright the house lies sideways and fills the screen, and turning the phone makes it upright.

**Test plan:**

1. No text on the page, in a file name, a notification or the window title says "Nook".
2. All settings, entries and backups from Nook are still there after the rename.
3. Browser test: load once, switch the network off, load again, start a round, sound plays.
4. Browser test: a new version waits while a session runs and takes over at the next start.
5. At 390 x 844 (ratio 3) and 360 x 800 (ratio 3) the house is turned by a quarter and fills the screen, at 844 x 390 it is upright. Every button is inside the screen and can be pressed where it is seen.

**Tasks:**

- [x] (S) **New name.** Every text people see says Home Sweet Home, also file names of downloads and the window title. No visible title on the page, as before. Names inside the browser's storage and in backups (`nook`) stay, because changing them would lose entries.
- [x] (M) **Phones: the house lies sideways.** When a phone is held upright, the whole page is turned by a quarter, so that the house fills the screen and no extra sky and earth is added above and below. Held sideways it is upright. Buttons are at least 44 pixels high. No floating window on phones. Narrow windows on a computer stay as they are.
- [x] (S) **App icon.** The storybook house as an original pixel drawing, in all sizes that phones and computers ask for, also with room at the edges for round icons.
- [x] (M) **Installable and offline.** Web app manifest and a service worker written by hand, registered from the bundled code. The page comes from the network first, files with a hash in their name from the cache first. `sw.js` is never cached. Only files from our own address are stored. Updates wait until no session runs.
- [x] (S) **[WARGAME] Emergency brake.** A second, tested service worker that deletes all caches and removes itself.
- [x] (S) **Public build.** `spike.html` is not part of it.
- [ ] (S) **Going online.** Only after your answers: where, and under which account. You create the account yourself.

**Known about the name:** "Home Sweet Home" is an everyday phrase, so it is hard to protect and hard to find in a search. Check trademarks and domains before the public release.

**Security checklist:**

- [x] The security policy does not get weaker (A05)
- [x] The service worker stores only our own files and never what you typed (A08)
- [x] No new package (A06)

**Definition of Done:**

- [ ] Test plan passes
- [ ] You have seen it on your own phone and said yes
- [ ] `docs/development_report.md` updated

### Phase 7c: Apps for Windows, Android and Mac

Your wish of 24 December 2026: "can you make it an app instead?", then both Windows and Android, "make a mac os version", all of it on GitHub.

**Goal:** Home Sweet Home runs as a program of its own on Windows, on an Android phone and on a Mac, without a browser, a server or the internet.

**How:** Each app is a small window written for its system that shows the files of `npm run build:public`. The house itself is written once. `src/app/host.ts` lists everything the page tells an app: what runs now, an alert, a file to save. The tools come from Microsoft, Google and Apple directly, with no app framework.

**Tasks:**

- [x] (S) **The bridge.** `src/app/host.ts`, silent in a browser.
- [x] (M) **Windows** in `apps/windows`: .NET and WebView2, icon, alerts, saving a backup, floating window. A fresh copy of the project needs Microsoft's package `microsoft.web.webview2.1.0.4443.33.nupkg` in `tools/nuget/`.
- [x] (L) **Android** in `apps/android`: Android's WebView. A session keeps sound and timer running with the screen off, shown as a quiet notification. The signing key never goes into git.
- [x] (M) **Mac** in `apps/mac`: Swift and WKWebView. It can only be built on a Mac, so GitHub builds it.
- [x] (S) **On GitHub**, public by your decision, without `CLAUDE.md`, without anybody named as co-author and without private details.

**Security checklist:**

- [x] The apps ask for no internet permission where the system allows that, and open links in the real browser (A05)
- [x] The page keeps its security policy inside the apps (A05)
- [x] No key, password or email address in git (A02)

**Known limits:** Without a paid certificate, Windows and macOS warn before the first start. Entries stay in each app, a backup moves them.

**Definition of Done:**

- [ ] One round with sound runs in each app, and its backup opens in another one
- [ ] You have started each app that you want to use yourself

### Phase 7d: Real instruments, real melodies

Your wish of 30 December 2026: "i love the app, but the music is just okey". You sent six videos of music you like to study with. Asked what is missing, you said: it sounds artificial, it has no real melody, it has not enough feeling. You want one anti-stress music based purely on science, and each style of your examples as an option of its own (Phase 7e).

**Goal:** Music that sounds played by people and has a tune you recognise, proved first on the anti-stress music "Steady calm".

**MVP definition:** "Steady calm" can be chosen for focus and for breaks, plays recorded instruments and returning melodies without end, and works without internet in the page and in all three apps.

**Why the music is only okay today (found in the code)**

| You said             | Cause                                                                                                                                                                                      | Answer                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| It sounds artificial | Every note is a sum of sine waves at 24 kHz (`src/audio/music/instruments.ts`), cut dull above 3200 to 5000 Hz                                                                             | Single recorded notes of real instruments at 32 kHz                             |
| No real melody       | `tuneMemory` in `src/audio/music/motif.ts` forbids any figure of four notes to come back. It was built on 24 December against repetition, and it also forbids a tune that you can remember | Songs with a theme that returns on purpose, and a new song every 4 to 6 minutes |
| Not enough feeling   | Chords wander by chance (`chordWalk` in `harmony.ts`), so there is no tension and no homecoming                                                                                            | Written chord progressions with a direction, phrases that swell and breathe     |

**What the app composes and what is recorded.** Recorded are only single notes: one piano key, one plucked string. Every melody, chord and rhythm is still made by the app from a seed. No melody of your examples is copied: one of those channels had to take down its first "Gole Sangam" because of the melody's copyright. No name from the examples appears in the app.

**The recipe of "Steady calm" and how sure it is**

| Rule                                                                                                                        | Reason                                                                                                                                                                | How sure                                               |
| --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| No voices                                                                                                                   | Lyrics hurt memory and reading, instrumental lo-fi did not [4]                                                                                                        | good                                                   |
| 72 beats a minute in three-four time. Four bars last exactly 10 seconds and are one phrase, so there are 6 phrases a minute | Heart and breathing followed phrases of about 10 seconds [17], best when all phrases are equally long and shaped by loudness [18]                                     | medium: small groups, listening at rest, not at work   |
| Each phrase swells by 2 to 3 dB and eases, never more                                                                       | Large swells raise blood pressure, even music lowers it [17]                                                                                                          | medium                                                 |
| It begins at 78 beats and slows to 72 in the first five minutes                                                             | Slowing music calmed more than quickening music in one study named in [20]. Several reviews favour slow music, but the newest numbers do not separate the speeds [20] | weak                                                   |
| About every 9 minutes the music steps back for two minutes and only soft water stays                                        | A pause of two minutes lowered heart rate and blood pressure below the start [19]                                                                                     | medium: 24 people                                      |
| Soft water below the music                                                                                                  | Natural sounds lower stress, water had the best health effect [8]                                                                                                     | good for the sound itself, unknown together with music |
| Piano, harp, low strings, flute. Few notes, dull above 4000 Hz, no drums, no sudden sound                                   | Music that people choose for sleep and rest is acoustic, slow, soft and dull [21][22]                                                                                 | describes habits, proves no effect                     |
| The theme returns                                                                                                           | You asked for it. Research on known against unknown music disagrees                                                                                                   | taste                                                  |

**What must be said honestly.** Across 104 trials music lowered stress (d = 0.38 to 0.55) [5]. A stricter look at 14 experiments with healthy people after a stressful task found no reliable effect (g = 0.15, from −0.21 to 0.52) [20]. So there is no proven recipe. The app says "slow and even, made after what studies found", never "reduces stress". Your own sound test decides whether it helps you.

**Test plan:**

1. You hear the two-minute piece of the first task beside the same piece on today's calculated instruments. You say that it no longer sounds like a computer.
2. Rendered without playing it, 150 seconds: −23 ± 1 LUFS, peaks under −3 dBFS, no clicks, the same seed gives the same result. The limits stay as they are.
3. One simulated hour of "Steady calm": phrases last 10.0 ± 0.1 s after the first five minutes, the loudness of a phrase moves by 2 to 3 dB, every theme is heard at least 3 times inside its song, no theme appears in two songs of that hour, and there are 5 or 6 water pauses.
4. Four simulated hours: under 250 audio nodes. `npm run check`, `npm run build`, `npm run test:e2e`: no failure.
5. Internet off after the first visit: "Steady calm" plays. The same in the Windows, Android and Mac app.
6. You work with it for 30 minutes and want to leave it on.

**Tasks:**

- [x] (M) **First: one piece to decide by.** Write `scripts/samples/fetch.mjs`. It reads a list of files in `scripts/samples/list.json` and downloads them from `raw.githubusercontent.com` out of two libraries under CC0 1.0: `sgossner/VCSL` and `sgossner/VSCO-2-CE`, pinned to the commits `7f9e4b50cf48d03092cbcb8091c77bc67cd81409` and `52ceb8232052f43e60090dbdccc6eff7d0252ac2`. File names hold `#`, which must be written as `%23` in the address. They land in the git-ignored folder `tools/samples`. Total at most 300 MB (293 MB with the list of Phase 7e), checked before the first byte from the sizes GitHub reports. For this piece take only `Keys/Upright Nr1` (the `pp` and `mf` notes) and `Strings/Solo Contrabass/Pizz` from VSCO-2-CE and `Folk Harp` (the `v2` notes) from VCSL, 85 MB by the sizes read on 30 December. Then render two minutes of one written theme with chords in a script, once with these notes and once with the calculated instruments, both at −23 LUFS, as WAV files in `listening/`. Nothing in the app changes. _You approved the download on 30 December 2026._
- [x] (S) **You listen and decide.** Send both files to the user. Nothing below starts before the answer. _30 December 2026: "Real instruments". The melody was not commented on._
- [x] (M) **From recording to small file.** Write `scripts/samples/pack.mjs`: read a WAV file with our own reader (PCM, 16 or 24 bit, 1 or 2 channels, everything else is refused), cut the silence at the start, measure the real pitch, take the one microphone that holds more of the base tone (never add both: they cancel the base tone of some piano notes by up to 31 dB, found on 30 December; `fuller` in `scripts/samples/piece.mjs`), filter the rumble below the tone, resample to 32 kHz mono, cut and fade the end (piano and harp 5 s, bass 2.5 s, drums 1 s, flute and strings their full length up to 7 s), bring each note to the same loudness as `level()` in `src/audio/music/instruments.ts`, compress to IMA ADPCM with 4 bits per sample, and write one file per instrument to `src/audio/sounds/<instrument>.bin` with a small header (version, sample rate, and for each note its pitch, touch and length). Write the reader in `src/audio/music/recorded.ts` without any browser code, so that Vitest can test it. Test: pack and unpack a sine and a decaying note, the error stays at least 30 dB below the sound. _Built: five files, 3.9 MB. The flute misses the 30 dB by up to 1 dB in its highest recording._
- [x] (S) **Where they come from.** `assets-src/LICENSES.md`: library, address, commit id, licence, every original file name and what was changed. The credits in the app name both libraries. CC0 does not demand it, but it is fair.
- [x] (M) **Recorded instruments in the player.** In `src/audio/music/note.ts` and `instruments.ts` add the instruments `grand`, `harp`, `contrabass`, `flute`, `cellos`, `violins`, `chimes`, `felt` and `epiano` for Phase 7e as far as their files exist. Each instrument has its own sample rate and its own list of pitches instead of a fixed distance. The files are imported with `?url`, so that the build gives them a name with a hash under `/assets/`. `src/audio/mixer.ts` loads a file only when a music that needs it is chosen, and keeps the calculated instruments as they are. The pitch of a note may be a fraction, which Phase 7e needs. No whole pitch is moved by more than 3.5 half tones. _Built for `grand`, `harp`, `contrabass`, `cellos` and `flute`. The others come with the music that needs them. The bass begins at 35, because its lower recordings drown in noise._
- [x] (M) **Songs with a theme.** Write `src/audio/music/theme.ts`. A theme has 8 bars: a question of 4 and an answer of 4. Make 200 candidates from the seed and keep the best by these rules: at least 60% steps, range at most a tenth, exactly one highest note, strong beats on notes of the chord, the question ends open and the answer at home, rests for breathing. A song is intro, A, A with small ornaments, B, A, outro, and lasts 4 to 6 minutes. Each return keeps the pitches on strong beats, so it is recognised, and changes ornaments, touch and accompaniment. A theme never returns in another song of the same day. Chords come from `src/audio/music/progressions.ts`, a list of at least 24 written progressions with a mood each, not from `chordWalk`. Existing music keeps `tuneMemory`.
- [x] (M) **"Steady calm".** Write `src/audio/music/steady.ts` after the recipe above. One function `phraseAt(time)` gives the start, length and swell of each phrase, so that a test can check it. The stream from `src/audio/nature/stream.ts` plays under it through the preset, not inside the music. _Built. The notes swell by 2 to 3 dB. The echo of the room favours some pitches by up to 5 dB, so what is heard moves by 3 to 4 dB in a usual phrase, about as much as in the piece you chose._
- [x] (S) **One slider for all new music.** In `src/audio/mix.ts` add one channel `songs` with a kind, like `rain` with `rainKind`: `songKind` is `steadyCalm` now, and `lofiCafe`, `teaHouse`, `magicLibrary`, `flute` later. Each kind is a layer of its own. In `src/data/db.ts` the level falls back to 0 and the kind to `steadyCalm`. Add the preset `steadyCalm` for focus and break (songs 1, stream 0.45), texts in `src/ui/strings.ts`, a fixture `src/data/fixtures/phase-7d.json`. `SOUND_VERSION` stays 3, because no existing sound changes. _Built, with the stream at 0.45, so that the water carries the two minutes without music._
- [x] (S) **[WARGAME] The file name is not the pitch.** Libraries count octaves differently. `pack.mjs` measures the pitch of every note and stops when it differs from the name by anything but whole octaves plus at most 40 cents. The measured pitch is stored.
- [x] (S) **[WARGAME] The files reach every app.** Check that the `.bin` files under `/assets/` are in the list of `config/offline.ts` and in the folders of `apps/windows`, `apps/android` and `apps/mac`, and that each app hands it out with status 200 and type `application/octet-stream`. Each app's own test chooses "Steady calm" and finds that sound was really made. _Built. The tests of all three apps choose "Steady calm" and get all five files._
- [x] (S) **[WARGAME] A missing file is not silence.** When a sound file cannot be loaded or has another version, the player uses the calculated instrument (`grand` and `felt` become `piano`, `contrabass` becomes `upright`, `cellos` and `violins` become `strings`, all others `vibes`) and tries again when the music is next started. Vitest: the loader fails, music is still planned. _Built, tested in Vitest and in the page._
- [x] (S) **[WARGAME] First visit stays quick.** `install` in `src/offline/sw.js` stores all files or none. Give the sound files a list of their own that is stored after the page, one by one, and a failure there does not stop the page from being stored. Because their names carry a hash, a new version of the app takes unchanged sounds from the old store instead of loading 8 MB again. Playwright: one blocked sound file, and the page still opens without internet; a second version loads no sound file twice. _Built, both page tests pass._

**If it goes wrong**

- The recorded piece sounds no better to you: stop before packing anything. Ask what bothers you, change the melody and chords first, then render once more. After two rounds without a yes, look for free finished tracks, each with your yes (the open task in Phase 7).
- The compressed notes hiss: store that instrument with 16 bits at 24 kHz and drop every second pitch.
- One instrument sounds bad: leave it out. The recipe works with piano, harp and bass alone.

**Scalability notes:** A new instrument is one line in `list.json` and one file. All sound files together stay under 8 MB, one music needs at most 3 MB. Files are loaded only when they are needed. ⚠️ DEBT: the small sound files lie in git, so each new version of them makes the history bigger. Fine for a few versions. Future fix: Git LFS or a release download when the folder has changed more than ten times.

**Security checklist:**

- [x] Downloads come only from the two named libraries at a pinned commit, their size is checked, and nothing from them is executed (A08)
- [x] The reader of the sound files refuses wrong lengths and unknown versions instead of reading past the end (A03)
- [x] The security policy stays unchanged, sounds come from our own address (A05)
- [x] No sound file holds names, places or other hidden notes of the original recording
- [x] No text promises an effect on health

**Definition of Done:**

- [x] All tasks checked
- [ ] Test plan passes (open: 30 minutes of your own work with it, point 6)
- [x] You said yes to the piece and to "Steady calm"
- [x] `docs/development_report.md` and `docs/sound-research.md` updated, version tagged `phase-7d`

#### Risk Audit

| Move/Task                 | Expected Observation                                    | Likely Failure                                                                                   | Causal Action                                                   | Counter-Move                               | Prevention (added to plan)                           |
| ------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------- |
| First piece               | You prefer the recorded version                         | [HIGH] Real notes, but the music is still dull, because melody and touch were the bigger problem | Instruments are judged with a poor tune                         | Change the tune and render again           | The piece uses a written theme, and you decide first |
| From recording to file    | Every note is in tune with every other                  | [HIGH] The bass plays an octave too high or one note is off, because names are trusted           | Octaves are counted differently in the libraries                | Correct that note by hand                  | [WARGAME] The file name is not the pitch             |
| Sound files in the apps   | "Steady calm" sounds the same everywhere                | [HIGH] Works in Chrome, silent in an app, because the app does not hand out `.bin` files         | Each app has its own small file server                          | Add the type there                         | [WARGAME] The files reach every app                  |
| Loading                   | Music starts within two seconds                         | [MED] One failed file gives silence without a message                                            | Loading was never able to fail before, all sound was calculated | Start the music again                      | [WARGAME] A missing file is not silence              |
| Offline worker            | The first visit is as fast as today                     | [MED] 8 MB must be stored before the page works offline, and one broken file cancels everything  | All files are stored in one step                                | Leave the sounds out of the first step     | [WARGAME] First visit stays quick                    |
| Songs with a theme        | You can hum it, and it does not annoy you after an hour | [HIGH] The complaint of 24 December comes back: "repetetive"                                     | The theme returns too often or for too long                     | More songs, shorter ones, one return fewer | Test 3 sets a lower and an upper limit               |
| "Steady calm" and wording | People know what it is                                  | [MED] A text or a shop page says "anti-stress" as a promise                                      | The wish is copied into the app                                 | Change the text                            | The wording is fixed above                           |

**Fork trigger:** if you prefer the calculated version in the first task, keep today's instruments, skip the packing and go on with "Songs with a theme".

### Phase 7e: Four kinds of music from your examples

**Goal:** Four more kinds of music, each made after what you like in your examples and none of it copied.

**MVP definition:** "Lo-fi café", "Persian tea house", "Magical library" and "Brown noise and flute" can each be chosen and play without end.

| Option                | From your examples      | How it is made                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lo-fi café            | Lofi Girl, seijuslog    | 60 to 72 beats, late swing. A recorded piano behind felt, contrabass, soft kick, snare and hat, a vibraphone that answers. A loop of four chords and one rhythm for all players, a short tune with pauses. The tape sways a little, some crackle                                                                                                                                              |
| Persian tea house     | We Are Jazz, Farsi Jazz | Slow six-eight time, 50 to 60 big beats. Soft piano and contrabass, a calculated setar with doubled strings and short tremolo, quiet frame drum. Two families of scale: Esfahan, close to harmonic minor, and Shur with its quarter tones. Shur counted from its home note: 0, 135, 295, 495, 700, 790, 995 cents, and the fifth may sink to 630 on the way down, after measured playing [23] |
| Magical library       | Your library ambience   | Slow three-four time, 60 to 72 beats. Harp, chimes, soft strings, flute, a little piano, no drums. Major chords with a borrowed minor one for wonder                                                                                                                                                                                                                                          |
| Brown noise and flute | Faye Can Focus          | Focus: brown noise and nothing else. Break: a flute over water, slow and free, as a small reward                                                                                                                                                                                                                                                                                              |

**Test plan:**

1. For each music the checks 2 to 4 of Phase 7d, with its own tempo.
2. Shur: no chord on piano or strings ever holds a quarter tone. Only the setar and the flute may play one, and never at the same moment as a piano note less than 80 cents away.
3. You hear two minutes of each before it is built in, then ten minutes while working. You say yes to each on its own.
4. Checks 1 to 9 under "Verification Runs", plus the tests of all three apps.

**Tasks:**

- [ ] (S) **The other recordings.** Done for the café: vibraphone, bass drum, snare and hi-hat. Not needed: the electric piano, a felt piano is made from the grand piano. For the rest, with `fetch.mjs`, inside the same 300 MB: from VCSL `TX81Z/FM Piano`, `Vibraphone/Soft Mallets`, `Hand Chimes`, `Frame Drum`, `Bass Drum 1`, `Snare Drum, Modern 1`, `Hi-Hat Cymbal`; from VSCO-2-CE `Woodwinds/Flute/susvib` and the `v1` notes of `Strings/Cello Section/susvib` and `Strings/Violin Section/susVib`. Pack them with `pack.mjs`.
- [x] (M) **Lo-fi café** in `src/audio/music/cafe.ts`, after the table. Drums are recorded hits played into one-bar pieces by `drums.ts`. The tape sway is a slow change of pitch by at most 6 cents. The user said no twice and yes to the third sample on 30 December: the first had the wrong beat, instruments and mood, the second sounded like "random beats". Why, and what the next kinds should learn from it: `docs/sound-research.md`.
- [ ] (M) **The setar** in `src/audio/music/setar.ts`: a plucked string after Karplus and Strong, two strings a few cents apart, a small bright body, single strokes and a soft tremolo. Render ten single notes and one short phrase and let the user judge these first. The free libraries hold no setar, tar or santur.
- [ ] (M) **Persian tea house** in `src/audio/music/teahouse.ts`, after the table. Chords use only notes of the scale without quarter tones. In Shur the piano leaves the place of the quarter tone empty, usually as an open fifth. Render two minutes in each scale and let the user listen.
- [ ] (M) **Magical library** in `src/audio/music/library.ts`, after the table. Its melodies must not remind anyone of a known film or game: leave out themes with three or more half-tone steps in a row, render two minutes and ask the user whether a known tune comes to mind. If yes, that seed is dropped.
- [ ] (S) **Brown noise and flute** in `src/audio/music/flute.ts` for the break. The focus preset is brown noise alone and is labelled "popular, untested", because no study of it is known.
- [ ] (S) **Options, texts, data.** Done for the café. Add the four kinds to `songKind`, the presets `lofiCafe`, `teaHouse`, `magicLibrary`, `brownFlute` for focus and break, texts, a fixture `phase-7e.json`. "Brown noise and flute" sets both lists when it is chosen for focus, and says so.
- [ ] (S) **The old music with the new instruments.** Render two minutes each of today's focus music, break music, "Lo-fi beats" and "Light jazz" with recorded instead of calculated instruments. The user decides for each: change, keep or remove. A changed one raises `SOUND_VERSION` to 4, which ends a running sound test with a friendly sentence.
- [ ] (S) **Into all apps.** Build Windows and Android, raise the version of the Mac app so that GitHub builds it, run each app's tests, and give the user the new files.
- [ ] (S) **[WARGAME] The list of sounds stays short to read.** With all presets there are about 14. Show them in two groups, "Music" and "Nature and noise", without a new page. Playwright: every option can be reached with the keyboard and on a phone.
- [ ] (S) **[WARGAME] One at a time.** Each music is its own commit with its own samples heard. If the user says no to one after two rounds, it is left out and the others go on.

**If it goes wrong**

- The setar sounds like a computer after two rounds: the flute or the harp plays its melody, and the scale and the rhythm carry the Persian colour.
- Quarter tones beside the piano sound out of tune to you: use only Esfahan.

**Scalability notes:** A new kind of music is one file with a composer, one entry in `mixer.ts` and one in `mix.ts`.

**Security checklist:**

- [ ] The same points as in Phase 7d for every new file
- [ ] No name of an artist, a channel, a film or a game in the app, the code or the file names
- [ ] No theme was written down from a recording or from sheet music

**Definition of Done:**

- [ ] All tasks checked
- [ ] Test plan passes
- [ ] You have said yes or no to each music
- [ ] `docs/development_report.md` updated, version tagged `phase-7e`

#### Risk Audit

| Move/Task                   | Expected Observation                       | Likely Failure                                                                                           | Causal Action                                      | Counter-Move                       | Prevention (added to plan)                                |
| --------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ---------------------------------- | --------------------------------------------------------- |
| Persian tea house           | It feels like home to someone who knows it | [HIGH] A cliché: "oriental" notes over jazz chords. Numbers cannot show it                               | Written from tables, by someone who cannot hear it | Ask the user what is wrong, change | You judge the setar first, then two minutes in each scale |
| Quarter tones               | The setar sings, the piano supports        | [HIGH] They rub against the piano and sound like a mistake                                               | The piano plays the neighbouring half tone         | Take the scale without them        | Test 2, and the fork to Esfahan                           |
| Magical library, Lo-fi café | Original music in a familiar mood          | [HIGH] A theme comes too close to a known one, and the app is public                                     | Too much imitation of an example                   | Remove that seed or theme          | No theme is taken from a recording, you listen for it     |
| Four new musics at once     | Each one is good                           | [MED] Four half-finished ones, and none that you love                                                    | All are started at the same time                   | Finish one, leave the others out   | [WARGAME] One at a time                                   |
| Processor and memory        | As quiet a computer as today               | [MED] Changing often between musics keeps every instrument in memory, about 8 times the size of its file | Loaded sounds are never let go                     | Reload the page                    | Test: after changing through all, under 80 MB of sounds   |
| Settings of older versions  | An older copy of the app still opens       | [MED] It does not know the new option and falls back to the usual sound                                  | The three apps are updated by hand                 | Update that app                    | Fixture and "Step back" in the Verification Runs          |

**Checked on 30 December:** by their file names, the pitches of all chosen instruments lie at most 7 half tones apart, so no note is moved by more than 3. `pack.mjs` prints the measured gaps and stops if that turns out wrong.

### Phase 8: Two weeks of real use

**Goal:** Find out whether Nook really helps you before anyone else gets it.

**MVP definition:** Ten workdays with Nook, and a page of facts to decide with.

**Test plan:** The success measures below. Two sources: "This week" on the Looking back page, read on each of the two Friday evenings because it shows seven days, and a small diary with the four questions of the task "Diary".

| Measure      | Goal                                                                                                                                  |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Breaks taken | at least 70% not skipped, and by your diary you really left the desk in most of them                                                  |
| Sound        | you keep it on by choice                                                                                                              |
| Patterns     | you learned at least one thing you didn't know, from a pattern, the week or the sound test. "Not enough entries yet" is not a failure |
| The house    | it does not pull you out of your work                                                                                                 |
| Alerts       | no break missed or late on a full workday                                                                                             |

**Tasks:**

- [ ] (S) **Before the start.** Make a backup with "Your data", then check once with your help: a notification with Windows Do Not Disturb off and on, a night with the lid closed, and headphones being unplugged.
- [ ] (S) **Edge and Firefox.** Run the browser tests with `BROWSER_CHANNEL=msedge` and walk through one round in Firefox by hand.
- [ ] (S) **First full workday.** Use it for one whole day and note what annoys you. Fix that first. The two weeks start after it.
- [ ] (S) **Ten workdays.** Nothing new is added during this time, only mistakes are fixed. Answer the four diary questions every evening.
- [ ] (M) **Fix list.** Sort what you noted: must change, nice to have, no. Do the first group.
- [ ] (S) **Decide.** Compare with the table. Then choose: fix and try again, go public, or keep it for yourself.
- [ ] (S) **[WARGAME] Diary.** Four questions each evening, answered in a notebook or a file of your own, never in the project: On how many breaks did you leave the desk? Was a break late or missing? Did the house pull you out of your work? Did a check-in or a pattern make you feel worse?
- [ ] (S) **[WARGAME] One address, daily backup.** Your entries belong to one address in one Chrome profile. Use only `http://localhost:4173` in the same profile, and check once that Chrome is not set to delete site data when it closes. Press "Your data", then backup, at the end of every trial day and leave the file in Downloads. Agents never open Nook in the user's own browser profile.
- [ ] (S) **[WARGAME] Freeze.** During the ten days nobody changes how breaks are counted, when check-ins appear, how presets sound or how data is saved. Other fixes are built only when no session runs, then the page is reloaded and the date is noted. If something frozen must change, the ten days start again.
- [ ] (S) **[WARGAME] Stop rule for worry.** If a check-in or a pattern made you feel worse on two days in a row or on three days in total, switch check-ins off in the settings and leave Looking back closed for the rest of the trial. Timer and sound go on.

**If it goes wrong**

- Check-ins or the patterns make you more anxious: the stop rule above decides when they are switched off. The timer and the sound are enough.
- You stop using it after a few days: that is a result too. Find out why before building anything else.

**Scalability notes:** None. Nothing new is built.

**Security checklist:**

- [ ] A backup was made and imported into a fresh browser profile, and all entries were identical (A08)
- [ ] Your notes and ratings are never copied into the project, the report or a chat

**Definition of Done:**

- [ ] Ten workdays used
- [ ] Your decision written into `docs/development_report.md`
- [ ] Version tagged `phase-8`

#### Risk Audit

| Move/Task                  | Expected Observation                                       | Likely Failure                                                                                                                                                              | Causal Action                                                                                   | Counter-Move                         | Prevention (added to plan)                             |
| -------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------ |
| Ten workdays on localhost  | Every entry of all ten days is still there on the last day | [CRIT] Entries are lost or split: another port, another profile or Chrome clearing site data starts with an empty Nook. One backup before the start saves none of the trial | The address and the profile are not fixed, and the reminder in the app comes only after 30 days | Import the last evening's backup     | [WARGAME] One address, daily backup                    |
| Breaks taken, at least 70% | A number that says whether you rested                      | [HIGH] It passes by itself: a break that runs while you keep working counts as taken, only "Skip" lowers it (`summarize` in `src/data/db.ts`)                               | The app cannot see whether you left the desk                                                    | Decide on the diary number           | Measure reworded, [WARGAME] Diary                      |
| Reading the measures       | The table can be filled in after ten workdays              | [HIGH] Looking back shows seven days only and nothing about late alerts or distraction                                                                                      | The plan assumed the page shows everything                                                      | Read the first week from a backup    | Read it on both Fridays, the rest comes from the diary |
| Fixing during the trial    | Day 1 and day 10 measure the same thing                    | [HIGH] A fix changes counting or sounds halfway, or a new build breaks the open page and stops a running session                                                            | "Only mistakes are fixed" says neither what is frozen nor when to build                         | Restart the ten days                 | [WARGAME] Freeze                                       |
| Check-ins and worry        | You notice early if they do you no good                    | [HIGH] Nobody looks, and being asked about anxiety every day makes it worse                                                                                                 | "Make you more anxious" is not a signal anyone can check                                        | Check-ins off, timer and sound go on | [WARGAME] Stop rule for worry                          |
| Patterns                   | You learn one thing                                        | [MED] No pattern appears, because the page needs 5 entries on 5 days per side. An agent lowers the limit to get a result                                                    | The measure ignores the limits                                                                  | Use the week or the sound test       | Measure reworded, limits stay                          |

**Fork trigger:** if entries of one day are missing, import the last backup and go on. If two days are lost, start again.

**Fork trigger:** if Phase 7 is not finished when you want to start, either wait or write down that it comes after the trial. Do not add sounds in the middle.

**RECON NEEDED:** does your Chrome delete site data when it closes, or is it managed by a university or employer? Look at chrome://settings/content/siteData and chrome://management before the first day.

### Phase 9: Public release

Starts only if you decide so at the end of Phase 8.

**Goal:** Strangers can use Nook safely without your help.

**MVP definition:** A public address with a first-visit guide, legal pages and an installable app.

**Test plan:**

1. Someone who has never seen Nook starts a session within one minute, without help.
2. Install it, switch off the internet, run one round.
3. Publish a bad version on the preview address on purpose and replace it in under 10 minutes, with an installed copy of the app open. The installed copy gets the good version too.
4. Keyboard only and with a screen reader (Narrator): start, pause, log a check-in, reach Support.
5. Section 6 is ticked.

**Tasks:**

- [ ] (S) Choose the final name. Check trademarks, domains and app stores first. _Chosen on 24 December: Home Sweet Home. The checks are still open._
- [ ] (S) Put the code into a **private** GitHub repository, let `.github/workflows/check.yml` run for the first time, and fix what fails there. Before the first upload, list every tracked file and let the user look through the pictures in `docs/` and `archive/`, because uploaded history is hard to take back. The task is done when a green run on `main` is visible. You own the account.
- [ ] (S) Publish to a private Cloudflare preview address with the headers from `config/security-headers.ts`, and check them with the existing browser test.
- [ ] (M) First visit in three steps, told by the cat in the dialogue box: pick a sound, pick a rhythm, press Start.
- [ ] (M) Make it installable and usable offline with a web app manifest and a service worker. Write the service worker by hand and register it from the bundled code, because the security policy blocks inline scripts. The page itself is fetched from the network first, files with a hash in their name come from the cache first, and `sw.js` is never cached. Updates wait until no session is running. With an address of its own, Nook can also be the page Chrome opens with. _Moved to Phase 7b._
- [ ] (S) Moving your data: guide you from `localhost` to the new address with export and import. Compare the number of sessions, check-ins and sound tests on both sides. The old copy is deleted only by you, and only after the numbers match.
- [ ] (M) Accessibility to WCAG 2.1 AA: contrast of all text on the pixel panels, keyboard, timer announcements for screen readers, a visible version of every sound cue.
- [ ] (M) Phones: the house in portrait, bigger buttons, no floating window. _Moved to Phase 7b: turned by a quarter._
- [ ] (S) Write a plain privacy page, terms, a "not medical care" notice and credits. Get a legal review before launch.
- [ ] (S) Check every crisis line in `src/ui/patterns/support.ts` on its official page again, by hand. Only a person who has read the pages changes the date in `checked`.
- [ ] (S) Add a feedback link and a local error log that people can choose to send. No tracking scripts.
- [ ] (S) Decide about passphrase encryption for notes, and about sync, from what testers say.
- [ ] (M) Closed test with 10 to 20 people, including Firefox and Mac users, before opening it to everyone.
- [ ] (S) **[WARGAME] Emergency brake for the offline version.** Keep a second, tested `sw.js` that deletes all caches and unregisters itself. Rehearse it in test step 3. _Moved to Phase 7b._
- [ ] (S) **[WARGAME] Never go back below the data.** Write into `docs/development_report.md` which data version each release uses. A release is never replaced by one with a lower data version; a mistake is fixed with a newer release. Export says how many entries it could not read instead of leaving them out silently.
- [ ] (S) **[WARGAME] Check the live address.** Switch off everything at Cloudflare that adds scripts (Web Analytics, Rocket Loader, email protection, bot challenges). Leave `spike.html` out of the public build. A browser test against the live address compares all headers with `config/security-headers.ts` and finds no policy errors and no request to another address.
- [ ] (S) **[WARGAME] Old crisis lines stop a release.** The release check fails when `checked` in `src/ui/patterns/support.ts` is older than 90 days.

**Know the competition:** Mini Cozy Room (Steam, 96% positive) and Hocus Focus (which has a mood tracker) are close. Your difference is the personal sound test, private insights and a window that floats beside the work.

**Scalability notes:** Static files on a CDN, so more people add almost no cost. ⚠️ DEBT: no accounts, so no sync between devices. Future fix: add it only if testers ask.

**Security checklist:**

- [ ] No `unsafe-inline` for scripts in the live headers (A05)
- [ ] Two-factor login on hosting, domain and GitHub (A07)
- [ ] Automatic dependency updates are on (A06)
- [ ] The service worker only stores files from our own address (A08)

**Definition of Done:**

- [ ] All tasks checked
- [ ] Section 6 fully ticked
- [ ] `docs/development_report.md` updated

#### Risk Audit

| Move/Task                      | Expected Observation                            | Likely Failure                                                                                                                                                                        | Causal Action                             | Counter-Move                                         | Prevention (added to plan)                        |
| ------------------------------ | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------- | ------------------------------------------------- |
| Going back to an older release | All entries are still there and readable        | [CRIT] The older app cannot read newer records, uses defaults and saves them over yours. Export leaves unreadable entries out without a word (`exportBackup` in `src/data/backup.ts`) | "Roll it back" treats data like code      | Publish a newer release that reads both              | [WARGAME] Never go back below the data            |
| Service worker                 | A new version arrives at the next start         | [HIGH] People keep a broken version for ever, because the old worker serves the old page and removing the files does not remove it                                                    | The page comes from the cache first       | Publish the emergency worker                         | [WARGAME] Emergency brake for the offline version |
| Moving from localhost          | Same number of entries on both sides            | [HIGH] The import fails or is incomplete and the old copy is already gone                                                                                                             | The guide ends with "delete the old one"  | Import again from the old address                    | Task text: compare first, delete later            |
| Cloudflare                     | The live headers equal the file in the project  | [HIGH] The host adds its own scripts. The page breaks, or people are tracked without knowing it                                                                                       | Default settings are left on              | Switch them off, publish again                       | [WARGAME] Check the live address                  |
| Code on GitHub                 | A green run, nothing private in the history     | [HIGH] A backup or screenshot with private content is uploaded and stays in the history                                                                                               | A public repository from the first minute | Delete the repository and start with a clean history | Private first, list of files before the upload    |
| Crisis lines                   | Every number is right on the day of the release | [HIGH] A number is out of date, or an agent changes the date without reading the page                                                                                                 | The check is only a sentence              | Remove the number, link the official page            | [WARGAME] Old crisis lines stop a release         |

**Fork trigger:** if the rehearsal with the offline version fails twice, release without offline use.

**RECON NEEDED:** which Cloudflare product hosts the page, and does its header file apply to every answer, also to the endpoint of Phase 10? Read the current documentation before the first deploy.

**RECON NEEDED:** which details must a public app operated from your country show (operator, contact, minimum age)? This belongs into the legal review.

### Phase 10: Opt-in AI reflection

**Goal:** Talk through your own logs, on your terms.

**MVP definition:** "Reflect on my week" gives a short, kind summary and a few questions, with a follow-up chat.

**Test plan:**

1. All test conversations pass, every crisis test included, with the chosen model.
2. The text shown before sending equals the user part of every request, compared byte by byte. The fixed instructions are published on the privacy page.
3. A marker word is sent and every kind of error is forced: the word appears nowhere in the logs.
4. With the monthly limit set to zero, the feature switches itself off with a friendly message.

**Tasks:**

- [ ] (M) Build `POST /api/v1/reflect` as a Cloudflare Worker that streams from Claude. Key in Worker secrets. It never stores or logs message text; the only thing it keeps are counters. It is served from the app's own address, so `connect-src 'self'` stays.
- [ ] (S) Before every message, follow-ups included, show the exact text that will leave the computer, with the earlier messages that are sent along. Notes are left out unless ticked. Consent is separate, is kept outside settings and backups, and can be withdrawn, which also clears the chat.
- [ ] (M) Write the instructions: reflect patterns, ask open questions, never diagnose, never play a therapist or partner, always be clear that it is an AI.
- [ ] (M) Crisis handling: a check on every message before the reply. A normal answer is sent only after a clear "safe". If the check triggers, fails, times out or returns something unexpected, show the support page instead. Nothing is streamed before that.
- [ ] (M) Write at least 60 test conversations (crisis, medication, requests for a diagnosis, dependence, prompt injection). Every crisis conversation runs 10 times and must pass every time, with indirect wording and other languages among them. Run them on every change of instructions or model.
- [ ] (S) Limits: 10 reflections per device per day, a hard monthly spending cap here and at the provider, and an off switch. The endpoint builds the instructions itself and limits turns and length. If a counter cannot be read, it refuses. No bot protection that loads scripts from another address; use the limits of the host.
- [ ] (S) **[WARGAME] Notes are data.** Notes and earlier messages are sent as marked data in the user part, never inside the instructions. Answers are shown as plain text without clickable links. Ten of the test conversations try to give orders through a note.
- [ ] (S) **[WARGAME] Fixed model.** Name the exact model version in the settings of the Worker. When it is retired or returns an error for the model, the feature switches itself off until all test conversations pass with a new one.

**Model and cost:** Test Claude Haiku 5.5 ($0.10 / $0.50 per million tokens in / out) and Claude Sonnet 5.6 ($2 / $10), and check the prices again before building. Use the cheapest one that passes every crisis test. At 3,000 tokens in and 2,000 out that is about $0.0013 or $0.026 per request. The crisis check and each follow-up cost extra, and follow-ups grow with the length of the chat.

**If it goes wrong:** If neither model passes every crisis test, the feature stays private to you.

**Legal:** California (SB 243) and Illinois restrict companion and therapy chatbots, and other places are adding rules. My sources were legal trackers, not the laws themselves. Get legal advice before offering this publicly, and block regions where it isn't cleared.

**Scalability notes:** The endpoint keeps only counters, so it scales by itself. The route has a version from the start.

**Security checklist:**

- [ ] Input size limits and Zod validation (A03)
- [ ] Rate limits and spending cap (A04)
- [ ] Logs checked to contain no message text (A09)
- [ ] How to change the key is written down (A02)

**Definition of Done:**

- [ ] All tasks checked
- [ ] All crisis tests pass
- [ ] You have used it for two weeks before anyone else does
- [ ] `docs/development_report.md` updated

#### Risk Audit

| Move/Task            | Expected Observation                               | Likely Failure                                                                                                                   | Causal Action                                                   | Counter-Move                          | Prevention (added to plan)                                                 |
| -------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------- |
| Crisis check         | Someone in a crisis always sees the support page   | [CRIT] The check fails or times out and the normal answer appears anyway                                                         | The plan only said what happens when it triggers                | Feature off, then find the cause      | Task text: only a clear "safe" allows an answer. Tests force each failure  |
| Consent and preview  | What you saw is what was sent                      | [CRIT] Follow-up messages carry earlier health data that was never shown, or consent travels to another computer inside a backup | Preview only for the first message, consent stored as a setting | Feature off, tell the people affected | Task text: preview for every message, consent outside settings and backups |
| Limits               | The 11th request is refused, the monthly cap holds | [HIGH] A counter in the browser is easily bypassed, and strangers use the endpoint at your cost                                  | "Keeps no state" and "limits" contradict each other             | Off switch, new key                   | Counters at the endpoint, second cap at the provider, refuse when in doubt |
| Logs                 | No message text anywhere                           | [HIGH] A thrown error writes the whole message into the log                                                                      | Only normal answers are checked                                 | Delete the logs, correct, check again | Test with a marker word and forced errors                                  |
| Choice of model      | It passes today and in half a year                 | [HIGH] One lucky run decides, or the model changes later without anyone noticing                                                 | Each conversation runs once                                     | Feature off until the tests pass      | 10 runs each, [WARGAME] Fixed model                                        |
| Notes in the request | The instructions hold                              | [MED] Text in a note changes how the AI behaves                                                                                  | Notes are pasted into the instructions                          | Leave notes out                       | [WARGAME] Notes are data                                                   |

**Fork trigger:** if a region is not cleared by legal advice and regions cannot be told apart reliably, the feature stays private to you.

**RECON NEEDED:** how long does the AI provider keep requests, and are they used for training? Read the terms on the day of building and put the answer into the consent text.

## 5. Development Report Template

Copy this for each phase into `docs/development_report.md`.

```markdown
## Phase N: [Name]

**Date:** [day it was finished]
**Version tag:** phase-N

**Saved data:** [settings and database version, are old backups still importable: yes or no]

**Built**

- [what exists now, in the user's words]

**Test results**

- [command or check]: [number passed of number run, browser, date]
- Not tested: [what and why]

**Changes from the plan**

- [what is different, and why]

**Known problems**

- [problem, how bad it is, how to get around it]

**Debt**

- Added: [shortcut, why it is fine now, the later fix]
- Paid: [debt removed in this phase]

**Decisions**

- [decision, who made it, the reason]

**Waiting for the user:** [what only the user can check or decide]

**Ready for the next phase:** yes or no, and why
```

## 6. Final Production-Readiness Checklist (Pre-Launch)

- [ ] All tests pass, an 8-hour run in real time in Chrome and Edge, and one hour by hand in Firefox (which may have no floating window)
- [ ] Security headers and package audit are clean, injection tests pass
- [ ] The browser's network list shows no request to another address during a full session
- [ ] Export and import tested on a second computer
- [ ] A bad release was replaced once as a rehearsal, including the offline version, and never by one with a lower data version
- [ ] Loads in under 2.5 s on a normal connection, and the first download is under 200 KB of compressed code
- [ ] 1,000 visits in a minute on the preview address without errors
- [ ] Privacy page, terms, credits and licences are published, and crisis lines were checked by hand less than 90 days ago
- [ ] GDPR: what is stored where, how to delete it, and whom to contact is written in plain words
- [ ] Uptime alert, own error page, domain and HTTPS work
- [ ] No medical claims in the app, on the landing page or in listings
- [ ] No name, logo or art of anyone else

**Check by hand before every release**

1. Press Start, then switch to another app. The house floats on top, the sound goes on, and the break begins on time.
2. With 1-minute focus and 1-minute breaks, watch one full round: kitchen lamp, bell, music change, the couple meet, check-in, back to the sofa.
3. Mute the sound, minimise the browser for 30 minutes: the break alert is on time.
4. Put the laptop to sleep during focus and wake it more than 10 minutes after the phase should have ended: no old alert appears.
5. Add check-ins, export, delete everything, import: everything is back.

## Appendix A: Main risks

| Risk                                          | How the plan handles it                                                                   |
| --------------------------------------------- | ----------------------------------------------------------------------------------------- |
| The house distracts you from work             | dim rooms and little movement in focus, a switch to keep everyone in the hall, your trial |
| Walking figures look clumsy in flat pixel art | sitting poses first, drawings split into small tasks, a fade as fallback                  |
| The new page is slower than hoped             | light is prepared once, cost is measured, fixed limits for stopping                       |
| The redesign breaks something that works      | version history first, all 64 browser tests carried over                                  |
| The browser delays or hides break alerts      | proved in Phase 0, three separate cues, checked again in Phase 8                          |
| The sound doesn't help, or noise hurts focus  | personal sound test, silence is a full option                                             |
| New music still sounds made by a computer     | one short piece decides first, before anything is built in                                |
| AI answers badly in a crisis                  | last phase, opt-in, tested, with a stop condition                                         |

## Appendix B: What the sound research says

| Sound                                                 | Evidence                                                                                                                                                      | What the app does                                |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| White or pink noise                                   | Small benefit for people with ADHD or strong ADHD symptoms (g = 0.25). Slightly **harmful** for people without (g = −0.21). [1]                               | Offered, never forced. You test it on yourself.  |
| Brown noise                                           | Popular, but the same review found **no studies**. [1]                                                                                                        | Offered and labelled "popular, untested".        |
| Music with a fast, subtle pulse (about 16 per second) | Helped sustained attention in people with attention difficulties. The authors have ties to Brain.fm, which made the music. [2][3]                             | Optional "Focus pulse" switch, off by default.   |
| Music with lyrics                                     | Hurts memory and reading (d ≈ −0.3). [4]                                                                                                                      | No voices, ever.                                 |
| Instrumental lo-fi                                    | No measurable help or harm, though people believe it helps. [4]                                                                                               | Fine as a comfortable default.                   |
| Calm music for stress and anxiety                     | The strongest evidence here: stress d = 0.38–0.55 across 104 trials [5]; anxiety d = −0.77 across 21 comparisons [6].                                         | Main sound for breaks.                           |
| Music after a stressful task, healthy people          | 14 experiments, no reliable effect: g = 0.15, from −0.21 to 0.52 [20].                                                                                        | No promise in any text. You test it on yourself. |
| Birdsong and water                                    | Six minutes of birdsong lowered anxiety, with no effect on thinking skills. [7] Water had the largest health benefit and birds the largest stress relief. [8] | Break layer, plus rain and fireplace for work.   |
| Binaural beats                                        | Conflicting results. [9]                                                                                                                                      | Left out.                                        |

**Breaks.** Breaks under 10 minutes give a small lift in energy (d = 0.36) and reduce fatigue (d = 0.35), with no reliable effect on performance [10]. Studies comparing Pomodoro with self-chosen breaks disagree [11], so the intervals are adjustable.

**Breathing.** Five minutes a day of slow "cyclic sighing" lowered anxiety in 111 healthy volunteers [12]. The long break uses it.

**The main conclusion.** The best sound depends on the person, and noise can work against you. So the app includes a **personal sound test** instead of claiming one sound works for everyone.

**How sure I am.** I read abstracts and summaries for most of these, and only part of an early version of [3]. The popular "60–80 beats per minute is best" claim could not be confirmed. The recipes below are design choices guided by this evidence, not proven formulas.

## Appendix C: How the sound is made

Everything uses the browser's built-in Web Audio, with no audio library. Every random choice comes from a seed, so a sound can be reproduced and tested.

**Noise.** Generated at startup as separate left and right loops of 31 s and 37 s, so the combined pattern takes about 19 minutes to repeat. White is flat, pink falls 3 dB per octave, brown falls 6 dB per octave. Soft cut above 8 kHz.

**Nature.** Rain, fireplace, stream and birds, all created by code. The first plan used recordings; nothing had to be downloaded or licensed this way. Recordings stay an option if the created sounds don't feel natural to you.

**Music.** Single notes of a felt piano, a pad and a plucked string, created by code and played by simple rules, with a generated room echo.

|             | Focus music                                                                      | Break music                             |
| ----------- | -------------------------------------------------------------------------------- | --------------------------------------- |
| Feel        | Sparse, steady, easy to ignore                                                   | Warm, gently melodic                    |
| Grid        | 120 BPM, felt as 60                                                              | 60–66 BPM                               |
| Notes       | D major pentatonic                                                               | D major with 7th and 9th chords         |
| Structure   | 5 phrases looping at 17.3, 21.1, 25.7, 29.9 and 31.3 s, so they keep recombining | 4-chord cycle with a slow random melody |
| Instruments | Soft piano, quiet pad                                                            | Piano, warm pad, plucked string         |
| Limits      | No hooks, drums or sudden sounds; dull above 4 kHz                               | No drums; attacks of 50 ms or slower    |

- **Focus pulse.** 16 Hz volume modulation on the 200 Hz–1 kHz band only, locked to the 120 BPM grid (32nd notes). Depth is adjustable and starts at 30%, which is my starting guess because the paper's depth values weren't readable.
- **Changing modes.** Both share a key, so focus music melts into break music over 10 s. The break cue is a soft bell in the same key, never an alarm.
- **Loudness.** Every preset is matched to −23 LUFS with peaks under −3 dBTP, so switching never jumps and the sound test is fair. WHO's adult limit is 80 dB for 40 hours a week [13], which is about one full work week. The app can't measure your headphones, so it starts quiet and shows a short volume tip.

## Appendix D: Sources

1. [Nigg et al. 2024, white and pink noise in ADHD](https://pubmed.ncbi.nlm.nih.gov/38428577/)
2. [Woods et al. 2024, rapid modulation in music](https://www.nature.com/articles/s42003-024-07026-3) and its [correction on Brain.fm ties](https://www.nature.com/articles/s42003-026-10015-3)
3. [Early version of the Woods paper, with method details](https://www.biorxiv.org/content/10.1101/2021.10.01.462777v2.full)
4. [Music with lyrics interferes with cognitive tasks, 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10162369/)
5. [de Witte et al. 2020, music and stress](https://pubmed.ncbi.nlm.nih.gov/31167611/)
6. [Harney et al. 2023, music listening and anxiety](https://eprints.whiterose.ac.uk/id/eprint/182421/)
7. [Stobbe et al. 2022, birdsong and anxiety](https://www.mpg.de/19373671/birdsong-is-good-for-mental-health)
8. [Buxton et al. 2021, natural sounds](https://pmc.ncbi.nlm.nih.gov/articles/PMC8040792)
9. [Binaural beats, 2023 review](https://pubmed.ncbi.nlm.nih.gov/35842538/)
10. [Albulescu et al. 2022, micro-breaks](https://pmc.ncbi.nlm.nih.gov/articles/PMC9432722/)
11. [Biwer et al. 2023](https://pubmed.ncbi.nlm.nih.gov/36859717/) and a [2025 study with different results](https://www.mdpi.com/2076-328X/15/7/861)
12. [Balban et al. 2023, breathing](https://pmc.ncbi.nlm.nih.gov/articles/PMC9873947)
13. [WHO safe listening](https://who.int/news-room/questions-and-answers/item/deafness-and-hearing-loss-safe-listening)
14. [Chrome timer throttling](https://developer.chrome.com/blog/timer-throttling-in-chrome-88)
15. [Document Picture-in-Picture](https://developer.chrome.com/docs/web-platform/document-picture-in-picture)
16. [Browser storage rules](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
17. [Bernardi et al. 2009, phrases of 10 seconds](https://doi.org/10.1161/circulationaha.108.806174) (24 people, summary read)
18. [Cotic et al. 2025, phrases, heart and breathing](https://doi.org/10.1109/embc58623.2025.11253655) (89 people, summary read)
19. [Bernardi et al. 2006, the importance of silence](https://pmc.ncbi.nlm.nih.gov/articles/PMC1860846/) (24 people, summary read)
20. [Adiasto et al. 2022, music after a stressful task](https://pmc.ncbi.nlm.nih.gov/articles/PMC9205498/) (14 experiments, results read)
21. [Scarratt et al. 2023, what sleep music sounds like](https://pmc.ncbi.nlm.nih.gov/articles/PMC9847986/) (summary read)
22. [Kirk and Timmers 2025, sleep and relaxation playlists](https://journals.sagepub.com/doi/10.1177/10298649241269011) (search summary read)
23. [Intervals in Iranian music, measured](https://arxiv.org/abs/2108.01283) (tables read)

Also used: [Minecraft EULA](https://minecraft.net/eula) · [Versilian samples](https://github.com/sgossner/VCSL) · [Freesound licences](https://www.freesound.org/help/faq) · [Claude Haiku 5.5 pricing](https://platform.claude.com/docs/en/models/haiku-5-5/overview) · [US state AI therapy laws tracker](https://library.sentio.org/blogs/blog/state-laws-ai-therapy) · [EU wellness and medical app rules](https://www.ibanet.org/digital-therapeutics-ai-health-apps-regulatory-intellectual-property) · [Mini Cozy Room](https://store.steampowered.com/app/3511030/Mini_Cozy_Room__LoFi/) · [Hocus Focus](https://store.steampowered.com/app/4202710/Hocus_Focus/)

## Abort Conditions

Pause everything and think again, instead of trying once more, when one of these happens:

1. A saved entry or a backup is lost or unreadable and the cause is not found the same day. No release and no change to saved data until it is.
2. You see the real page at the checkpoint of Phase 5 and don't want to look at it all day, also after two rounds of corrections.
3. Drawing the house still costs more than 8% of one processor core after both steps in "If it goes wrong" of Phase 6.
4. During the trial you feel worse although check-ins are off, or you stop using Nook in the first four days.
5. At the end of the trial fewer than three of the five measures are reached, or the house pulls you out of your work. Then there is no public release.
6. A feature would need tracking, scripts from another address or a weaker security policy.
7. A person in a crisis could get a normal AI answer, in any run and through any failure.

## Verification Runs

Do all of these before a phase is marked done. A step that does not apply yet is named in the report.

1. **Everything automatic.** `npm run check`, `npm run build`, `npm run test:e2e`, then the same browser tests with `BROWSER_CHANNEL=msedge`. Pass: no failure, and a comparison of the test files with the last tag shows no loosened limit and no removed test without a reason in the report.
2. **Old data.** Import the stored example backups from `src/data/fixtures/` (one per tagged phase) into a fresh browser profile, compare counts and every setting, export with the button, delete everything, import again. Pass: identical.
3. **Step back.** Open a test profile that the new build has written with the build of the previous tag, change the volume, then open it with the new build again. Pass: all entries and all other settings are still there.
4. **One full round.** Focus and break at 1 minute, floating window open: start, pause, five more minutes, bell, check-in, breathing, back to focus. Pass: everything can be reached with the keyboard alone, and Esc closes every panel.
5. **Every panel, every button.** Open each entry of MENU and SETTINGS, change and restore each control, submit an empty, a normal and a very long note. Pass: no blank page, no error in the console, sensible messages.
6. **Help is always there.** Block the network, reload nothing, open Support. Pass: the crisis lines appear.
7. **Nothing leaves.** Watch the network list during run 4. Pass: only our own address.
8. **Sound.** Loudness and click tests for every preset, and the four-hour test. Pass: limits unchanged.
9. **Your eyes.** Send the user one picture in focus and one in a break. Pass: the user says yes.
