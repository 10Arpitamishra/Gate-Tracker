/**
 * Browser acceptance tests against the production build (Chrome/Chromium).
 *
 *   npm run build && npm run test:e2e
 *
 * Covers the six student journeys (A–F), the removed features, data safety,
 * a button and layout audit at 7 screen widths, modals, offline use and a new
 * student's onboarding. Set CHROME_PATH if Chrome isn't at /usr/bin/google-chrome.
 * Screenshots go to e2e/screenshots/.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const PORT = 4181;
const BASE = `http://localhost:${PORT}/`;
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const SHOTS = 'e2e/screenshots';
mkdirSync(SHOTS, { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => setTimeout(r, 2500));

const results = [];
let n = 0;
const check = (name, ok, detail = '') => {
  n++;
  results.push({ n, name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${String(n).padStart(3)}. ${name}${detail ? ` — ${detail}` : ''}`);
};
const section = (t) => console.log(`\n── ${t} ──`);
const pad = (x) => String(x).padStart(2, '0');
const ds = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const plus = (k) => { const d = new Date(); d.setDate(d.getDate() + k); return ds(d); };
const TODAY = plus(0);
const daysBetween = (a, b) => Math.round((Date.UTC(...b.split('-').map((x, i) => (i === 1 ? x - 1 : +x))) - Date.UTC(...a.split('-').map((x, i) => (i === 1 ? x - 1 : +x)))) / 86400000);

const SECTIONS = [
  ['/', 'Dashboard'], ['/plan', 'My Study Plan'], ['/syllabus', 'Syllabus'], ['/practice', 'Practice & PYQs'],
  ['/mocks', 'Mock Tests'], ['/revision', 'Revision'], ['/progress', 'My Progress'],
];
const AUDIT_ROUTES = ['/', '/plan', '/plan?tab=week', '/plan?tab=schedule', '/plan?tab=targets', '/syllabus', '/practice', '/practice?tab=pyq', '/practice?tab=mistakes',
  '/mocks', '/revision', '/progress', '/settings', '/settings?tab=cycles', '/settings?tab=mock', '/settings?tab=syllabus', '/settings?tab=look', '/settings?tab=data'];
const WIDTHS = [360, 390, 430, 768, 1024, 1280, 1440];

/** Every visible button / link-button: has a name, is at least 24×24 px, and sits inside the screen. */
const auditButtons = (page) => page.evaluate(() => {
  const bad = [];
  const scrollsX = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') return true; } return false; };
  const els = [...document.querySelectorAll('button, a.btn, [role=tab], [role=radio], select, input:not([type=hidden]), textarea')];
  let count = 0;
  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
    if (el.closest('.sr-only')) continue;
    count++;
    const isCheck = el.matches('input[type=checkbox], input[type=radio]');
    const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || (el.labels && el.labels[0]?.textContent) || el.getAttribute('placeholder') || '').trim();
    const id = `${el.tagName.toLowerCase()} “${name.slice(0, 30)}”`;
    if (!name) bad.push(`${el.tagName.toLowerCase()}.${el.className} has no name`);
    if (!isCheck && (r.width < 24 || r.height < 24)) bad.push(`${id} is ${Math.round(r.width)}×${Math.round(r.height)}`);
    if (!scrollsX(el) && (r.left < -1 || r.right > innerWidth + 1)) bad.push(`${id} is off-screen (${Math.round(r.left)}–${Math.round(r.right)})`);
  }
  // Text squeezed into a narrow column (one word per line) is a layout bug too.
  for (const el of document.querySelectorAll('.grow, .tl-main, .card-head > div, .page-head > div')) {
    const r = el.getBoundingClientRect();
    if (r.width && el.textContent.trim().length > 24 && r.width < 110) bad.push(`text squeezed to ${Math.round(r.width)}px: “${el.textContent.trim().slice(0, 30)}”`);
  }
  return { count, bad };
});

