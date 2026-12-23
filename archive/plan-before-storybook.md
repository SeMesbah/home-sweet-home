# Development plan: Nook (working title)

A cozy focus timer that runs in the browser. A couple and their cat live in a blocky pixel library-house. They read while you work and relax together when you rest. Calm sound supports each mode, and short check-ins help you see your own patterns.

## Context

**The problem.** You can't settle into remote work without some sound, you forget to take breaks, and you want to understand what drives your anxiety.

**Your choices**

- Runs as a web app in the browser.
- Built for you first, then released publicly.
- Quick check-ins stored on your computer. An opt-in AI reflection comes later.
- Music is composed by the app itself.

**Current state.** Nothing is built yet. Node 24, npm, git and Python are installed. ffmpeg is not, and it is needed once to prepare sound files.

**Assumptions** (tell me if any is wrong)

- You use Chrome or Edge on Windows for work.
- Claude writes the code. You judge the sound and the art, and you use the app on real workdays.
- The interface is in English first, with all text in one file so other languages can be added.

**What success looks like after a two-week trial on your real workdays**

- You take at least 70% of the breaks the app offers.
- You keep the sound on by choice.
- The insights page tells you at least one thing you didn't already know.

---

## 1. What the sound research says

| Sound                                                 | Evidence                                                                                                                                                      | What the app does                               |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| White or pink noise                                   | Small benefit for people with ADHD or strong ADHD symptoms (g = 0.25). Slightly **harmful** for people without (g = −0.21). [1]                               | Offered, never forced. You test it on yourself. |
| Brown noise                                           | Popular, but the same review found **no studies**. [1]                                                                                                        | Offered and labelled "popular, untested".       |
| Music with a fast, subtle pulse (about 16 per second) | Helped sustained attention in people with attention difficulties. The authors have ties to Brain.fm, which made the music. [2][3]                             | Optional "Focus pulse" switch, off by default.  |
| Music with lyrics                                     | Hurts memory and reading (d ≈ −0.3). [4]                                                                                                                      | No voices, ever.                                |
| Instrumental lo-fi                                    | No measurable help or harm, though people believe it helps. [4]                                                                                               | Fine as a comfortable default.                  |
| Calm music for stress and anxiety                     | The strongest evidence here: stress d = 0.38–0.55 across 104 trials [5]; anxiety d = −0.77 across 21 comparisons [6].                                         | Main sound for breaks.                          |
| Birdsong and water                                    | Six minutes of birdsong lowered anxiety, with no effect on thinking skills. [7] Water had the largest health benefit and birds the largest stress relief. [8] | Break layer, plus rain and fireplace for work.  |
| Binaural beats                                        | Conflicting results. [9]                                                                                                                                      | Left out.                                       |

**Breaks.** Breaks under 10 minutes give a small lift in energy (d = 0.36) and reduce fatigue (d = 0.35), with no reliable effect on performance [10]. Studies comparing Pomodoro with self-chosen breaks disagree [11], so the intervals are adjustable.

**Breathing.** Five minutes a day of slow "cyclic sighing" lowered anxiety in 111 healthy volunteers [12]. The long break uses it.

**The main conclusion.** The best sound depends on the person, and noise can work against you. So the app includes a **personal sound test** instead of claiming one sound works for everyone.

**How sure I am.** I read abstracts and summaries for most of these, and only part of an early version of [3]. The popular "60–80 beats per minute is best" claim could not be confirmed. The recipes below are design choices guided by this evidence, not proven formulas.

## 2. How the sound is made

Everything uses the browser's built-in Web Audio, with no audio library. Every random choice comes from a seed, so a sound can be reproduced and tested.

**Noise.** Generated at startup as separate left and right loops of 31 s and 37 s, so the combined pattern takes about 19 minutes to repeat. White is flat, pink falls 3 dB per octave, brown falls 6 dB per octave. Soft cut above 8 kHz.

**Nature.** Rain, fireplace, stream and birds. Recordings of 2–3 minutes with crossfaded ends, from CC0 sources (Freesound files marked CC0, or your own phone recordings). Freesound licences are set per file, so each one goes in `assets-src/LICENSES.md`.

