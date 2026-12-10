# GATE Tracker

A preparation tracker for GATE that works across exam years and papers. It opens preconfigured for **GATE 2028 EC**, with a personal target date of **1 February 2028** (your own target, not an official exam date) and **6 study hours a day**. You build your own study plan; nothing is planned or rescheduled for you automatically.

**Live app:** https://10arpitamishra.github.io/Gate-Tracker/

It runs entirely in the browser and works offline after the first visit. Your data stays on your device (IndexedDB), and it works without any paid backend. Cloud sync is optional (see below).

---

## What it does

The main menu has seven sections. **Settings** opens from the gear icon (top of the sidebar on a computer, top bar on a phone).

| Section | What you can do |
|---|---|
| **Dashboard** | Exam countdown, overall syllabus completion, today's sessions, today's targets, actual study hours, revisions due, your latest mock result and subject-wise progress. Quick actions: add a study session, update a topic, log questions, add a revision, record a mock result. |
| **My Study Plan** | Your own timetable — the app never plans for you. Pick a date, see the **Day** or **Week**, and add, edit or delete sessions with a subject, topic, start/end time and question target. Mark a session completed or partly completed with the actual time, questions solved and a short note. A small timer button inside each session starts the optional focus timer. The **Weekly schedule** tab holds a repeating week (weekdays and weekends can differ). **Targets** holds your daily, weekly and monthly targets. Revisions, tests and deadlines for the chosen day appear beside the sessions. Missed sessions stay as "Not done"; nothing is moved or rescheduled for you. |
| **Syllabus** | Subject → Chapter → Topic → Subtopic, with 12 progress stages per topic, dates, confidence, difficulty and PYQ goal. Filter by subject, chapter, status, difficulty, weak topics, pending PYQs and revision due. **Notes & formulas** for a subject sit on its row, and each topic's **Open** button has a Notes & formulas tab. Formulas use LaTeX and are rendered as equations. |
| **Practice & PYQs** | One place for every question you solve: subject, chapter, topic, source, PYQ year, difficulty, attempted, correct, incorrect, accuracy and time. Filter by subject, topic, year and difficulty; edit any record; import or export CSV. **PYQs by year** shows coverage. **Mistakes** keeps your error notebook — add a mistake right after logging practice or while reviewing a mock, then filter the history by subject and topic. |
| **Mock Tests** | Full-length, subject, chapter, topic or custom tests from your own question bank (MCQ, MSQ, NAT, maths rendering), with a timer, question palette, mark for review, confirm before submit and automatic submit when time runs out. Analysis by section, subject and topic. Record mocks taken elsewhere. An optional pack of 18 labelled sample questions (written for this app, not GATE PYQs) lets you try it; remove it in one click. |
| **Revision** | Revision 1 is added when a topic is completed, at intervals you choose (default 1, 3, 7, 15, 30 days). Today, overdue, upcoming and completed lists. Add a revision yourself, change its date, or mark it done; a weak revision suggests an earlier next one. |
| **My Progress** | Overall, subject and topic reports, study hours, consistency, mock trends, revision and accuracy. Every number comes from what you have recorded. |
| **Settings** | Exam & routine (year, paper, your target date, official date, start date, hours, study days, milestones, revision intervals), **Exam cycles** (GATE 2028 EC, 2029 EC … each with its own records), mock pattern and marking, built-in or imported syllabus, appearance (light, dark, follow the device), notifications, optional cloud sync, backup, restore, CSV exports. |

### GATE marking (defaults, editable per cycle)
65 questions · 100 marks · 180 minutes · General Aptitude 15, Engineering Mathematics 13, EC core 72.
Wrong 1-mark MCQ −1/3, wrong 2-mark MCQ −2/3, no negative marks for MSQ or NAT, no partial MSQ marks.
Check the official pattern for your exam year in Settings → Mock tests.

### About the syllabus
The default syllabus was checked against the **GATE 2026 EC and GA syllabus documents (IIT Guwahati)**. Items that appear in the official document are labelled **Official**. Study subdivisions are labelled **Extra**, and topics you add are labelled **Yours**. Re-check the syllabus when your exam year's syllabus is published. Built-in syllabi are also included for EE, IN, CS, DA, ME, CE, CH and BM (from the GATE 2026 documents). Other papers start with General Aptitude, and you import or add the rest yourself.

No question papers, PYQs or mock scores are bundled with the app or made up. Everything you see comes from what you record.

---

## Run it on your computer

You need **Node.js 20+**.

```bash
git clone https://github.com/10Arpitamishra/Gate-Tracker.git
cd Gate-Tracker
npm install
npm run dev          # open http://localhost:5173
```

Other commands:

