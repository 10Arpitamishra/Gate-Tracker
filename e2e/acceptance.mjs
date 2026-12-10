/**
 * Browser acceptance tests against the production build (Chrome/Chromium).
 *
 *   npm run build && npm run test:e2e
 *
 * Set CHROME_PATH if Chrome isn't at /usr/bin/google-chrome. Screenshots go to e2e/screenshots/.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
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
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${String(n).padStart(2)}. ${name}${detail ? ` — ${detail}` : ''}`);
};
const pad = (x) => String(x).padStart(2, '0');
const ds = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const plus = (k) => { const d = new Date(); d.setDate(d.getDate() + k); return ds(d); };
const TODAY = plus(0);
const daysBetween = (a, b) => Math.round((Date.UTC(...b.split('-').map((x, i) => (i === 1 ? x - 1 : +x))) - Date.UTC(...a.split('-').map((x, i) => (i === 1 ? x - 1 : +x)))) / 86400000);

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const errors = [];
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

  // ───────── Phase 1: profile, dashboard, syllabus, persistence ─────────
  await go('/');
  const hero = await text('[data-testid=countdown]');
  check('Preconfigured GATE 2028 EC profile is shown', hero.includes('GATE 2028 EC'));
  check('Target date is 1 Feb 2028 (labelled as your target, not official)', hero.includes('Your target date: 1 Feb 2028') && hero.includes('Official date not added yet'));
  check('Countdown is calculated from the date', (await text('[data-testid=days-left]')) === String(daysBetween(TODAY, '2028-02-01')));
  check('Six study hours a day', hero.includes('6h a day'));
  check('No onboarding questions on first open', !page.url().includes('welcome'));
  check('Nothing is planned automatically (manual mode)', (await text('[data-testid=today-schedule]')).includes('Nothing planned for today'));
  await go('/settings');
  check('Planning preference is Custom', (await page.locator('select').filter({ hasText: 'Custom — I create my own timetable' }).inputValue()) === 'custom');
  check('Planning mode is Manual', (await page.getByRole('radio', { name: 'Manual', exact: true }).getAttribute('aria-checked')) === 'true');

  await go('/syllabus');
  const subjects = await page.locator('[data-testid^=subject-]').filter({ hasNot: page.locator('[data-testid^=subject-pct]') }).count();
  check('All 8 EC sections + General Aptitude are present', (await page.locator('.tree-subject').count()) === 9, `${subjects}`);
  await page.getByRole('button', { name: /^Networks, Signals and Systems ·/ }).click();
  await page.getByRole('button', { name: /^Systems ·/ }).click();
  await page.getByLabel('Status of Z-transform').selectOption({ label: 'Mastered' });
  await page.getByLabel('Status of Laplace transform').selectOption({ label: 'PYQs completed' });
  await page.waitForTimeout(200);
  const nssPct = await text('[data-testid=subject-pct-nss]');
  check('Topic progress updates the subject bar', nssPct === '8%', nssPct);
  await page.reload(); await page.waitForTimeout(700);
  check('Progress is still there after refresh', (await text('[data-testid=subject-pct-nss]')) === '8%' && (await text('[data-testid=syl-completion]')).includes('2 of'));
  await page.getByRole('button', { name: 'Add or edit topics', exact: true }).click();
  await page.getByRole('button', { name: /^Networks, Signals and Systems ·/ }).click();
  await page.getByRole('button', { name: 'Add chapter to Networks, Signals and Systems', exact: true }).click();
  await modal().getByLabel('Name of the new chapter').fill('My extra chapter');
  await tid('ask-ok').click(); await page.waitForTimeout(200);
  check('A custom chapter can be added', (await page.locator('.tree-chapter', { hasText: 'My extra chapter' }).count()) === 1);
  await page.getByRole('button', { name: 'Delete My extra chapter', exact: true }).click(); await confirmOk();
  check('A custom chapter can be deleted', (await page.locator('.tree-chapter', { hasText: 'My extra chapter' }).count()) === 0);
  await page.getByRole('button', { name: 'Done editing', exact: true }).click();
  await page.getByLabel('Search').fill('nyquist');
  await page.waitForTimeout(200);
  check('Filtering topics works', (await page.locator('[data-testid^=topic-]').count()) === 1 && (await text('[data-testid^=topic-]')).includes('Nyquist plots'));
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
  await page.getByLabel('Subject').selectOption({ label: 'Control Systems' });
  await page.getByLabel('Chapter').selectOption({ label: 'Stability' });
  await page.waitForTimeout(150);
  check('Subject and chapter filters work', (await page.locator('[data-testid^=topic-]').count()) === 3);
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
  await page.getByRole('button', { name: 'Add or edit topics', exact: true }).click();
  await page.getByRole('button', { name: /^Engineering Mathematics ·/ }).click();
  await page.getByRole('button', { name: /^Calculus ·/ }).click();
  await page.getByRole('button', { name: 'Add topic to Calculus', exact: true }).click();
  await modal().getByLabel('Name of the new topic').fill('Leibniz rule');
  await tid('ask-ok').click(); await page.waitForTimeout(150);
  await page.getByRole('button', { name: 'Rename Leibniz rule', exact: true }).click();
  await modal().getByLabel('New name').fill('Leibniz integral rule');
  await tid('ask-ok').click(); await page.waitForTimeout(150);
  check('A custom topic can be added and renamed', (await page.locator('[data-testid^=topic-]', { hasText: 'Leibniz integral rule' }).count()) === 1);
  await page.getByRole('button', { name: 'Done editing', exact: true }).click();
  await page.getByLabel('Show only').selectOption('revision');
  check('“Revision due” filter shows nothing before anything is due', (await page.locator('.empty').count()) === 1);
  await page.getByLabel('Show only').selectOption('');

  // ───────── Phase 2: timetable ─────────
  await go('/timetable');
  await page.getByRole('tab', { name: 'My weekly timetable', exact: true }).click();
  await page.getByRole('button', { name: 'Add block', exact: true }).click();
  await modal().getByRole('button', { name: 'Weekdays', exact: true }).click();
  await modal().getByLabel('Subject').selectOption({ label: 'Control Systems' });
  await modal().locator('input[type=time]').first().fill('07:00');
  await modal().locator('input[type=time]').nth(1).fill('09:00');
  await modal().getByRole('button', { name: 'Save', exact: true }).click(); await page.waitForTimeout(200);
  check('Weekly timetable block saved for Mon–Fri', (await tid('template-1').innerText()).includes('Control Systems') && (await tid('template-5').innerText()).includes('Control Systems') && !(await tid('template-6').innerText()).includes('Control Systems'));

  await page.getByRole('tab', { name: 'Day', exact: true }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await modal().locator('input[type=time]').first().fill('18:00');
  await modal().locator('input[type=time]').nth(1).fill('19:30');
  await modal().getByLabel('Subject').selectOption({ label: 'Analog Circuits' });
  await modal().getByRole('button', { name: 'Save session', exact: true }).click(); await page.waitForTimeout(200);
  const row = page.locator('[data-testid=session-row]').filter({ hasText: 'Analog Circuits' });
  check('A study session can be added', (await row.count()) === 1);
  await row.getByRole('button', { name: 'Done', exact: true }).click(); await page.waitForTimeout(200);
  check('A session can be marked complete', (await row.innerText()).includes('Completed'));
  await go('/');
  check('Completed session time counts as study hours', (await text('[data-testid=stat-today]')).includes('1.5h'));

  await go('/timetable');
  await page.getByRole('button', { name: 'Add session', exact: true }).click();
  await modal().locator('input[type=date]').fill(plus(-2));
  await modal().locator('input[type=time]').first().fill('10:00');
  await modal().locator('input[type=time]').nth(1).fill('12:00');
  await modal().getByLabel('Title (optional)').fill('Missed Laplace practice');
  await modal().getByRole('button', { name: 'Save session', exact: true }).click(); await page.waitForTimeout(200);
  await page.getByRole('tab', { name: /Catch up/ }).click();
  check('Missed sessions are listed with pending time', (await text('[data-testid=pending-row]')).includes('Missed, 2h'));
  await page.getByRole('button', { name: 'Suggest a realistic catch-up plan', exact: true }).click(); await page.waitForTimeout(200);
  const proposals = await page.locator('label.list-item').count();
  check('Catch-up plan spreads work over several days (≤ 60 min a day)', proposals >= 2, `${proposals} sessions`);
  await page.getByRole('button', { name: 'Add to timetable', exact: true }).click(); await confirmOk();
  check('After catch-up nothing is pending', (await page.locator('[data-testid=pending-row]').count()) === 0);
  await page.getByRole('tab', { name: 'Day', exact: true }).click();
  await page.getByLabel('Date', { exact: true }).fill(plus(-2)); await page.waitForTimeout(200);
  check('The missed session is kept in history as moved', (await text('[data-testid=session-row]')).includes('Moved'));

  await page.getByLabel('Date', { exact: true }).fill(TODAY); await page.waitForTimeout(150);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await modal().locator('input[type=time]').first().fill('21:00');
  await modal().locator('input[type=time]').nth(1).fill('22:00');
  await modal().getByLabel('Title (optional)').fill('Move me');
  await modal().getByRole('button', { name: 'Save session', exact: true }).click(); await page.waitForTimeout(150);
  await page.locator('[data-testid=session-row]').filter({ hasText: 'Move me' }).getByRole('button', { name: 'Move', exact: true }).click();
  await modal().getByLabel('New date').fill(plus(1));
  await modal().getByRole('button', { name: 'Move', exact: true }).click(); await page.waitForTimeout(150);
  check('A future session can be moved to another day', (await page.locator('[data-testid=session-row]').filter({ hasText: 'Move me' }).count()) === 0);
  await page.getByRole('button', { name: 'Next day', exact: true }).click(); await page.waitForTimeout(150);
  const moved = page.locator('[data-testid=session-row]').filter({ hasText: 'Move me' });
  check('…and appears on the new day', (await moved.count()) === 1);
  await moved.getByRole('button', { name: 'Edit Move me', exact: true }).click();
  await modal().getByRole('button', { name: 'Duplicate', exact: true }).click(); await page.waitForTimeout(150);
  check('A session can be duplicated', (await page.locator('[data-testid=session-row]').filter({ hasText: 'Move me' }).count()) === 2);
  await page.locator('[data-testid=session-row]').filter({ hasText: 'Move me' }).first().getByRole('button', { name: 'Edit Move me', exact: true }).click();
  await modal().getByRole('button', { name: 'Delete', exact: true }).click(); await confirmOk();
  check('A session can be deleted', (await page.locator('[data-testid=session-row]').filter({ hasText: 'Move me' }).count()) === 1);
  await page.getByRole('tab', { name: 'Suggest a plan', exact: true }).click();
  check('Manual mode never generates a timetable', (await page.getByText('the app never creates sessions for you').count()) === 1);

  // ───────── Targets ─────────
  await go('/targets');
  await page.getByRole('button', { name: 'Repeating target', exact: true }).click();
  await modal().getByLabel('Target type').selectOption('questions');
  await modal().getByLabel('Amount').fill('20');
  await modal().getByRole('button', { name: 'Save target', exact: true }).click(); await page.waitForTimeout(200);
  check('A daily question target can be set', (await text('[data-testid=target-questions]')).includes('Planned 20'));
  await page.getByRole('button', { name: 'Edit', exact: true }).last().click();
  await modal().getByLabel('Amount').fill('25');
  await modal().getByRole('button', { name: 'Save target', exact: true }).click(); await page.waitForTimeout(200);
  check('Targets are editable', (await text('[data-testid=target-questions]')).includes('Planned 25'));

  // ───────── Practice & PYQs ─────────
  await go('/practice');
  await page.getByRole('button', { name: 'Log questions', exact: true }).click();
  await modal().getByLabel('Subject').selectOption({ label: 'Control Systems' });
  await modal().getByLabel('Attempted', { exact: true }).fill('10');
  await modal().getByLabel('Correct', { exact: true }).fill('7');
  await modal().getByLabel('Incorrect', { exact: true }).fill('3');
  await modal().getByRole('button', { name: 'Save', exact: true }).click(); await page.waitForTimeout(200);
  check('Questions can be logged and accuracy is calculated', (await text('[data-testid=q-total]')).includes('10') && (await text('[data-testid=q-accuracy]')).includes('70%'));
  await page.getByRole('button', { name: 'Log questions', exact: true }).click();
  await modal().getByLabel('Subject').selectOption({ label: 'Control Systems' });
  await modal().getByLabel('Attempted', { exact: true }).fill('5');
  await modal().getByLabel('Correct', { exact: true }).fill('6');
  check('Invalid counts are rejected (correct > attempted)', await modal().getByRole('button', { name: 'Save', exact: true }).isDisabled());
  await modal().getByRole('button', { name: 'Close', exact: true }).click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV', exact: true }).click()]);
  const csv = readFileSync(await dl.path(), 'utf8');
  check('Question records export to CSV', csv.includes('Control Systems') && csv.split('\n').length >= 3);
  const csvFile = `${SHOTS}/import.csv`;
  (await import('node:fs')).writeFileSync(csvFile, 'date,subject,chapter,topic,type,difficulty,attempted,correct,incorrect,time_min\n' + `${TODAY},Digital Circuits,Sequential Circuits,Counters,numerical,easy,8,6,2,15\n` + `${TODAY},Nonexistent Subject,,,mixed,easy,5,5,0,5\n`);
  await page.locator('input[type=file]').setInputFiles(csvFile); await page.waitForTimeout(300);
  const rep = await page.locator('.alert').first().innerText();
  check('Question records import from CSV (bad rows are reported, not guessed)', rep.includes('Imported 1 record') && rep.includes('not found'), rep.slice(0, 80));
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await go('/targets');
  check('Logged questions count toward the target', (await text('[data-testid=actual-questions]')) === '18');
  await go('/pyqs');
  await page.getByRole('button', { name: 'Log PYQs', exact: true }).click();
  await modal().getByLabel('Subject').selectOption({ label: 'Engineering Mathematics' });
  await modal().locator('input[placeholder="e.g. 2024"]').fill('2024');
  await modal().getByLabel('Attempted', { exact: true }).fill('6');
  await modal().getByLabel('Correct', { exact: true }).fill('5');
  await modal().getByLabel('Incorrect', { exact: true }).fill('1');
  await modal().getByRole('button', { name: 'Save', exact: true }).click(); await page.waitForTimeout(200);
  check('PYQs can be recorded by year', (await text('[data-testid=pyq-total]')).includes('6') && (await page.locator('table').first().innerText()).includes('2024'));

  // ───────── Mock tests ─────────
  await go('/mocks');
  await page.getByRole('button', { name: 'Open question bank', exact: true }).click();
  const addQ = async (type, marks, text, opts, correct, nat) => {
    await page.getByRole('button', { name: 'Add question', exact: true }).click();
    await modal().getByLabel('Subject').selectOption({ label: 'Engineering Mathematics' });
    await modal().getByRole('radio', { name: type, exact: true }).click();
    await modal().getByRole('radio', { name: marks === 2 ? '2 marks' : '1 mark' }).click();
    await modal().getByLabel('Question text').fill(text);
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
  check('Questions can be added to the bank (with maths rendering)', (await page.locator('[data-testid=bank-item]').count()) === 3 && (await page.locator('[data-testid=bank-item] .katex').count()) >= 2);
  await page.getByRole('tab', { name: 'Take a test', exact: true }).click();
  await page.getByLabel('Test type').selectOption('subject');
  await page.getByLabel('Subject').selectOption({ label: 'Engineering Mathematics' });
  await tid('start-test').click(); await page.waitForTimeout(600);
  check('A test starts with a running timer', /\d\d:\d\d/.test(await text('[data-testid=exam-timer]')) && page.url().includes('/mocks/attempt/'));
  const t1 = await text('[data-testid=exam-timer]'); await page.waitForTimeout(1600);
  check('The timer counts down', t1 !== (await text('[data-testid=exam-timer]')));
  const answerCurrent = async () => {
    const q = await text('[data-testid=question-text]');
    if (q.includes('identity')) await tid('option-1').click(); // wrong on purpose (−1/3)
    else if (q.includes('eigenvalues')) { await tid('option-0').click(); await tid('option-2').click(); }
    else await page.getByLabel('Numerical answer').fill('2.55');
  };
  await answerCurrent(); await tid('save-next').click(); await page.waitForTimeout(150);
  await page.reload(); await page.waitForTimeout(700);
  check('An in-progress test survives a refresh', (await page.locator('.palette .pal.ans').count()) === 1);
  await answerCurrent(); await page.getByRole('button', { name: 'Mark for review & Next', exact: true }).click(); await page.waitForTimeout(150);
  check('Mark for review works', (await page.locator('.palette .pal.ansmarked').count()) === 1);
  await page.getByRole('button', { name: 'Previous', exact: true }).click(); await page.waitForTimeout(100);
  await page.getByRole('button', { name: 'Next', exact: true }).click(); await page.waitForTimeout(100);
  await answerCurrent(); await tid('save-next').click(); await page.waitForTimeout(150);
  await tid('submit-test').click();
  check('Submitting asks for confirmation', (await modal().innerText()).includes('Submit the test?'));
  await tid('confirm-submit').click(); await page.waitForTimeout(600);
  const score = await text('[data-testid=result-score]');
  check('GATE marking: MCQ −1/3, MSQ +2 exact, NAT range +1 → 2.67 / 4', score.includes('2.67 / 4'), score + ' | ' + (await page.locator('[data-testid=review-item]').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').slice(0, 120)).join(' || '));
  check('Analysis shows correct / incorrect / unattempted', (await text('[data-testid=result-correct]')).includes('2') && (await text('[data-testid=result-incorrect]')).includes('1') && (await text('[data-testid=result-unattempted]')).includes('0'));
  await page.getByRole('radio', { name: /Wrong/ }).click();
  await page.getByRole('button', { name: 'Add to mistakes', exact: true }).click();
  await modal().locator('textarea').first().fill('Thought the identity matrix had rank 1');
  await modal().getByRole('button', { name: 'Save mistake', exact: true }).click(); await page.waitForTimeout(150);
  await go('/');
  await page.getByRole('button', { name: 'Record mock result', exact: true }).click();
  await modal().getByLabel('Test name').fill('Coaching full mock 1');
  await modal().getByLabel('Your score').fill('48.33');
  await modal().getByRole('button', { name: 'Save result', exact: true }).click(); await page.waitForTimeout(150);
  await go('/mocks'); await page.getByRole('tab', { name: 'Results & history', exact: true }).click();
  check('Mock history lists app and external results', (await page.locator('table').innerText()).includes('Coaching full mock 1') && (await page.locator('table').innerText()).includes('Engineering Mathematics'));

  // ───────── Revision ─────────
  await go('/revision');
  check('Completing a topic scheduled its first revision', (await page.getByRole('tab', { name: /Upcoming \(2\)/ }).count()) === 1);
  await page.getByRole('button', { name: 'Add revision', exact: true }).click();
  await modal().getByLabel('Subject').selectOption({ label: 'Control Systems' });
  await modal().getByLabel('Chapter').selectOption({ label: 'Stability' });
  await modal().getByLabel('Topic').selectOption({ label: 'Root locus' });
  await modal().getByRole('button', { name: 'Add', exact: true }).click(); await page.waitForTimeout(150);
  check('A revision can be added for today', (await text('[data-testid=rev-today]')).includes('1'));
  await page.locator('[data-testid=rev-item]').getByRole('button', { name: 'Done', exact: true }).click();
  await modal().getByLabel('Accuracy').fill('40');
  await page.waitForTimeout(100);
  check('A poor revision suggests revising sooner', (await modal().innerText()).includes('revising a little sooner'));
  await tid('rev-save').click(); await page.waitForTimeout(150);
  check('Revision marked completed and the next one planned', (await page.getByRole('tab', { name: /Completed \(1\)/ }).count()) === 1 && (await page.getByRole('tab', { name: /Upcoming \(3\)/ }).count()) === 1);
  await page.getByRole('tab', { name: /Upcoming/ }).click();
  await page.locator('[data-testid=rev-item]').first().getByRole('button', { name: 'Move', exact: true }).click();
  await modal().getByRole('button', { name: 'Today', exact: true }).click();
  await modal().getByRole('button', { name: 'Move', exact: true }).click(); await page.waitForTimeout(150);
  check('A revision can be rescheduled', (await text('[data-testid=rev-today]')).includes('1'));

  // ───────── Notebooks ─────────
  await go('/mistakes');
  check('Mistakes from a mock review are saved', (await page.locator('[data-testid=mistake-item]').count()) === 1);
  await tid('review-mistakes').click();
  await modal().getByRole('button', { name: /show the answer/ }).click();
  await modal().getByRole('button', { name: 'Got it — resolved', exact: true }).click();
  await modal().getByRole('button', { name: 'Close', exact: true }).last().click(); await page.waitForTimeout(150);
  check('Reviewing unresolved mistakes before a mock works', (await text('[data-testid=mistake-item]')).includes('Resolved'));
  await go('/formulas');
  await page.getByRole('button', { name: 'Add a formula', exact: true }).click();
  await modal().getByLabel('Subject').selectOption({ label: 'Electronic Devices' });
  await modal().getByLabel('Name', { exact: true }).fill('Thermal voltage');
  await modal().locator('textarea').first().fill('V_T = \\frac{kT}{q}');
  await modal().getByRole('button', { name: 'Save formula', exact: true }).click(); await page.waitForTimeout(150);
  check('Formulas are saved and rendered as equations', (await page.locator('[data-testid=formula-item] .katex').count()) === 1);
  await page.getByLabel('Search formulas').fill('zzz'); await page.waitForTimeout(100);
  check('Formula search works', (await page.locator('[data-testid=formula-item]').count()) === 0);
  await go('/notes');
  await page.getByRole('button', { name: 'New note', exact: true }).click();
  await modal().getByLabel('Title', { exact: true }).fill('BJT small-signal tips');
  await modal().locator('textarea').first().fill('Always find $g_m = I_C / V_T$ first.');
  await modal().getByRole('button', { name: 'Save note', exact: true }).click(); await page.waitForTimeout(150);
  check('Personal notes can be saved', (await page.locator('[data-testid=note-item]').count()) === 1);

  // ───────── Focus timer ─────────
  await go('/study-log');
  await tid('open-timer').click();
  await modal().getByRole('button', { name: 'Start', exact: true }).click(); await page.waitForTimeout(2200);
  await page.reload(); await page.waitForTimeout(800);
  check('The focus timer keeps running after a refresh', /00:0[2-9]/.test(await text('[data-testid=page-timer]')));
  await page.getByRole('button', { name: 'Pause', exact: true }).first().click(); const p1 = await text('[data-testid=page-timer]'); await page.waitForTimeout(1500);
  check('Pausing stops the clock', p1 === (await text('[data-testid=page-timer]')));
  await page.getByRole('button', { name: 'Resume', exact: true }).first().click();
  await page.getByRole('button', { name: 'Stop…', exact: true }).click();
  await modal().getByRole('button', { name: 'Stop and save', exact: true }).click(); await page.waitForTimeout(200);
  check('Stopping saves the time to the study log', (await modal().innerText()).includes('Your time is saved'));
  await modal().getByRole('button', { name: 'Done', exact: true }).click();

  // ───────── Calendar, milestones, date changes ─────────
  await go('/calendar');
  const msBefore = await text('[data-testid=milestone-row]');
  await go('/settings');
  await page.getByLabel('Target exam date').fill('2028-03-01');
  await tid('save-exam').click(); await page.waitForTimeout(200);
  await go('/calendar');
  const msAfter = await text('[data-testid=milestone-row]');
  check('Changing the exam date moves future milestones', msBefore !== msAfter && msAfter.includes('2027'), `${msBefore} → ${msAfter}`);
  await go('/');
  check('…and the countdown', (await text('[data-testid=days-left]')) === String(daysBetween(TODAY, '2028-03-01')));
  await go('/settings');
  await page.getByLabel('Official exam date').fill('2028-02-06');
  await tid('save-exam').click(); await page.waitForTimeout(200);
  await go('/');
  check('Official date, once added, drives the countdown', (await text('[data-testid=countdown]')).includes('Official exam date: 6 Feb 2028'));

  await go('/settings');
  await page.getByLabel('Study hours per day').fill('5');
  await tid('save-exam').click(); await page.waitForTimeout(200);
  await go('/');
  check('Study hours can be changed', (await text('[data-testid=countdown]')).includes('5h a day'));

  // ───────── Sample questions & a full mock ─────────
  await go('/mocks');
  await page.getByRole('tab', { name: /Question bank/ }).click();
  await tid('add-samples').click(); await page.waitForTimeout(200);
  check('Labelled sample questions can be added', (await page.locator('[data-testid=bank-item]', { hasText: 'Sample' }).count()) === 18);
  await page.getByRole('tab', { name: 'Take a test', exact: true }).click();
  await tid('start-test').click(); await confirmOk(); await page.waitForTimeout(500);
  const qCount = await page.locator('.palette .pal').count();
  check('A full-length mock is built section by section from the bank', qCount >= 18, `${qCount} questions`);
  await tid('submit-test').click(); await tid('confirm-submit').click(); await page.waitForTimeout(500);
  check('An unanswered paper scores 0 (no marks invented)', (await text('[data-testid=result-score]')).startsWith('Score 0 /'));
  await go('/mocks'); await page.getByRole('tab', { name: /Question bank/ }).click();
  await page.getByRole('button', { name: 'Remove sample questions', exact: true }).click(); await confirmOk();
  check('Sample questions can be removed in one click', (await page.locator('[data-testid=bank-item]', { hasText: 'Sample' }).count()) === 0 && (await page.locator('[data-testid=bank-item]').count()) === 3);

  // ───────── Changing the paper ─────────
  await go('/settings'); await page.getByRole('tab', { name: 'Syllabus', exact: true }).click();
  await page.getByLabel('Built-in syllabus').selectOption('IN');
  await page.getByRole('button', { name: 'Use this syllabus', exact: true }).click(); await confirmOk(); await page.waitForTimeout(300);
  await go('/syllabus');
  const inSyl = await page.locator('main').innerText();
  check('The paper can be changed to another built-in syllabus', inSyl.includes('Instrumentation') || inSyl.includes('Sensors and Industrial Instrumentation'));
  await go('/settings'); await page.getByRole('tab', { name: 'Syllabus', exact: true }).click();
  await page.getByLabel('Built-in syllabus').selectOption('EC');
  await page.getByRole('button', { name: 'Use this syllabus', exact: true }).click(); await confirmOk(); await page.waitForTimeout(300);
  await go('/syllabus');
  check('…and back to EC, with earlier topic progress kept', (await text('[data-testid=subject-pct-nss]')) === '8%');

  // ───────── Multiple cycles ─────────
  await go('/syllabus');
  const done2028 = (await text('[data-testid=syl-completion]')).match(/(\d+) of/)[1];
  await go('/cycles');
  await page.getByRole('button', { name: 'New cycle', exact: true }).click();
  await modal().getByLabel('New cycle target date').fill('2029-02-04');
  await tid('create-cycle').click(); await page.waitForTimeout(400);
  await go('/');
  check('A new cycle (GATE 2029 EC) is created and active', (await text('[data-testid=countdown]')).includes('GATE 2029 EC'));
  await go('/practice');
  check('The new cycle has its own (empty) practice records', (await text('[data-testid=q-total]')).startsWith('Questions 0'));
  await go('/syllabus');
  check('Unfinished/completed topics were carried forward, not invented', (await text('[data-testid=syl-completion]')).includes(`${done2028} of`), done2028);
  await page.locator('.sidebar select').selectOption({ label: 'GATE 2028 EC' }); await page.waitForTimeout(300);
  await go('/practice');
  check('Switching back shows the 2028 records', (await text('[data-testid=q-total]')).includes('24'));

  // ───────── Backup & restore ─────────
  await go('/settings'); await page.getByRole('tab', { name: 'Backup & data', exact: true }).click();
  const [bk] = await Promise.all([page.waitForEvent('download'), tid('backup').click()]);
  const backupPath = await bk.path();
  const json = JSON.parse(readFileSync(backupPath, 'utf8'));
  check('JSON backup contains everything', json.app === 'gate-prep-tracker' && json.data.cycles.length === 2 && json.data.questionLogs.length === 3 && json.data.formulas.length === 1);
  await page.getByRole('button', { name: 'Erase all data', exact: true }).click(); await confirmOk(); await confirmOk(); await page.waitForTimeout(400);
  await go('/practice');
  check('Erase all data asks twice and clears records', (await text('[data-testid=q-total]')).startsWith('Questions 0'));
  await go('/settings'); await page.getByRole('tab', { name: 'Backup & data', exact: true }).click();
  await tid('restore-input').setInputFiles(backupPath); await page.waitForTimeout(300);
  await tid('restore-confirm').click(); await page.waitForTimeout(400);
  await page.reload(); await page.waitForTimeout(700);
  await go('/practice');
  check('Restoring the backup brings everything back (after refresh too)', (await text('[data-testid=q-total]')).includes('24'));

  // ───────── Analytics ─────────
  await go('/progress');
  const prog = await page.locator('main').innerText();
  check('Analytics page uses saved records', prog.includes('Your Progress') && (await page.locator('[data-testid=an-questions]').innerText()).includes('24'));

  // ───────── Every page loads; responsive layouts ─────────
  const pages = ['/', '/timetable', '/targets', '/study-log', '/syllabus', '/practice', '/pyqs', '/mocks', '/revision', '/mistakes', '/formulas', '/notes', '/calendar', '/progress', '/cycles', '/settings', '/welcome'];
  for (const vp of [{ n: 'desktop', w: 1440, h: 900 }, { n: 'laptop', w: 1280, h: 800 }, { n: 'tablet', w: 820, h: 1180 }, { n: 'mobile', w: 390, h: 844 }]) {
    await page.setViewportSize({ width: vp.w, height: vp.h });
    const overflow = [];
    for (const p of pages) {
      await go(p);
      const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (o > 1) overflow.push(`${p} (+${o}px)`);
      if (['/', '/timetable', '/syllabus', '/mocks', '/calendar', '/progress'].includes(p)) await page.screenshot({ path: `${SHOTS}/${vp.n}-${p.replace(/\W+/g, '') || 'dashboard'}.png` });
    }
    check(`${vp.n} (${vp.w}px): every page fits without sideways scrolling`, overflow.length === 0, overflow.join(', '));
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await go('/');
  await page.getByRole('button', { name: 'All sections', exact: true }).click();
  check('Mobile “More” menu reaches every section', (await modal().getByRole('button').count()) >= 16);

  // ───────── A new student: onboarding, hybrid planning, dark theme ─────────
  const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p3 = await ctx3.newPage();
  p3.on('pageerror', (e) => errors.push(e.message));
  await p3.goto(BASE + '#/'); await p3.waitForTimeout(600);
  await p3.getByRole('button', { name: 'Set up my own exam', exact: true }).click(); await p3.waitForTimeout(300);
  await p3.getByLabel('Examination year').fill('2030');
  await p3.locator('main select').first().selectOption('EE');
  await p3.locator('input[type=date]').fill('2030-02-02');
  check('Onboarding says the EE syllabus is built in', (await p3.locator('main').innerText()).includes('The EE syllabus is built in'));
  await p3.getByRole('button', { name: 'Next', exact: true }).click();
  await p3.getByRole('radio', { name: /Repeater/ }).click();
  await p3.getByRole('button', { name: 'Next', exact: true }).click();
  await p3.getByLabel('Hours per day').fill('2.5');
  await p3.getByRole('button', { name: 'Next', exact: true }).click();
  await p3.getByRole('radio', { name: /Suggest a timetable that I can edit/ }).click();
  await p3.getByRole('button', { name: 'Next', exact: true }).click();
  await p3.getByRole('radio', { name: /Revision and mock-focused/ }).click();
  await p3.getByRole('button', { name: 'Next', exact: true }).click();
  await p3.locator('.form-grid input').nth(2).fill('30');
  await p3.getByRole('button', { name: 'Finish and go to dashboard', exact: true }).click(); await p3.waitForTimeout(500);
  const h3 = (await p3.getByTestId('countdown').innerText()).replace(/\s+/g, ' ');
  check('Onboarding sets up another student’s own exam (GATE 2030 EE, 2.5h a day)', h3.includes('GATE 2030 EE') && h3.includes('2.5h a day') && h3.includes('2 Feb 2030'), h3.slice(0, 120));
  await p3.goto(BASE + '#/syllabus'); await p3.waitForTimeout(400);
  const eeSyl = await p3.locator('main').innerText();
  check('Another paper gets its own official syllabus (never the EC one)', eeSyl.includes('Power Systems') && eeSyl.includes('General Aptitude') && !eeSyl.includes('Analog Circuits'));
  check('Onboarding daily targets are applied', (await (await p3.goto(BASE + '#/targets'), p3.waitForTimeout(300), p3.getByTestId('target-questions').innerText())).includes('Planned 30'));
  await p3.goto(BASE + '#/timetable'); await p3.waitForTimeout(300);
  await p3.getByRole('tab', { name: 'Suggest a plan', exact: true }).click();
  await p3.getByRole('button', { name: 'Make a suggestion', exact: true }).click(); await p3.waitForTimeout(200);
  const sugg = await p3.getByLabel('Session title').count();
  check('Hybrid mode suggests an editable plan', sugg > 0, `${sugg} sessions`);
  await p3.getByLabel('Session title').first().fill('My edited session');
  await p3.getByRole('button', { name: 'Add to timetable', exact: true }).click(); await p3.waitForTimeout(200);
  await p3.getByRole('tab', { name: 'Week', exact: true }).click();
  check('Edited suggestions are added to the timetable', (await p3.locator('.week').innerText()).includes('My edited session'));
  await p3.goto(BASE + '#/settings'); await p3.waitForTimeout(300);
  await p3.getByRole('tab', { name: 'Personalise', exact: true }).click();
  await p3.getByRole('radio', { name: 'Dark', exact: true }).click(); await p3.waitForTimeout(200);
  check('Dark theme can be switched on', (await p3.evaluate(() => document.documentElement.dataset.theme)) === 'dark');
  await p3.goto(BASE + '#/'); await p3.waitForTimeout(400);
  await p3.screenshot({ path: `${SHOTS}/dark-dashboard.png` });
  await ctx3.close();

  // auto-submit when time runs out (fake clock)
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', (e) => errors.push(e.message));
  await p2.clock.install();
  await p2.goto(BASE + '#/settings'); await p2.waitForTimeout(500);
  await p2.getByRole('tab', { name: 'Backup & data', exact: true }).click();
  await p2.getByTestId('restore-input').setInputFiles(backupPath); await p2.waitForTimeout(300);
  await p2.getByTestId('restore-confirm').click(); await p2.waitForTimeout(300);
  await p2.goto(BASE + '#/mocks'); await p2.waitForTimeout(400);
  await p2.getByLabel('Test type').selectOption('custom');
  await p2.locator('.check input').first().check();
  await p2.getByLabel('Duration').fill('1');
  await p2.getByTestId('start-test').click(); await p2.waitForTimeout(400);
  await p2.clock.fastForward('01:05'); await p2.waitForTimeout(800);
  check('A test submits itself when time runs out', p2.url().includes('/mocks/result/') && (await p2.locator('main').innerText()).includes('automatically'));
  await ctx2.close();

  // works offline after the first visit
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