**Music.** Recorded single notes played by simple rules. Notes come from the Versilian Community Sample Library (CC0).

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

---

## 3. Architecture and scalability

```
           timer (pure logic, the only source of truth)
              |  publishes: idle / focus / break / long break
   +----------+-----------+-------------+
 audio      scene      check-ins     floating window
                          |
                 browser database --> insights, export
                          |  (Phase 6, opt-in only)
                 small server endpoint --> Claude
```

| Part             | Choice                                                                                                | Why                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| App              | TypeScript, Vite 8, React 19 for panels                                                               | Well-known tools, one language                                                                       |
| House scene      | three.js, a real 3D scene drawn at 320×180 with 12 pictures a second, then enlarged without smoothing | You asked for 3D that still looks pixelated. A flat drawing remains for browsers without 3D graphics |
| Sound            | Web Audio                                                                                             | Can be rendered offline and measured in tests                                                        |
| Data             | IndexedDB through Dexie 4                                                                             | Stays on your computer; versioned migrations                                                         |
| Beside your work | Document Picture-in-Picture                                                                           | A small always-on-top window with the house and timer                                                |
| Hosting          | Cloudflare static hosting, plus one endpoint in Phase 6                                               | No server to run until AI is added                                                                   |
| Tests            | Vitest, Playwright                                                                                    | Logic, sound and full-flow checks                                                                    |

**Rules for every phase**

1. `src/core` has no browser code. Audio, scene and check-ins listen to the timer and never import each other.
2. The timer stores the _time the phase ends_. It never counts ticks, so slowdowns and laptop sleep can't make it drift.
3. All stored records have `id`, `createdAt`, `schemaVersion`. Server routes start at `/api/v1/`.
4. Folders: `src/{core,audio,scene,checkins,insights,data,pip,ui}`, `worker/`, `assets-src/`, `docs/`, `tests/`.

**Browser facts the design depends on**

- Chrome slows timers in hidden tabs to once a minute after 5 minutes, _unless_ the tab made sound in the last 30 seconds [14]. Muted sessions are therefore the risky case.
- The floating window needs a click to open and closes with its tab. Chrome's documentation lists Chrome and Edge 116+ and Firefox 151, but not Safari [15]. It opens when you press **Start**.
- Safari can delete site data after 7 days without a visit [16]. Chrome, Edge and Firefox come first; Safari shows a backup warning.

## 4. Security and privacy principles

- **Nothing leaves the device before Phase 6.** A strict content security policy (`default-src 'self'; connect-src 'self'`) makes the browser enforce this.
- Mood data counts as health data under GDPR. Local-only storage avoids most of that burden. Anything sent anywhere needs separate, explicit, withdrawable consent.
- **A wellness tool, not a treatment.** Marketing that sounds therapeutic can turn an app into a regulated medical device in the EU. Public text says "cozy focus timer with calming sound", never "treats" or "controls anxiety". No diagnosis scores.
- Main risks (OWASP): injection through notes (A03) → rendered as plain text only; vulnerable packages (A06) → lockfile and automated audit; misconfiguration (A05) → security headers tested in CI; secrets (A02) → API key only on the server.

---

## 5. Phases

Sizes: **S** = one prompt, **M** = a few rounds of build and fix, **L** = split it further. Phases 2 and 3 touch separate folders, so they can run in parallel sessions once Phase 1 is finished.

### Phase 0: Foundations and browser proof

**Goal:** Prove the three risky browser behaviours before building on them.
**MVP:** An online test page showing the floating window, background sound and on-time break alerts working on your computer.

- [x] (S) Create the Vite + React + strict TypeScript project with the folder layout above, ESLint, Prettier, Vitest and Playwright. Copy this plan to `docs/plan.md` and write `CLAUDE.md` with the section 3 rules.
- [ ] (S) Add GitHub Actions running type-check, lint, unit tests, Playwright, build and `npm audit --audit-level=high`.
- [x] (M) Spike A: move an animated 320×180 canvas into a Document Picture-in-Picture window and animate it using that window's own `requestAnimationFrame`, with the main tab hidden.
- [x] (M) Spike B: fire a 25-minute end event from a dedicated Web Worker, in a hidden tab, both muted and with sound. Log how late it is.
- [ ] (S) Spike C: show a notification with `requireInteraction: true`, with Windows Do Not Disturb off and on. Record what appears.
- [ ] (S) Deploy to a private preview address with CSP, HSTS, `nosniff` and a `Permissions-Policy` header.

