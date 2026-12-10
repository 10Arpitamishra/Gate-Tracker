# GATE Tracker

A preparation tracker for GATE that works across exam years and papers. It opens preconfigured for **GATE 2028 EC**, with a personal target date of **1 February 2028** (your own target, not an official exam date), **6 study hours a day**, **Custom** planning preference and **Manual** planning mode. Nothing is planned for you automatically.

**Live app:** https://10arpitamishra.github.io/Gate-Tracker/

It runs entirely in the browser. Your data stays on your device (IndexedDB), and it works without any paid backend.

---

## What it does

| Section | What you can do |
|---|---|
| **Dashboard** | Exam countdown, your syllabus target and the pace needed to reach it, today's schedule and targets, study hours, topics to revise, upcoming tests, topics that need attention, next milestone, and quick actions. You can show or hide each section. |
| **Timetable** | Day and week views. Your own weekly timetable can differ on weekdays and weekends, and can hold study, breaks, work, college, coaching and personal time. You can add, edit, delete, move, duplicate, complete or partly complete sessions and record actual time. Catch-up planner. Suggested plans in Automatic and Hybrid modes. |
| **Targets** | Your own daily, weekly and monthly targets for hours, topics, questions, PYQs, revisions and tests, overall or per subject. Each shows planned, actual, remaining and %. A missed target is never marked complete; use **Move to another day** to carry over what's left. |
| **Focus & Study Log** | A focus timer (free or optional Pomodoro) with pause and resume. It keeps running through a refresh. The daily log records what you studied, what you completed and didn't, problems faced and what to do next. |
| **Syllabus** | All 8 EC sections plus General Aptitude, organised Subject → Chapter → Topic → Subtopic. Each topic and subtopic has 12 stages (Not started … Mastered), start/target/completion dates, time, questions, accuracy, PYQ progress, revision history, confidence, difficulty and notes. You can filter by subject, status, difficulty, weak topics, pending PYQs and revision due. You can also add your own topics. |
| **Practice** | Log questions by subject, chapter, topic, source, PYQ year, type, difficulty, attempted/correct/incorrect/unattempted and time. Records can be edited, and imported or exported as CSV. |
| **PYQs** | Year × subject coverage, a PYQ goal for each topic, and topics with PYQs still pending. |
| **Mock Tests** | Build full-length, subject, chapter, topic or custom tests from your own question bank (MCQ, MSQ, NAT, with maths rendering). The test screen has a timer, a question palette, mark for review, save, confirm before submitting, and submits automatically when time runs out. Analysis covers sections, subjects, weak and strong topics and slow questions, and you can send a question to Mistakes with one click. You can also record mocks taken elsewhere. |
| **Revision** | Automatic revision 1 when a topic is completed, at intervals you can edit (default 1, 3, 7, 15, 30 days). Revisions are grouped into today, overdue, upcoming and completed. If a revision goes poorly, the app suggests an earlier next revision. You can reschedule by hand. |
| **Mistakes** | An error notebook with 8 mistake types and 3 statuses. It shows repeated mistakes, and a review mode walks you through unresolved mistakes before a mock. |
| **Formula Book / Notes** | LaTeX formulas rendered with KaTeX, with derivation, explanation, example and an important flag. Notes by subject and topic, with important points and tags. Both are shared across all your exam cycles. |
| **Calendar** | Month view of sessions, study time, revisions, tests, topic deadlines, milestones and the exam date. Click a day to see everything on it. Milestones linked to the exam date move when the date changes and stay fixed once done. |
| **Your Progress** | Overall, subject and topic reports. Daily, weekly and monthly hours, planned versus actual time and consistency. Mock score and accuracy trends. Revision stats and accuracy by question type and difficulty. Weak-topic analysis with plain-language tips. Every number comes from what you've recorded. |
| **Exam Cycles** | GATE 2028 EC, 2029 EC, 2030 … each with its own dates, syllabus progress, timetable, targets, mocks, revisions and analytics. You can create, switch or archive a cycle, and carry unfinished topics forward. |
| **Settings** | Exam year, paper, target and official dates, start date, hours, study and rest days, wake and sleep times, level, planning preference and mode, strategy, subject priorities, revision intervals, mock pattern and marking, theme (light, dark or follow the device), dashboard sections, notifications, syllabus import and export, backup, restore, CSV exports and restore defaults. |