/** The open dialog fits the screen and its main button can be reached. */
const modalFits = (page, buttonSel) => page.evaluate((sel) => {
  const m = [...document.querySelectorAll('.modal')].pop();
  if (!m) return 'no dialog';
  const r = m.getBoundingClientRect();
  if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) return `dialog ${Math.round(r.width)}×${Math.round(r.height)} at ${Math.round(r.left)},${Math.round(r.top)} on ${innerWidth}×${innerHeight}`;
  const b = m.querySelector(sel);
  if (!b) return 'main button missing';
  const br = b.getBoundingClientRect();
  if (br.bottom > innerHeight + 1 || br.top < 0 || br.right > innerWidth + 1) return 'main button outside the screen';
  return '';
}, buttonSel);

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const errors = [];
let backupPath = '';
try {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const go = async (path) => { await page.goto(BASE + '#' + path); await page.waitForTimeout(350); };
  const text = async (sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
  const tid = (id) => page.getByTestId(id);
  const modal = () => page.locator('.modal').last();
  const confirmOk = async () => { await tid('confirm-ok').click(); await page.waitForTimeout(150); };
  const refresh = async () => { await page.reload(); await page.waitForTimeout(700); };
  const rows = (t) => page.locator('[data-testid=session-row]').filter({ hasText: t });

  // ═════════ Starter profile, navigation and removed features ═════════
  section('Starter profile and navigation');
  await go('/');
  const hero = await text('[data-testid=countdown]');
  check('Preconfigured GATE 2028 EC profile is shown', hero.includes('GATE 2028 EC'));
  check('Target date is 1 Feb 2028, labelled as the student’s own date (not official)', hero.includes('Your target date: 1 Feb 2028') && hero.includes('Official date not added yet'));
  check('Countdown is calculated from the date', (await text('[data-testid=days-left]')) === String(daysBetween(TODAY, '2028-02-01')));
  check('Six study hours a day', hero.includes('6h a day'));
  check('Nothing is planned automatically', (await text('[data-testid=today-schedule]')).includes('Nothing planned for today'));
  const navNames = (await page.locator('.side-nav a').allInnerTexts()).map((t) => t.trim());
  check('Main navigation is exactly the 7 sections, in order', JSON.stringify(navNames) === JSON.stringify(SECTIONS.map((s) => s[1])), navNames.join(' | '));
  await page.locator('.sidebar').getByRole('link', { name: 'Settings' }).first().click(); await page.waitForTimeout(250);
  check('Settings opens from its own icon/link', page.url().includes('#/settings'));
  const qa = await text('[data-testid=quick-actions]').catch(async () => { await go('/'); return text('[data-testid=quick-actions]'); });
  check('Dashboard has the 5 quick actions', ['Add study session', 'Update topic', 'Log questions', 'Add revision', 'Record mock result'].every((t) => qa.includes(t)), qa);
  const dash = await page.locator('main').innerText();
  check('Dashboard shows countdown, completion, today’s plan, targets, hours, revisions, mocks and subjects',
    ['days to go', 'Syllabus completed', 'Today’s study plan', 'Today’s targets', 'Studied today', 'Topics to revise', 'How you’re doing', 'Subject-wise progress'].every((t) => dash.toLowerCase().includes(t.toLowerCase())));

  section('Removed features stay removed');
  let removedSeen = [];
  for (const r of ['/', '/plan', '/plan?tab=week', '/plan?tab=schedule', '/plan?tab=targets', '/settings', '/progress', '/revision']) {
    await go(r);
    const body = (await page.locator('body').innerText()).toLowerCase();
    for (const w of ['suggest a plan', 'catch up', 'catch-up', 'make a suggestion', 'planning mode', 'hybrid', 'recovery plan', 'pomodoro']) if (body.includes(w)) removedSeen.push(`${r}: ${w}`);
  }
  check('No Suggest-a-plan, catch-up, planning modes or recovery plans anywhere', removedSeen.length === 0, removedSeen.join(', '));
  const redirects = [['/timetable', '#/plan'], ['/calendar', '#/plan?tab=week'], ['/study-log', '#/plan'], ['/targets', '#/plan?tab=targets'], ['/pyqs', '#/practice?tab=pyq'], ['/mistakes', '#/practice?tab=mistakes'], ['/formulas', '#/syllabus'], ['/notes', '#/syllabus'], ['/cycles', '#/settings?tab=cycles']];
  const badRedirects = [];
  for (const [from, to] of redirects) { await go(from); if (!page.url().endsWith(to)) badRedirects.push(`${from} → ${page.url().split('#')[1]}`); }
  check('Old links (timetable, calendar, PYQs, notes…) lead to their new home', badRedirects.length === 0, badRedirects.join(', '));

  // ═════════ Journey A: study plan ═════════
  section('Journey A — My Study Plan');
  await go('/plan');
  await page.getByRole('button', { name: 'Add study session', exact: true }).click();
  await modal().getByLabel('Start time').fill('07:00');
  await modal().getByLabel('End time').fill('07:00');
  check('A session with the same start and end time can’t be saved', await tid('session-save').isDisabled());
  await modal().getByLabel('End time').fill('09:00');
  await modal().getByLabel('Subject').selectOption({ label: 'Control Systems' });
  await modal().getByLabel('Chapter').selectOption({ label: 'Stability' });
  await modal().getByLabel('Topic').selectOption({ label: 'Root locus' });
  await modal().getByLabel('Question target').fill('20');
  await tid('session-save').click(); await page.waitForTimeout(200);
  const sRow = rows('Root locus');
  check('A: add a session with subject, topic, times and a question target', (await sRow.count()) === 1 && (await sRow.innerText()).includes('20 questions'));
  await sRow.getByRole('button', { name: /^Edit / }).click();
  await modal().getByLabel('End time').fill('09:30');
  await tid('session-save').click(); await page.waitForTimeout(200);
  check('A: edit a session (new end time)', (await rows('Root locus').innerText()).includes('2h 30m'));
  await rows('Root locus').getByRole('button', { name: 'Complete', exact: true }).click();
  await modal().getByLabel('Actual time').fill('0');
  check('A: completion needs a real time', await tid('complete-save').isDisabled());
  await modal().getByLabel('Actual time').fill('120');
  await modal().getByLabel('Questions solved').fill('15');
  await modal().getByLabel('Short note (optional)').fill('Rules of root locus done');
  await tid('complete-save').click(); await page.waitForTimeout(200);
  check('A: mark complete with actual time', (await rows('Root locus').innerText()).includes('Completed · 2h'));
  await refresh();
  check('A: still completed after refresh', (await rows('Root locus').innerText()).includes('Completed · 2h'));
  await go('/');
  check('A: actual hours show on the dashboard', (await text('[data-testid=stat-today]')).includes('2h'));
  check('A: today’s session shows on the dashboard', (await text('[data-testid=today-schedule]')).includes('Root locus'));

  // Session for a past day: shown as missed, never moved
  await go('/plan');
  await page.getByRole('button', { name: 'Add study session', exact: true }).click();
  await modal().getByLabel('Date', { exact: true }).fill(plus(-2));
  await modal().getByLabel('Start time').fill('10:00'); await modal().getByLabel('End time').fill('12:00');
  await modal().getByLabel('Title (optional)').fill('Laplace practice');
  await tid('session-save').click(); await page.waitForTimeout(200);
  await page.getByLabel('Date', { exact: true }).fill(plus(-2)); await page.waitForTimeout(200);
  check('A: an unfinished past session is shown as not done', (await rows('Laplace practice').innerText()).includes('Not done'));
  await runDailyAgain(page);
  await go('/plan');
  await page.getByLabel('Date', { exact: true }).fill(plus(-2)); await page.waitForTimeout(200);
  const laterCount = await page.evaluate(async () => (await new Promise((res) => { const r = indexedDB.open('gate-prep-tracker'); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('sessions'); g.onsuccess = () => res(g.result); }; })).filter((s) => (s.title || '') === 'Laplace practice').length);
  check('A: missed sessions are not rescheduled automatically', (await rows('Laplace practice').count()) === 1 && laterCount === 1, `${laterCount} copies stored`);
  await rows('Laplace practice').getByRole('button', { name: 'Edit Laplace practice', exact: true }).click();
  await modal().getByRole('button', { name: 'Delete', exact: true }).click(); await confirmOk();
  check('A: delete a session', (await rows('Laplace practice').count()) === 0);

  // Focus timer from inside a session
  await page.getByLabel('Date', { exact: true }).fill(TODAY); await page.waitForTimeout(150);
  await page.getByRole('button', { name: 'Add study session', exact: true }).click();
  await modal().getByLabel('Start time').fill('18:00'); await modal().getByLabel('End time').fill('19:30');
  await modal().getByLabel('Subject').selectOption({ label: 'Analog Circuits' });
  await tid('session-save').click(); await page.waitForTimeout(200);
  await rows('Analog Circuits').getByRole('button', { name: /^Start timer for/ }).click();
  await modal().getByRole('button', { name: 'Start', exact: true }).click(); await page.waitForTimeout(2200);
  await refresh();
  check('Focus timer starts from a session and keeps running after refresh', /00:0[2-9]/.test(await text('.dock .clock')));
  await page.getByRole('button', { name: 'Open focus timer', exact: true }).click();
  await modal().getByRole('button', { name: 'Pause', exact: true }).click();
  const p1 = await text('[data-testid=timer-clock]'); await page.waitForTimeout(1300);
  check('Pausing the timer stops the clock', p1 === (await text('[data-testid=timer-clock]')));
  await modal().getByRole('button', { name: 'Resume', exact: true }).click();
  await modal().getByRole('button', { name: 'Stop and save', exact: true }).click(); await page.waitForTimeout(250);
  check('Stopping the timer saves the time', (await modal().innerText()).includes('Saved'));
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  check('No timer page in the navigation (timer is optional, inside a session)', (await page.locator('nav a', { hasText: /timer/i }).count()) === 0);

  // Weekly schedule (weekday / weekend)
  await page.getByRole('tab', { name: 'Weekly schedule', exact: true }).click();
  await page.getByRole('button', { name: 'Add block', exact: true }).click();
  await modal().getByRole('button', { name: 'Weekdays', exact: true }).click();
  await modal().getByLabel('Subject').selectOption({ label: 'Control Systems' });
  await modal().getByLabel('Start').fill('07:00'); await modal().getByLabel('End').fill('09:00');
  await modal().getByRole('button', { name: 'Save', exact: true }).click(); await page.waitForTimeout(200);
  check('A: weekday schedule saved for Mon–Fri only', (await tid('template-1').innerText()).includes('Control Systems') && (await tid('template-5').innerText()).includes('Control Systems') && !(await tid('template-6').innerText()).includes('Control Systems'));
  await page.getByLabel('Copy from day').selectOption('1');
  await page.getByRole('button', { name: 'To weekend', exact: true }).click(); await confirmOk();
  check('A: weekend schedule can be set separately (copy Monday to the weekend)', (await tid('template-6').innerText()).includes('Control Systems') && (await tid('template-0').innerText()).includes('Control Systems'));
  await page.getByRole('tab', { name: 'Week', exact: true }).click();
  check('A: weekly view shows the week’s sessions', (await page.locator('.week').innerText()).includes('Root locus'));

  // Targets (daily / weekly / monthly)
  await page.getByRole('tab', { name: 'Targets', exact: true }).click();
  await page.getByRole('button', { name: 'Repeating target', exact: true }).click();
  await modal().getByLabel('Target type').selectOption('questions');
  await modal().getByLabel('Amount').fill('20');
  await modal().getByRole('button', { name: 'Save target', exact: true }).click(); await page.waitForTimeout(200);
  check('Daily question target can be set', (await text('[data-testid=target-questions]')).includes('Planned 20'));
  await page.getByRole('button', { name: 'Edit', exact: true }).last().click();
  await modal().getByLabel('Amount').fill('25');
  await modal().getByRole('button', { name: 'Save target', exact: true }).click(); await page.waitForTimeout(200);
  check('Targets are editable', (await text('[data-testid=target-questions]')).includes('Planned 25'));
  await page.getByRole('radio', { name: 'Weekly', exact: true }).click(); await page.waitForTimeout(150);
  check('Weekly targets view works', (await text('[data-testid=target-list]')).includes('Weekly targets'));
  await page.getByRole('radio', { name: 'Monthly', exact: true }).click(); await page.waitForTimeout(150);
  check('Monthly targets view works', (await text('[data-testid=target-list]')).includes('Monthly targets'));

  // ═════════ Journey B: syllabus progress + a note ═════════
  section('Journey B — Syllabus');
  await go('/syllabus');
  check('All 8 EC sections + General Aptitude are present', (await page.locator('.tree-subject').count()) === 9);
  await page.getByRole('button', { name: /^Networks, Signals and Systems ·/ }).click();
  await page.getByRole('button', { name: /^Systems ·/ }).click();
  await page.getByLabel('Status of Z-transform').selectOption({ label: 'Mastered' });
  await page.getByLabel('Status of Laplace transform').selectOption({ label: 'PYQs completed' });
  await page.waitForTimeout(200);
  check('B: topic progress updates the subject bar', (await text('[data-testid=subject-pct-nss]')) === '8%', await text('[data-testid=subject-pct-nss]'));
  await page.getByRole('button', { name: 'Open Z-transform', exact: true }).click();
  await modal().getByRole('tab', { name: 'Notes & formulas', exact: true }).click();
  await modal().getByRole('button', { name: 'Add note', exact: true }).click();
  await modal().getByLabel('Title', { exact: true }).fill('ROC rules');
  await modal().getByLabel('Notes', { exact: true }).fill('ROC never contains poles; $|z| > a$ for right-sided.');
  await modal().getByRole('button', { name: 'Save note', exact: true }).click(); await page.waitForTimeout(200);
  check('B: a note is added inside the topic', (await modal().locator('[data-testid=note-item]').count()) === 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  await refresh();
  check('B: progress is still there after refresh', (await text('[data-testid=subject-pct-nss]')) === '8%' && (await text('[data-testid=syl-completion]')).includes('2 of'));
  await page.getByRole('button', { name: 'Notes and formulas for Networks, Signals and Systems', exact: true }).click();
  check('B: the note is kept after refresh and shows under its subject', (await modal().locator('[data-testid=note-item]', { hasText: 'ROC rules' }).count()) === 1 && (await modal().locator('.katex').count()) >= 1);
  await modal().getByRole('button', { name: 'Add formula', exact: true }).click();
  await modal().getByLabel('Name', { exact: true }).fill('Final value theorem');
  await modal().getByLabel('Formula (LaTeX)').fill('\\lim_{t\\to\\infty} f(t) = \\lim_{s\\to 0} sF(s)');
  await modal().getByRole('button', { name: 'Save formula', exact: true }).click(); await page.waitForTimeout(200);
  check('Formulas are kept inside a subject and shown as equations', (await modal().locator('[data-testid=formula-item] .katex').count()) === 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  await page.getByLabel('Search').fill('nyquist'); await page.waitForTimeout(200);
  check('Syllabus search works', (await page.locator('[data-testid^=topic-]').count()) === 1);
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
  await page.getByLabel('Subject').selectOption({ label: 'Control Systems' });
  await page.getByLabel('Chapter').selectOption({ label: 'Stability' }); await page.waitForTimeout(150);
  check('Subject and chapter filters work', (await page.locator('[data-testid^=topic-]').count()) === 3);
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
  await page.getByRole('button', { name: 'Add or edit topics', exact: true }).click();
  await page.getByRole('button', { name: /^Engineering Mathematics ·/ }).click();
  await page.getByRole('button', { name: /^Calculus ·/ }).click();
  await page.getByRole('button', { name: 'Add topic to Calculus', exact: true }).click();
  await modal().getByLabel('Name of the new topic').fill('Leibniz rule');
  await tid('ask-ok').click(); await page.waitForTimeout(150);
  check('A custom topic can be added', (await page.locator('[data-testid^=topic-]', { hasText: 'Leibniz rule' }).count()) === 1);
  await page.getByRole('button', { name: 'Delete Leibniz rule', exact: true }).click(); await confirmOk();
  check('…and deleted', (await page.locator('[data-testid^=topic-]', { hasText: 'Leibniz rule' }).count()) === 0);
  await page.getByRole('button', { name: 'Done editing', exact: true }).click();
  await go('/');
  await page.getByRole('button', { name: 'Update topic', exact: true }).click();
  check('Dashboard “Update topic” opens the topic picker', (await modal().innerText()).includes('Update a topic'));
  await page.keyboard.press('Escape');

  // ═════════ Journey C: practice ═════════
  section('Journey C — Practice & PYQs');
  await go('/practice');
  await page.getByRole('button', { name: 'Log questions', exact: true }).click();
  await modal().getByLabel('Subject').selectOption({ label: 'Control Systems' });
  await modal().getByLabel('Attempted', { exact: true }).fill('5');
  await modal().getByLabel('Correct', { exact: true }).fill('6');
  check('Invalid counts are rejected (correct > attempted)', await modal().getByRole('button', { name: 'Save', exact: true }).isDisabled());
  await modal().getByLabel('Attempted', { exact: true }).fill('10');
  await modal().getByLabel('Correct', { exact: true }).fill('7');
  await modal().getByLabel('Incorrect', { exact: true }).fill('3');
  await modal().getByLabel('Time taken (minutes)').fill('20');
  await modal().getByText('After saving, note a mistake from this practice').click();
  await modal().getByRole('button', { name: 'Save', exact: true }).click(); await page.waitForTimeout(250);
  check('C: questions are logged and accuracy is calculated', (await text('[data-testid=q-total]')).includes('10') && (await text('[data-testid=q-accuracy]')).includes('70%'));
  check('A mistake can be noted straight after logging practice', (await modal().innerText()).includes('Add a mistake'));
  await modal().getByLabel('What went wrong?').fill('Forgot the angle condition');
  await modal().getByRole('button', { name: 'Save mistake', exact: true }).click(); await page.waitForTimeout(150);
  await page.getByRole('button', { name: 'Edit record', exact: true }).first().click();
  await modal().getByLabel('Correct', { exact: true }).fill('8');
  await modal().getByLabel('Incorrect', { exact: true }).fill('2');
  await modal().getByRole('button', { name: 'Save', exact: true }).click(); await page.waitForTimeout(200);
  check('C: a practice record can be edited (accuracy updates)', (await text('[data-testid=q-accuracy]')).includes('80%') && (await text('[data-testid=q-total]')).includes('10'));
  await page.getByRole('button', { name: 'Log questions', exact: true }).click();
  await modal().getByLabel('Subject').selectOption({ label: 'Engineering Mathematics' });
  await modal().getByLabel(/^Type/).selectOption('pyq');
  await modal().getByLabel('PYQ year', { exact: true }).fill('2024');
  await modal().getByLabel('Attempted', { exact: true }).fill('6');
  await modal().getByLabel('Correct', { exact: true }).fill('5');
  await modal().getByLabel('Incorrect', { exact: true }).fill('1');
  await modal().getByRole('button', { name: 'Save', exact: true }).click(); await page.waitForTimeout(200);
  check('PYQs are logged in the same place, with their year', (await text('[data-testid=pyq-total]')).includes('6'));
  await page.getByLabel('PYQ year').selectOption('2024'); await page.waitForTimeout(150);
  const filtered = await page.locator('table tbody tr').count();
  check('Filter by year works', filtered === 1, `${filtered} rows`);
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click(); await page.waitForTimeout(100);
  await page.getByRole('tab', { name: 'PYQs by year', exact: true }).click();
  check('PYQs by year view', (await page.locator('main').innerText()).includes('2024'));
  await page.getByRole('tab', { name: /^Mistakes/ }).click();
  check('Mistake history lists the mistake', (await page.locator('[data-testid=mistake-item]').count()) === 1 && (await text('[data-testid=mistake-item]')).includes('angle condition'));
  await page.getByLabel('Subject').selectOption({ label: 'Digital Circuits' }); await page.waitForTimeout(100);
  check('Mistake history filters by subject', (await page.locator('[data-testid=mistake-item]').count()) === 0);
  await page.getByLabel('Subject').selectOption({ label: 'Control Systems' }); await page.waitForTimeout(100);
  await page.getByLabel('Mistake status').selectOption('resolved'); await page.waitForTimeout(100);
  check('A mistake can be marked resolved', (await page.getByLabel('Mistake status').inputValue()) === 'resolved');
  await page.getByRole('tab', { name: 'Practice records', exact: true }).click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV', exact: true }).click()]);
  const csv = readFileSync(await dl.path(), 'utf8');
  check('Practice exports to CSV', csv.includes('Control Systems') && csv.split('\n').length >= 3);
  const csvFile = `${SHOTS}/import.csv`;
  writeFileSync(csvFile, 'date,subject,chapter,topic,type,difficulty,attempted,correct,incorrect,time_min\n' + `${TODAY},Digital Circuits,Sequential Circuits,Counters,numerical,easy,8,6,2,15\n` + `${TODAY},Nonexistent Subject,,,mixed,easy,5,5,0,5\n`);
  await page.locator('input[type=file]').setInputFiles(csvFile); await page.waitForTimeout(300);
  const rep = await page.locator('.alert').first().innerText();
  check('Practice imports from CSV (bad rows are reported, not guessed)', rep.includes('Imported 1 record') && rep.includes('not found'), rep.slice(0, 80));
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await go('/progress');
  check('C: My Progress uses the practice records', (await text('[data-testid=an-questions]')).includes('24'));
  await page.getByRole('tab', { name: 'Subjects', exact: true }).click();
  check('C: subject performance shows Control Systems at 80%', /Control Systems[\s\S]*80%/.test(await page.locator('main').innerText()));
  await go('/plan?tab=targets');
  check('Logged questions count toward today’s target', (await text('[data-testid=actual-questions]')) === '24');

  // ═════════ Journey D: revision ═════════
  section('Journey D — Revision');
  await go('/revision');
  check('Completing topics scheduled their first revision', (await page.getByRole('tab', { name: /Upcoming \(2\)/ }).count()) === 1);
  await page.getByRole('button', { name: 'Add revision', exact: true }).click();
  await modal().getByLabel('Subject').selectOption({ label: 'Control Systems' });
  await modal().getByLabel('Chapter').selectOption({ label: 'Stability' });
  await modal().getByLabel('Topic').selectOption({ label: 'Root locus' });
  await modal().getByRole('button', { name: 'Add', exact: true }).click(); await page.waitForTimeout(150);
  check('D: add a revision for today', (await text('[data-testid=rev-today]')).includes('1'));
  await page.locator('[data-testid=rev-item]').first().getByRole('button', { name: 'Move', exact: true }).click();
  await modal().getByLabel('New date').fill(plus(3));
  await modal().getByRole('button', { name: 'Move', exact: true }).click(); await page.waitForTimeout(150);
  check('D: change a revision’s date', (await text('[data-testid=rev-today]')).includes('0') && (await page.getByRole('tab', { name: /Upcoming \(3\)/ }).count()) === 1);
  await page.getByRole('tab', { name: /Upcoming/ }).click();
  await page.locator('[data-testid=rev-item]', { hasText: 'Root locus' }).getByRole('button', { name: 'Move', exact: true }).click();
  await modal().getByRole('button', { name: 'Today', exact: true }).click();
  await modal().getByRole('button', { name: 'Move', exact: true }).click(); await page.waitForTimeout(150);
  await page.getByRole('tab', { name: /Today/ }).click();
  await page.locator('[data-testid=rev-item]').first().getByRole('button', { name: 'Done', exact: true }).click();
  await modal().getByLabel('Accuracy').fill('40'); await page.waitForTimeout(100);
  check('A weak revision suggests revising sooner', (await modal().innerText()).includes('revising a little sooner'));
  await tid('rev-save').click(); await page.waitForTimeout(150);
  check('D: complete a revision (next one planned)', (await page.getByRole('tab', { name: /Completed \(1\)/ }).count()) === 1 && (await page.getByRole('tab', { name: /Upcoming \(3\)/ }).count()) === 1);
  await refresh();
  check('D: revision state kept after refresh', (await page.getByRole('tab', { name: /Completed \(1\)/ }).count()) === 1);
  await go('/');
  await page.getByRole('button', { name: 'Add revision', exact: true }).click(); await page.waitForTimeout(300);
  check('Dashboard “Add revision” opens the add-revision form', page.url().includes('/revision') && (await modal().innerText()).includes('Add a revision'));
  await page.keyboard.press('Escape');

  // ═════════ Journey E: mock test ═════════
  section('Journey E — Mock test');
  await go('/mocks');
  await page.getByRole('button', { name: 'Open question bank', exact: true }).click();
  const addQ = async (type, marks, qtext, opts, correct, nat) => {
    await page.getByRole('button', { name: 'Add question', exact: true }).click();
    await modal().getByLabel('Subject').selectOption({ label: 'Engineering Mathematics' });
    await modal().getByRole('radio', { name: type, exact: true }).click();
    await modal().getByRole('radio', { name: marks === 2 ? '2 marks' : '1 mark' }).click();
    await modal().getByLabel('Question text').fill(qtext);
    if (type === 'NAT') { await modal().getByLabel('NAT answer').fill(String(nat[0])); await modal().getByLabel(/Upper limit/).fill(String(nat[1])); }
    else {
      for (let i = 0; i < 4; i++) await modal().getByLabel(`Option ${'ABCD'[i]}`, { exact: true }).fill(opts[i]);
      for (const c of correct) await modal().getByLabel(`Option ${'ABCD'[c]} is correct`).check();
    }
    await modal().getByRole('button', { name: 'Save question', exact: true }).click(); await page.waitForTimeout(150);
  };
  await addQ('MCQ', 1, 'Rank of the $3\\times3$ identity matrix is', ['3', '1', '0', '2'], [0]);
  await addQ('MSQ', 2, 'Which are eigenvalues of diag(1, 2)?', ['1', '0', '2', '3'], [0, 2]);
  await addQ('NAT', 1, 'Value of $\\int_0^1 5x\\,dx$', [], [], [2.5, 2.6]);
  check('Questions can be added to the bank (with maths)', (await page.locator('[data-testid=bank-item]').count()) === 3 && (await page.locator('[data-testid=bank-item] .katex').count()) >= 2);
  await page.getByRole('tab', { name: 'Take a test', exact: true }).click();
  await page.getByLabel('Test type').selectOption('subject');
  await page.getByLabel('Subject').selectOption({ label: 'Engineering Mathematics' });
  await tid('start-test').click(); await page.waitForTimeout(600);
  const t1 = await text('[data-testid=exam-timer]'); await page.waitForTimeout(1600);
  check('E: the timer starts and counts down', /\d\d:\d\d/.test(t1) && t1 !== (await text('[data-testid=exam-timer]')));
  const answerCurrent = async () => {
    const q = await text('[data-testid=question-text]');
    if (q.includes('identity')) await tid('option-1').click(); // wrong on purpose (−1/3)
    else if (q.includes('eigenvalues')) { await tid('option-0').click(); await tid('option-2').click(); }
    else await page.getByLabel('Numerical answer').fill('2.55');
  };
  await answerCurrent(); await tid('save-next').click(); await page.waitForTimeout(150);
  await refresh();
  check('E: answers are saved (and survive a refresh)', (await page.locator('.palette .pal.ans').count()) === 1);
  await answerCurrent(); await page.getByRole('button', { name: 'Mark for review & Next', exact: true }).click(); await page.waitForTimeout(150);
  check('E: mark for review', (await page.locator('.palette .pal.ansmarked').count()) === 1);
  await page.getByRole('button', { name: 'Previous', exact: true }).click(); await page.waitForTimeout(100);
  await page.getByRole('button', { name: 'Next', exact: true }).click(); await page.waitForTimeout(100);
  await page.locator('.palette .pal').first().click(); await page.waitForTimeout(100);
  check('E: move between questions (previous, next, palette)', (await text('[data-testid=question-text]')).length > 0);
  await page.locator('.palette .pal').last().click(); await page.waitForTimeout(100);
  await answerCurrent(); await tid('save-next').click(); await page.waitForTimeout(150);
  await tid('submit-test').click();
  check('E: submitting asks for confirmation', (await modal().innerText()).includes('Submit the test?'));
  await tid('confirm-submit').click(); await page.waitForTimeout(600);
  const score = await text('[data-testid=result-score]');
  check('E: GATE marking — MCQ −1/3, MSQ +2 exact, NAT range +1 → 2.67 / 4', score.includes('2.67 / 4'), score);
  check('E: analysis shows correct / incorrect / unattempted', (await text('[data-testid=result-correct]')).includes('2') && (await text('[data-testid=result-incorrect]')).includes('1') && (await text('[data-testid=result-unattempted]')).includes('0'));
  await page.getByRole('radio', { name: /Wrong/ }).click();
  await page.getByRole('button', { name: 'Add to mistakes', exact: true }).click();
  await modal().getByLabel('What went wrong?').fill('Thought the identity matrix had rank 1');
  await modal().getByRole('button', { name: 'Save mistake', exact: true }).click(); await page.waitForTimeout(150);
  await go('/practice?tab=mistakes');
  check('A mistake can be recorded while reviewing a mock', (await page.locator('[data-testid=mistake-item]', { hasText: 'identity matrix' }).count()) === 1);
  await go('/');
  check('Dashboard shows the recent mock result', (await text('[data-testid=dash-performance]')).includes('2.67'));
  await page.getByRole('button', { name: 'Record mock result', exact: true }).click();
  await modal().getByLabel('Test name').fill('Coaching full mock 1');
  await modal().getByLabel('Your score').fill('148');
  check('A score above the maximum is rejected', await modal().getByRole('button', { name: 'Save result', exact: true }).isDisabled());
  await modal().getByLabel('Your score').fill('48.33');
  await modal().getByRole('button', { name: 'Save result', exact: true }).click(); await page.waitForTimeout(150);
  await go('/mocks'); await page.getByRole('tab', { name: 'Results & history', exact: true }).click();
  const hist = await page.locator('table').innerText();
  check('Mock history lists app and outside results', hist.includes('Coaching full mock 1') && hist.includes('Engineering Mathematics'));
  await page.getByRole('tab', { name: /Question bank/ }).click();
  await tid('add-samples').click(); await page.waitForTimeout(200);
  check('Labelled sample questions can be added', (await page.locator('[data-testid=bank-item]', { hasText: 'Sample' }).count()) === 18);
  await page.getByRole('tab', { name: 'Take a test', exact: true }).click();
  await tid('start-test').click(); await confirmOk(); await page.waitForTimeout(500);
  check('A full mock is built section by section from the bank', (await page.locator('.palette .pal').count()) >= 18);
  await tid('submit-test').click(); await tid('confirm-submit').click(); await page.waitForTimeout(500);
  check('An unanswered paper scores 0 (no marks invented)', (await text('[data-testid=result-score]')).startsWith('Score 0 /'));
  await go('/mocks'); await page.getByRole('tab', { name: /Question bank/ }).click();
  await page.getByRole('button', { name: 'Remove sample questions', exact: true }).click(); await confirmOk();
  check('Sample questions can be removed in one click', (await page.locator('[data-testid=bank-item]', { hasText: 'Sample' }).count()) === 0 && (await page.locator('[data-testid=bank-item]').count()) === 3);

  // ═════════ Journey F: settings ═════════
  section('Journey F — Settings');
  await go('/settings');
  const msBefore = await text('[data-testid=milestone-row]');
  await page.getByLabel('Target exam date').fill('2028-03-01');
  await page.getByLabel('Study hours per day').fill('5');
  await page.getByLabel('Examination year').fill('2029');
  await tid('save-exam').click(); await page.waitForTimeout(200);
  await page.getByRole('tab', { name: 'Appearance', exact: true }).click();
  await page.getByRole('radio', { name: 'Dark', exact: true }).click(); await page.waitForTimeout(200);
  await refresh();
  check('F: dark theme kept after refresh', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark');
  await go('/settings');
  check('F: exam date, hours and year kept after refresh', (await page.getByLabel('Target exam date').inputValue()) === '2028-03-01' && (await page.getByLabel('Study hours per day').inputValue()) === '5' && (await page.getByLabel('Examination year').inputValue()) === '2029');
  const msAfter = await text('[data-testid=milestone-row]');
  check('F: changing the exam date moves future milestones', msBefore !== msAfter, `${msBefore} → ${msAfter}`);
  await go('/');
  const hero2 = await text('[data-testid=countdown]');
  check('F: countdown and hours follow the new settings', (await text('[data-testid=days-left]')) === String(daysBetween(TODAY, '2028-03-01')) && hero2.includes('5h a day'));
  await go('/settings');
  await page.getByLabel('Examination year').fill('2028');
  await page.getByLabel('Official exam date').fill('2028-02-06');
  await tid('save-exam').click(); await page.waitForTimeout(200);
  await go('/');
  check('Official date, once added, drives the countdown', (await text('[data-testid=countdown]')).includes('Official exam date: 6 Feb 2028'));
  await go('/settings');
  await page.getByLabel('Study hours per day').fill('30');
  check('Study hours above 24 are capped at 24', (await page.getByLabel('Study hours per day').inputValue()) === '24');
  await page.getByLabel('Examination year').fill('1999');
  check('An invalid exam year can’t be saved', await tid('save-exam').isDisabled());
  await page.getByRole('button', { name: 'Undo changes', exact: true }).click();
  await page.getByRole('tab', { name: 'Appearance', exact: true }).click();
  await page.getByRole('radio', { name: 'Light', exact: true }).click(); await page.waitForTimeout(100);

  // Built-in syllabi
  await page.getByRole('tab', { name: 'Syllabus', exact: true }).click();
  await page.getByLabel('Built-in syllabus').selectOption('IN');
  await page.getByRole('button', { name: 'Use this syllabus', exact: true }).click(); await confirmOk(); await page.waitForTimeout(300);
  await go('/syllabus');
  check('The paper can be switched to another built-in syllabus', (await page.locator('main').innerText()).includes('Instrumentation'));
  await go('/settings?tab=syllabus');
  await page.getByLabel('Built-in syllabus').selectOption('EC');
  await page.getByRole('button', { name: 'Use this syllabus', exact: true }).click(); await confirmOk(); await page.waitForTimeout(300);
  await go('/syllabus');
  check('…and back to EC with earlier topic progress kept', (await text('[data-testid=subject-pct-nss]')) === '8%');

  // Multiple exam cycles (inside Settings)
  const done2028 = (await text('[data-testid=syl-completion]')).match(/(\d+) of/)[1];
  await go('/settings?tab=cycles');
  await page.getByRole('button', { name: 'New cycle', exact: true }).click();
  await modal().getByLabel('New cycle target date').fill('2029-02-04');
  await tid('create-cycle').click(); await page.waitForTimeout(400);
  await go('/');
  check('Exam cycles are managed in Settings (GATE 2029 EC created and active)', (await text('[data-testid=countdown]')).includes('GATE 2029 EC'));
  await go('/practice');
  check('The new cycle has its own empty practice records', (await text('[data-testid=q-total]')).startsWith('Questions 0'));
  await go('/syllabus');
  check('Topic progress is carried forward, not invented', (await text('[data-testid=syl-completion]')).includes(`${done2028} of`));
  await page.locator('.sidebar select').selectOption({ label: 'GATE 2028 EC' }); await page.waitForTimeout(300);
  await go('/practice');
  check('Switching back shows the 2028 records', (await text('[data-testid=q-total]')).includes('24'));

  // ═════════ Data safety: backup, restore, erase, migration ═════════
  section('Data safety');
  const keys = await page.evaluate(async () => new Promise((res) => { const r = indexedDB.open('gate-prep-tracker'); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').getAllKeys(); g.onsuccess = () => res(g.result); }; }));
  check('Data is stored on the device in IndexedDB, one key per collection', ['cycles', 'progress', 'sessions', 'questionLogs', 'revisions', 'notes', 'formulas', 'errors'].every((k) => keys.includes(k)), keys.join(','));
  await go('/settings?tab=data');
  const [bk] = await Promise.all([page.waitForEvent('download'), tid('backup').click()]);
  backupPath = await bk.path();
  const json = JSON.parse(readFileSync(backupPath, 'utf8'));
  check('JSON backup contains everything', json.app === 'gate-prep-tracker' && json.data.cycles.length === 2 && json.data.questionLogs.length === 3 && json.data.notes.length === 1 && json.data.formulas.length === 1 && json.data.errors.length === 2);
  // An older backup with the removed planning modes still loads, without losing anything
  const old = JSON.parse(JSON.stringify(json));
  old.data.cycles = old.data.cycles.map((c) => ({ ...c, planningMode: 'auto', planningPreference: 'balanced', autoTimetable: true }));
  const oldPath = `${SHOTS}/old-backup.json`; writeFileSync(oldPath, JSON.stringify(old));
  await page.getByRole('button', { name: 'Erase all data', exact: true }).click(); await confirmOk(); await confirmOk(); await page.waitForTimeout(400);
  await go('/practice');
  check('Erase all data asks twice and clears records', (await text('[data-testid=q-total]')).startsWith('Questions 0'));
  await go('/settings?tab=data');
  await tid('restore-input').setInputFiles(oldPath); await page.waitForTimeout(300);
  await tid('restore-confirm').click(); await page.waitForTimeout(400);
  await refresh();
  const cyclesNow = await page.evaluate(async () => new Promise((res) => { const r = indexedDB.open('gate-prep-tracker'); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('cycles'); g.onsuccess = () => res(g.result); }; }));
  check('An older backup is migrated to manual planning', cyclesNow.every((c) => c.planningMode === 'manual' && c.autoTimetable === false));
  await go('/practice');
  check('Restoring brings every record back (after refresh too)', (await text('[data-testid=q-total]')).includes('24'));
  await go('/syllabus');
  check('…including topic progress', (await text('[data-testid=subject-pct-nss]')) === '8%');
  await go('/plan');
  check('…and the study plan', (await rows('Root locus').count()) === 1);

  // ═════════ Layout and button audit at 7 widths ═════════
  section('Layout, buttons and dialogs at every width');
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: w < 800 ? 780 : 900 });
    const overflow = []; const btnIssues = []; let buttons = 0;
    for (const r of AUDIT_ROUTES) {
      await go(r);
      const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (o > 1) overflow.push(`${r} (+${o}px)`);
      const a = await auditButtons(page);
      buttons += a.count;
      btnIssues.push(...a.bad.map((b) => `${r}: ${b}`));
      if (['/', '/plan', '/syllabus', '/practice', '/mocks', '/progress'].includes(r) && [360, 768, 1440].includes(w)) await page.screenshot({ path: `${SHOTS}/${w}-${r.replace(/\W+/g, '') || 'dashboard'}.png` });
    }
    check(`${w}px: every page fits with no sideways scrolling`, overflow.length === 0, overflow.join(', '));
    check(`${w}px: all ${buttons} buttons and fields are named, big enough and on-screen`, btnIssues.length === 0, btnIssues.slice(0, 4).join(' | '));
    const dialogs = [];
    await go('/plan'); await page.getByRole('button', { name: 'Add study session', exact: true }).click(); await page.waitForTimeout(200);
    dialogs.push(['session', await modalFits(page, '[data-testid=session-save]')]); await page.keyboard.press('Escape');
    await rows('Root locus').getByRole('button', { name: 'Update', exact: true }).click(); await page.waitForTimeout(200);
    dialogs.push(['complete', await modalFits(page, '[data-testid=complete-save]')]); await page.keyboard.press('Escape');
    await go('/practice'); await page.getByRole('button', { name: 'Log questions', exact: true }).click(); await page.waitForTimeout(200);
    dialogs.push(['log', await modalFits(page, '.modal-foot .btn.primary')]); await page.keyboard.press('Escape');
    await go('/syllabus'); await page.getByRole('button', { name: 'Notes and formulas for Control Systems', exact: true }).click(); await page.waitForTimeout(200);
    dialogs.push(['notes', await modalFits(page, '.modal-head button')]); await page.keyboard.press('Escape');
    await go('/'); await page.getByRole('button', { name: 'Record mock result', exact: true }).click(); await page.waitForTimeout(200);
    dialogs.push(['mock result', await modalFits(page, '.modal-foot .btn.primary')]); await page.keyboard.press('Escape');
    const bad = dialogs.filter(([, e]) => e);
    check(`${w}px: dialogs fit the screen and their buttons can be reached`, bad.length === 0, bad.map(([k, e]) => `${k}: ${e}`).join(' | '));
  }
  await page.setViewportSize({ width: 360, height: 740 });
  await go('/');
  const bottom = (await page.locator('nav[aria-label="Quick navigation"]').innerText()).replace(/\s+/g, ' ');
  check('Phones get a bottom bar with Home, Plan, Syllabus, Practice and More', ['Home', 'Plan', 'Syllabus', 'Practice', 'More'].every((t) => bottom.includes(t)), bottom);
  await page.getByRole('button', { name: 'More sections', exact: true }).click(); await page.waitForTimeout(150);
  const more = await modal().innerText();
  check('“More” reaches all 7 sections and Settings', [...SECTIONS.map((s) => s[1]), 'Settings'].every((t) => more.includes(t)), more.replace(/\s+/g, ' '));
  await modal().getByRole('link', { name: /Mock Tests/ }).click(); await page.waitForTimeout(250);
  check('Tapping a section in “More” opens it', page.url().includes('#/mocks'));
  await page.getByRole('link', { name: 'Settings', exact: true }).first().click(); await page.waitForTimeout(200);
  check('Settings icon works on phones', page.url().includes('#/settings'));
  // A short journey on a phone
  await go('/plan');
  await page.getByRole('button', { name: 'Add study session', exact: true }).click();
  await modal().getByLabel('Start time').fill('20:00'); await modal().getByLabel('End time').fill('21:00');
  await modal().getByLabel('Title (optional)').fill('Phone session');
  await tid('session-save').click(); await page.waitForTimeout(200);
  await rows('Phone session').getByRole('button', { name: 'Complete', exact: true }).click();
  await tid('complete-save').click(); await page.waitForTimeout(200);
  check('On a 360px phone a session can be added and completed', (await rows('Phone session').innerText()).includes('Completed'));
  await page.screenshot({ path: `${SHOTS}/360-plan-after.png` });
  await page.setViewportSize({ width: 1366, height: 900 });

  // ═════════ A new student: onboarding ═════════
  section('A new student');
  const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p3 = await ctx3.newPage();
  p3.on('pageerror', (e) => errors.push(e.message));
  await p3.goto(BASE + '#/'); await p3.waitForTimeout(600);
  await p3.getByRole('button', { name: 'Set up my own exam', exact: true }).click(); await p3.waitForTimeout(300);
  await p3.getByLabel('Examination year').fill('2030');
  await p3.getByLabel('Engineering paper').selectOption('EE');
  await p3.getByLabel('Examination date').fill('2030-02-02');
  check('Onboarding says the EE syllabus is built in', (await p3.locator('main').innerText()).includes('The EE syllabus is built in'));
  await p3.getByRole('button', { name: 'Next', exact: true }).click();
  await p3.getByRole('radio', { name: /Repeater/ }).click();
  await p3.getByRole('button', { name: 'Next', exact: true }).click();
  await p3.getByLabel('Hours per day').fill('2.5');
  await p3.getByRole('button', { name: 'Next', exact: true }).click();
  await p3.getByLabel('Questions', { exact: true }).fill('30');
  await p3.getByRole('button', { name: 'Finish and go to dashboard', exact: true }).click(); await p3.waitForTimeout(500);
  const h3 = (await p3.getByTestId('countdown').innerText()).replace(/\s+/g, ' ');
  check('Onboarding sets up another student’s exam (GATE 2030 EE, 2.5h a day)', h3.includes('GATE 2030 EE') && h3.includes('2.5h a day') && h3.includes('2 Feb 2030'), h3.slice(0, 120));
  await p3.goto(BASE + '#/syllabus'); await p3.waitForTimeout(400);
  const eeSyl = await p3.locator('main').innerText();
  check('Another paper gets its own syllabus (never the EC one)', eeSyl.includes('Power Systems') && eeSyl.includes('General Aptitude') && !eeSyl.includes('Analog Circuits'));
  await p3.goto(BASE + '#/plan?tab=targets'); await p3.waitForTimeout(300);
  check('Onboarding daily targets are applied', (await p3.getByTestId('target-questions').innerText()).includes('Planned 30'));
  await p3.goto(BASE + '#/plan'); await p3.waitForTimeout(300);
  check('A new student’s plan starts empty (no suggested sessions)', (await p3.locator('[data-testid=session-row]').count()) === 0);
  await ctx3.close();

  // ═════════ Auto-submit when time runs out (fake clock) ═════════
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', (e) => errors.push(e.message));
  await p2.clock.install();
  await p2.goto(BASE + '#/settings?tab=data'); await p2.waitForTimeout(500);
  await p2.getByTestId('restore-input').setInputFiles(backupPath); await p2.waitForTimeout(300);
  await p2.getByTestId('restore-confirm').click(); await p2.waitForTimeout(300);
  await p2.goto(BASE + '#/mocks'); await p2.waitForTimeout(400);
  await p2.getByLabel('Test type').selectOption('custom');
  await p2.locator('.check input').first().check();
  await p2.getByLabel('Duration').fill('1');
  await p2.getByTestId('start-test').click(); await p2.waitForTimeout(400);
  await p2.clock.fastForward('01:05'); await p2.waitForTimeout(800);
  check('E: a test submits itself when time runs out', p2.url().includes('/mocks/result/') && (await p2.locator('main').innerText()).includes('automatically'));
  await ctx2.close();

  // ═════════ Works offline after the first visit ═════════
  const ctx4 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p4 = await ctx4.newPage();
  await p4.goto(BASE + '#/'); await p4.waitForTimeout(800);
  await p4.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise((r) => setTimeout(r, 800))));
  await p4.reload(); await p4.waitForTimeout(800);
  await ctx4.setOffline(true);
  await p4.reload().catch(() => {});
  const offlineOk = await p4.getByText('days to go').first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
  check('The app opens with no internet connection (after the first visit)', offlineOk);
  await p4.goto(BASE + '#/syllabus'); await p4.waitForTimeout(600);
  check('…and its pages work offline too', (await p4.locator('.tree-subject').count()) === 9);
  await ctx4.close();

  check('No errors in the browser console', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  console.error(e);
  check('Test run completed without crashing', false, String(e).slice(0, 300));
} finally {
  await browser.close();
  server.kill();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);

/** Opening the app on a new day runs the daily step; simulate it with a reload. */
async function runDailyAgain(page) { await page.reload(); await page.waitForTimeout(600); }