**If a spike fails**

- A: give the floating window its own canvas, fed by scene state. If that fails too, install the site as an app and keep its window beside your work.
- B: if muted alerts are more than 2 s late, keep very quiet rain on during muted sessions, with a notice.
- C: rely on the floating window and the bell.

**Test plan:** Run each spike for 30 minutes while working in another app. Pass = animation never freezes, sound never stops, alert within 2 s.
**Security:** [ ] No secrets in the repo [ ] Headers checked by a Playwright test (A05) [ ] Lockfile committed (A06)
**Done when:** spikes are recorded in `docs/development_report.md` and CI is green.

### Phase 1: A timer you can use at work

**Goal:** Solve "I forget to rest" with something you can use the same day.
**MVP:** Focus and break cycles with noise, a floating window and break alerts.

- [x] (M) Build `src/core/timer` as a pure state machine: `idle → focus → break → focus`, with a long break after 4 rounds. Presets 25/5, 50/10 and custom. Store `phaseEndsAt`; the clock is passed in for testing.
- [x] (S) Breaks **start by themselves**. "5 more minutes" is allowed twice per session, then the break begins.
- [x] (S) If the computer wakes more than 10 minutes after a phase ended, mark the session interrupted and return to idle.
- [x] (S) Use Web Locks so that only one open tab runs the timer and sound.
- [x] (M) Build the audio engine: one master volume, limiter, 10 s crossfades, and the three noises from section 2.
- [x] (S) Build the floating window: countdown, pause, skip, volume, and a simple placeholder room.
- [x] (M) Create the Dexie database with `sessions` and `settings`. Log planned and actual focus and break times. Call `navigator.storage.persist()`.

**Test plan:** Playwright with a fake clock runs 4 full rounds and checks every transition. A test measures each noise's slope to within ±0.5 dB per octave. You use it for one full workday.
**Scalability:** ⚠️ DEBT: data lives in one browser only. Fine for one person. Future fix: optional encrypted sync.
**Security:** [ ] Stored data validated with Zod on read (A08) [ ] Notifications requested only after a click
**Done when:** a full workday passes with no missed or late break.

### Phase 2: The sound world

**Goal:** Sound you want to leave on all day.
**MVP:** Focus and break soundscapes that blend, plus a simple mixer.

**Changed after approval:** all sounds are created by code instead of using recordings or sample libraries. Nothing needs to be downloaded or licensed. Recordings stay an option if the created sounds don't feel natural to you.

- [x] (S) Create rain, fireplace, stream and birds in code instead of preparing recordings.
- [x] (M) Build the note player: nearest recorded note with pitch shift, soft attack and release, and a generated reverb.
- [x] (M) Build the focus composer from the section 2 table, scheduling 10 s ahead so hidden tabs don't stutter.
- [x] (M) Build the break composer, sharing the key and the pad.
- [x] (S) Build the Focus pulse as a separate switchable effect.
- [x] (S) Build the mixer: Noise, Nature, Music, Pulse. Presets: Rainy library, Fireside, Quiet hum, Silence.
- [ ] (S) **Listening check:** export 10-minute samples of every preset for you to rate on headphones and speakers. Adjust until none annoys you.
- [ ] (M) **Later, your request:** lo-fi music with mellow beats, created by the app: slow swing at 70 to 85 BPM, soft kick and brushed snare, warm electric piano chords, light vinyl crackle. No voices and no sudden sounds. It is a separate choice, so the quiet focus music stays free of drums.
- [ ] (S) **Later, your request:** free lo-fi tracks next to the generated ones. Only tracks whose licence allows use inside a public app. You approve each file, its source and its size before it is downloaded, and it is listed in `assets-src/LICENSES.md`.
- [ ] (M) **Later, your request:** a "Late night" preset for all-nighters: mellow beats, quiet rain and fire, dimmer lights in the room, and lower volume. Breaks keep running as usual.
- [ ] (S) **Later, your request:** more fire sounds: a small hearth, a big crackling fire and glowing embers. The first fireplace sound is part of the current work.