### GATE marking (defaults, editable per cycle)
65 questions · 100 marks · 180 minutes · General Aptitude 15, Engineering Mathematics 13, EC core 72.
Wrong 1-mark MCQ −1/3, wrong 2-mark MCQ −2/3, no negative marks for MSQ or NAT, no partial MSQ marks.
Check the official pattern for your exam year in Settings → Mock tests.

### About the syllabus
The default syllabus was checked against the **GATE 2026 EC and GA syllabus documents (IIT Guwahati)**. Items that appear in the official document are labelled **Official**. Study subdivisions are labelled **Extra**, and topics you add are labelled **Yours**. Re-check the syllabus when your exam year's syllabus is published. Only EC has a built-in syllabus: any other paper starts with General Aptitude, and you import or add its syllabus yourself.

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
npm test             # unit tests: marking, progress, revision dates, catch-up, targets, cycles, backup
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

## Updating it later

- **New exam year:** Exam Cycles → **New cycle**. No code changes are needed.
- **Official date announced:** Settings → Exam & routine → **Official exam date**. The countdown and future milestones update automatically.
- **Syllabus changes:** add or rename topics on the Syllabus page (**Add or edit topics**), or paste an outline in Settings → Syllabus (`S Subject`, `C Chapter`, `T Topic`, `- Subtopic`, with a trailing `*` for official items). To change the built-in default for new cycles, edit `src/data/syllabus-ec.ts`.
- **Exam pattern changes:** Settings → Mock tests (duration, sections, marks and negative marking). To change the defaults for new cycles, edit `defaultMockPattern` in `src/lib/defaults.ts`.
- **Code changes:** run `npm test` and `npm run build && npm run test:e2e` before pushing. Pushing to `main` deploys automatically once the tests pass. Older saved data keeps working: `hydrate()` in `src/store/store.ts` fills in fields that old saves don't have, so add a default there whenever you add a new field.

## Project structure

```
src/
  data/syllabus-ec.ts   Default EC + GA syllabus outline (official items marked) and mock sections
  lib/                  Pure, unit-tested logic: types, dates, syllabus progress, GATE scoring, revision
                        scheduling, planner (suggestions + catch-up), targets, analytics, CSV, defaults
  store/                IndexedDB storage (localStorage fallback), store, all data actions
  components/           Layout, design-system UI, charts, forms (session, questions, mistakes, formulas,
                        notes, topic, mock result, focus timer, study log), maths rendering
  pages/                One file per section
  styles/app.css        Pantone design tokens, light and dark themes
e2e/acceptance.mjs      Browser acceptance tests (desktop, laptop, tablet, mobile)
```

### Colours
Sun Glare `#DBFF00` (accent, active, progress) · Exuberant Orange `#FE5729` (primary actions, alerts, deadlines) · Blue Violet `#685BC6` (analytics, revision, secondary actions) · Cloud Dancer `#F4F0ED` (background, surfaces) · Darkest Hour `#201D1E` (text, sidebar, dark mode). Text on Sun Glare and Orange is always Darkest Hour, for contrast. These hex values approximate the Pantone references on screen.

## Known limitations

- Data lives in one browser on one device. Use backup and restore to move it. There is no cloud sync, so no account or server is needed.
- Only EC (plus GA) has a built-in syllabus. Other papers need their syllabus imported.
- The mock question bank starts empty. Add questions you trust, or import them as JSON.
- Notifications work only while the app is open (revisions due today, Pomodoro phase changes). There are no background push notifications.