```bash
npm test             # unit tests: marking, progress, revision dates, study plan, targets, cycles, backup, sync
npm run build        # type-check + production build into dist/
npm run preview      # serve the production build
npm run test:e2e     # browser acceptance tests (after a build; needs Chrome, set CHROME_PATH if needed)
```

## Deploy to GitHub Pages

Deployment is already set up in `.github/workflows/deploy.yml`.

1. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions** (one time only).
2. Push to `main`. The workflow runs the unit tests, builds the app, runs the browser acceptance tests in Chrome and publishes `dist/`.
3. The site is published at `https://10arpitamishra.github.io/Gate-Tracker/`. You can watch each run under the **Actions** tab. If a test fails, nothing is deployed.

Links use the `#/page` format, so deep links work on GitHub Pages without extra setup. On a phone, open the site and choose **Add to Home Screen**.

## Back up and restore your data

Your data is saved automatically in this browser on this device. The sidebar shows "Saved on this device". Clearing your browser data deletes it, and it doesn't sync to other devices on its own.

- **Back up:** Settings → Backup & data → **Download full backup (JSON)**. This saves every cycle, setting, log, mock, revision, note and formula. Do it regularly, for example every week. The page shows when you last backed up.
- **Restore:** Settings → Backup & data → **Restore from backup**, then choose the file. The page shows what the file contains before you confirm. Restoring replaces the data currently on the device. You can use this to move to a new phone or laptop.
- **Spreadsheets:** download CSV files of questions, study log, sessions, mocks, revisions, mistakes and topic progress.
- **Erase all data** asks you twice to confirm.

### Optional cloud sync (Supabase, free tier)

Sync is off until you set it up, and the app works fully without it.

1. Create a Supabase project and run `supabase/schema.sql` in its SQL editor (it creates the `gate_records` table with row-level security, so each person sees only their own data).
2. In Supabase → Authentication → URL configuration, add `https://10arpitamishra.github.io/Gate-Tracker/` as a redirect URL.
3. In GitHub → Settings → Secrets and variables → Actions, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the public anon key only — never the service-role key), then push to `main`.
4. Settings → Backup & data now shows a sign-in card. Sign in with an email link on each device; the newer copy of each collection wins.

## Updating it later

- **New exam year:** Settings → Exam cycles → **New cycle**. No code changes are needed.
- **Official date announced:** Settings → Exam & routine → **Official exam date**. The countdown and future milestones update automatically.
- **Syllabus changes:** add or rename topics on the Syllabus page (**Add or edit topics**), or paste an outline in Settings → Syllabus (`S Subject`, `C Chapter`, `T Topic`, `- Subtopic`, with a trailing `*` for official items). To change the built-in syllabi, edit `src/data/syllabus-ec.ts` or `src/data/syllabus-other.ts`.
- **Exam pattern changes:** Settings → Mock tests (duration, sections, marks and negative marking). To change the defaults for new cycles, edit `defaultMockPattern` in `src/lib/defaults.ts`.
- **Code changes:** run `npm test` and `npm run build && npm run test:e2e` before pushing. Pushing to `main` deploys automatically once the tests pass. Older saved data keeps working: `hydrate()` in `src/store/store.ts` fills in fields that old saves don't have, so add a default there whenever you add a new field.

## Project structure

```
src/
  data/                 Built-in syllabi (EC + GA, and 8 other papers) and the labelled sample questions
  lib/                  Pure, unit-tested logic: types, dates, syllabus progress, GATE scoring, revision
                        scheduling, study-plan helpers, targets, analytics, CSV, defaults
  store/                IndexedDB storage (localStorage fallback), migrations, optional cloud sync, actions
  components/           Layout (7-section menu), UI kit, forms, topic notes & formulas, milestones, charts
  pages/                One file per section, plus Settings, exam cycles and the mock test screens
  styles/app.css        Pantone tokens, spacing and type scale, light/dark themes, phone/tablet/desktop layouts
e2e/acceptance.mjs      Browser tests: journeys A–F, removed features, data safety, and a button, layout
                        and dialog audit at 360, 390, 430, 768, 1024, 1280 and 1440 px
```

### Colours
Sun Glare `#DBFF00` (accent, active, progress) · Exuberant Orange `#FE5729` (primary actions, alerts, deadlines) · Blue Violet `#685BC6` (analytics, revision, secondary actions) · Cloud Dancer `#F4F0ED` (background, surfaces) · Darkest Hour `#201D1E` (text, sidebar, dark mode). Text on Sun Glare and Orange is always Darkest Hour, for contrast. These hex values approximate the Pantone references on screen.

## Known limitations

- Without cloud sync, data lives in one browser on one device. Use backup and restore to move it, or set up the optional Supabase sync (`supabase/schema.sql`, plus `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as repository secrets).
- The question bank starts empty apart from the optional sample pack. Add questions you trust, or import them as JSON.
- Notifications work only while the app is open (revisions due today). There are no background push notifications.