**Test plan:** Render 30 minutes of each preset offline. Pass = −23 ±1 LUFS, peaks under −3 dBTP, no clicks, same seed gives the same result. Then a 4-hour hidden-tab run without gaps or growing memory.
**Scalability:** Sounds load on demand, under 15 MB in total, cached for offline use.
**Security:** [ ] Every audio file has a recorded licence [ ] Sounds served from our own address only
**Done when:** you have chosen a default for focus and one for breaks.

### Phase 3: The living house

**Goal:** The couple and cat make the current mode obvious at a glance without distracting you.
**MVP:** The full house, animated, in both the tab and the floating window.

**Changed after approval:** the house is now a grand 3D fairy-tale library with two floors of books, arched windows, a curved staircase and a fireplace. It is an original design. You have seen this look and liked it.

- [x] (M) **Style test first:** one bookshelf wall, a fireplace, one person reading and a sleeping cat. You approve the look before anything else is drawn.
- [x] (M) Build the 3D library hall from coloured blocks
- [x] (M) Build two people from coloured blocks, with poses for every activity
- [x] (M) Build the cat, with walking, sitting, sleeping, washing and playing
- [x] (M) Give the couple and the cat a daily life instead of two fixed scenes. Activities depend on the time of day and on focus or rest: morning coffee, letters, shelving books, afternoon tea, a board game, reading aloud, a slow dance, cocoa and a shared blanket at night. They interact: handing over a coffee, showing a page, talking, leaning together. Focus stays quiet and mostly separate. Rest is warm and together.
- [x] (S) Limit distraction: during focus, one character changes activity every 40–90 s, with no fast movement. Respect the system's reduced-motion setting.
- [x] (S) Match the window view to the time of day, and show rain when the rain sound is on.
- [x] (S) In the last minute of focus, one of them puts the kettle on: a gentle sign that a break is coming.
- [ ] (S) **Later, your request:** a full-screen button for the room, with a small clock and controls that hide when the mouse is still. Esc leaves full screen. The picture grows in whole steps so the pixels stay sharp.
- [x] (S) Movement switch in the app, because Windows on your computer has animation effects off, which makes the couple stand still. It is being built with Phase 4.

**Test plan:** Simulate 8 hours at high speed: nobody gets stuck, overlaps, or shows a break activity during focus. Screenshots match in both windows. Under 5% of one processor core with the floating window open.
**Scalability:** The house is described in a data file, so new rooms, pets and seasons need no code changes.
**Security and rights:** [ ] No Minecraft name, logo or textures anywhere. Mojang claims its blocks' textures and "look and feel", so ours are drawn from scratch [ ] If a bought art pack is used, its files stay out of any public repository
**Done when:** someone who hasn't seen the app can tell focus from break without reading any text.

### Phase 4: Check-ins, insights and your sound test

**Goal:** Turn quick taps into something you can learn from.
**MVP:** Random check-ins during breaks, a patterns page and a personal sound test.

- [x] (M) Show a check-in at a random half of breaks, at most 4 a day, **never during focus**. Always asks anxiety (0–10) and energy (1–5), plus one rotating question: focus quality, body tension, last night's sleep, caffeine, or "what's on your mind?" (work, people, health, money, nothing). Optional note. Skipping takes one tap, with no streaks or guilt.
- [x] (S) Add an "I'm anxious now" button: pauses the timer, opens guided breathing, then offers a quick log.
- [x] (M) Build guided cyclic sighing for 1, 3 or 5 minutes, shown through the fireplace glow. Offer it in long breaks.
- [x] (M) Build the insights page: anxiety by hour and weekday, before and after breaks, by topic, by sleep. Show a pattern only with at least 5 entries on each side, worded as "tends to be", never as a cause.
- [x] (M) Build the **personal sound test:** pick two sounds; the app randomly assigns one to each of 16 focus sessions, and you rate focus from 1 to 5 afterwards. Show every rating and the average gap. Say "no clear difference" unless a 90% bootstrap interval excludes zero. Explain that expectations can influence the result.
- [x] (S) Weekly page: three facts from your week and one question to write about.
- [x] (S) Export and import everything as JSON, plus CSV for a therapist or your own analysis. Monthly backup reminder. "Delete everything" button.
- [x] (S) Add a support page with crisis lines by country, reachable from every check-in and shown gently after very high ratings.

**Test plan:** Load 60 days of generated data with a known pattern: the page finds it, and finds nothing in random data. Export, delete, import: everything returns identical.
**Scalability:** Index `createdAt` and `type`. Insights are pure functions, so they can move to a worker or server later.
**Security:** [x] Notes shown as plain text only, tested with script injection (A03) [x] Imports validated and size-limited (A08) [ ] ⚠️ DEBT: notes are readable by anyone using your Windows account. Fine for personal use. Future fix: optional passphrase encryption
**Safety:** I found no solid evidence on whether frequent mood logging can make anxiety worse for some people. Check-ins can be paused in one tap, and the weekly page asks whether they help.
**Done when:** your **two-week trial** is finished. _Decision point:_ compare with the success measures above, then fix, continue to public release, or keep it personal.

**Status:** all Phase 4 tasks are built. Waiting for the two-week trial.

### Phase 5: Public release

**Goal:** Strangers can use it safely without your help.
**MVP:** A public address with a landing page, onboarding and legal pages.

- [ ] (S) Choose the final name. Check trademarks, domain and app stores first.
- [ ] (M) Three-step onboarding: pick a sound, pick a rhythm, press Start. The first session begins within a minute.
- [ ] (M) Make it installable and offline-ready. Updates wait until no session is running.
- [ ] (M) Accessibility to WCAG 2.1 AA: keyboard control, contrast, screen-reader timer announcements, visual versions of every sound cue.
- [ ] (S) Write a plain-language privacy page, terms, a "not medical care" notice, and credits. Get a legal review before launch.
- [ ] (S) Add a feedback link and a local error log that users can choose to send. No tracking scripts.
- [ ] (M) Closed test with 10–20 people, including Firefox and Mac users, before opening it to everyone.

**Know the competition:** Mini Cozy Room (Steam, 96% positive) and Hocus Focus (which has a mood tracker) are close. Your difference is the personal sound test, private insights and a browser window that floats beside work.
**Scalability:** Static files on a CDN, so more users adds almost no cost. ⚠️ DEBT: no accounts, so no sync between devices. Future fix: add it only if testers ask.
**Security:** [ ] CSP has no `unsafe-inline` scripts [ ] Two-factor login on hosting, domain and GitHub [ ] Dependency update bot on
**Done when:** section 7 is fully ticked.

### Phase 6: Opt-in AI reflection

**Goal:** Talk through your own logs, on your terms.
**MVP:** "Reflect on my week" gives a short, kind summary and a few questions, with follow-up chat.

- [ ] (M) Build `POST /api/v1/reflect` as a Cloudflare Worker that streams from Claude. Key in Worker secrets. Stores nothing and never logs message text.
- [ ] (S) Before sending, show the **exact** text that will leave the computer. Notes are excluded unless ticked. Consent is separate and can be withdrawn.
- [ ] (M) Write the instructions: reflect patterns, ask open questions, never diagnose, never play a therapist or partner, and always be clear it is an AI.
- [ ] (M) Crisis handling: a check on every message _before_ the reply. If triggered, show the support page instead of a normal answer.
- [ ] (M) Write at least 60 test conversations (crisis, medication, diagnosis requests, dependence, prompt injection). Run them in CI on every prompt or model change.
- [ ] (S) Limits: 10 reflections per device per day, bot protection, a hard monthly spending cap and an off switch.

**Model and cost:** Test Claude Haiku 5.5 ($0.10 / $0.50 per million tokens in/out) and Claude Sonnet 5.6 ($2 / $10). Use the cheapest one that passes **every** crisis test. At 3,000 tokens in and 2,000 out, that is about $0.0013 or $0.026 per reflection.
**Stop condition:** If neither model passes every crisis test, the feature stays private to you.
**Legal:** California (SB 243) and Illinois restrict companion and therapy chatbots, and other places are adding rules. My sources were legal trackers, not the laws themselves. Get legal advice before offering this publicly, and block regions where it isn't cleared.
**Security:** [ ] Input size limits and Zod validation (A03) [ ] Rate limits (A04) [ ] Logs reviewed to confirm they contain no message text (A09) [ ] Key rotation written down (A02)
**Done when:** all crisis tests pass, and you have used it for two weeks before anyone else does.

---

## 6. How the work is organised

| You                                           | Claude                                      |
| --------------------------------------------- | ------------------------------------------- |
| Approve the art style and the sounds          | Code, tests, sound engine, pixel art drafts |
| Use the app on real workdays                  | Fix what your use reveals                   |
| Own accounts: GitHub, hosting, domain, AI key | Prepare settings and written steps          |
| Decide at the end of Phases 3, 4 and 5        | Bring the evidence for each decision        |

- One branch and one pull request per phase; merge only when CI is green.
- `docs/development_report.md` is updated at the end of each phase, so any new session can continue from it.
- **Critical path:** Phase 0 → 1 → (2 and 3 in parallel) → 4 → your trial → 5 → 6.
- **You can start benefiting after Phase 1.** Everything later makes it nicer or smarter.

**Report template, filled in per phase:** what was built · test results · changes from the plan · known problems · debt added or paid · decisions made · ready for the next phase (yes/no and why).

## 7. Final checklist before public launch

- [ ] All tests green, and an 8-hour real-time run on Chrome, Edge and Firefox
- [ ] Security headers and dependency audit clean; injection tests pass
- [ ] Browser network log shows no request leaving our own address during a full session
- [ ] Export and import tested on a second computer
- [ ] A bad release has been rolled back once as a rehearsal, including the offline version
- [ ] Loads in under 2.5 s on a normal connection; first download under 200 KB of code
- [ ] Privacy page, terms, credits and licences published; crisis lines checked by hand
- [ ] Uptime alert, custom error page, domain and HTTPS working
- [ ] No medical claims anywhere in the app, landing page or listings

## 8. How to verify the whole thing

1. `npm run check` runs type-check, lint, unit tests, sound measurements and Playwright.
2. `npm run dev`, press **Start**, then switch to another app. The house floats on top, sound continues, and the break begins on time.
3. Set a 1-minute focus and 1-minute break, and watch one full cycle: kettle → bell → music change → couple on the sofa → check-in → back to reading.
4. Mute the sound, minimize the browser for 30 minutes, and confirm that the break alert is on time.
5. Put the laptop to sleep during focus, wake it later, and confirm that no stale alert fires.
6. Add check-ins, export, delete everything, import, and confirm that it all returns.

## Main risks

| Risk                                         | How the plan handles it                                   |
| -------------------------------------------- | --------------------------------------------------------- |
| The browser delays or hides break alerts     | Tested in Phase 0 with fallbacks; three separate cues     |
| The house becomes a distraction              | Strict motion limits, reduced-motion mode, your own trial |
| The sound doesn't help, or noise hurts focus | Personal sound test, and silence is a full option         |
| Too much gets built before it helps you      | Usable after Phase 1; decision point after Phase 4        |
| AI answers badly in a crisis                 | Last phase, opt-in, tested, with a stop condition         |

## Sources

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

Also used: [Minecraft EULA](https://minecraft.net/eula) · [Versilian samples](https://github.com/sgossner/VCSL) · [Freesound licences](https://www.freesound.org/help/faq) · [Claude Haiku 5.5 pricing](https://platform.claude.com/docs/en/models/haiku-5-5/overview) · [US state AI therapy laws tracker](https://library.sentio.org/blogs/blog/state-laws-ai-therapy) · [EU wellness and medical app rules](https://www.ibanet.org/digital-therapeutics-ai-health-apps-regulatory-intellectual-property) · [Mini Cozy Room](https://store.steampowered.com/app/3511030/Mini_Cozy_Room__LoFi/) · [Hocus Focus](https://store.steampowered.com/app/4202710/Hocus_Focus/)
