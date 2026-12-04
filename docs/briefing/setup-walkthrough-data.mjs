// Creates, through the legacy application's own pages only, the data the briefing walkthroughs start from.
// Usage: node setup-walkthrough-data.mjs <suffix>     (suffix: letters/digits, new for every run)
// Creates (all names start with rr-c4-brief-<suffix>-):
//   1. a position created by rmchem (Recruitment Manager, Chemistry), accepted by admin01 (Admin),
//      with chair01 and comm01 given "Committee" access and fac01 "Faculty" access;
//   2. a fresh applicant account.
// Also writes, locally only, the small PDF files the walkthroughs ask the reader to upload (pdf/<prefix>-*.pdf).
// Touches nothing without its prefix. The applicant password comes from WALKTHROUGH_PASSWORD (or is generated) and is
// written only to the sign-ins file named by WALKTHROUGH_SIGNINS (default: signins.local.md beside this script, ignored by git).
// If VM_DATA_LOG names a file, one line describing what was created is appended to it.
// Add --pdfs-only to write the PDF files and stop before touching the legacy application.
import fs from 'fs';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { open, staffSignIn, BASE, blocked } from './lib.mjs';
import { makePdf } from './pdf.mjs';

const suffix = process.argv[2];
if (!suffix || !/^[a-z0-9]{2,12}$/i.test(suffix)) { console.error('usage: node setup-walkthrough-data.mjs <suffix (2-12 letters/digits)>'); process.exit(2); }
const P = `rr-c4-brief-${suffix}`;
const dir = path.dirname(fileURLToPath(import.meta.url));
const pdfDir = path.join(dir, 'pdf'); fs.mkdirSync(pdfDir, { recursive: true });
const TITLE = `${P}-Assistant Professor of Walkthrough Chemistry`;
const APPLICANT = `${P}-applicant@example.com`;
const APPLICANT_PW = process.env.WALKTHROUGH_PASSWORD || ('Wk-' + crypto.randomBytes(6).toString('base64url') + '!');
const SIGNINS = process.env.WALKTHROUGH_SIGNINS || path.join(path.dirname(fileURLToPath(import.meta.url)), 'signins.local.md');
const d = new Date(Date.now() + 60 * 864e5);
const REVIEW_DATE = `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
const ID = 'ctl00_ContentPlaceHolder1_';

// Files for the walkthroughs: applicant documents, the referee's letter, the staff walkthrough's position PDFs.
const readerPdfs = { cv: 'CV', 'cover-letter': 'cover letter', publication: 'publication', 'reference-letter': 'letter of reference',
  'staff-search-plan': 'staff walkthrough search plan', 'staff-job-description': 'staff walkthrough job description' };
for (const [f, what] of Object.entries(readerPdfs)) makePdf(path.join(pdfDir, `${P}-${f}.pdf`), `${P} ${what}`);
console.log('walkthrough PDF files written to ' + pdfDir);
if (process.argv.includes('--pdfs-only')) process.exit(0);

async function createPosition(page) {
  await staffSignIn(page, 'rmchem', '/Authorized/PositionManagement.aspx');
  if (!page.url().includes('PositionManagement')) throw new Error('rmchem could not open the create form: ' + page.url());
  await page.fill(`#${ID}txtPositionTitle`, TITLE);
  await page.fill(`#${ID}txtPositionNumber`, `${suffix}-01`.slice(0, 20));
  await page.fill(`#${ID}txtDeadline`, REVIEW_DATE);
  await page.selectOption(`#${ID}dlistDepartment`, 'CHEM');
  await page.getByText('Add Department').click();
  await page.getByText('Home Dept').waitFor({ timeout: 15000 });
  await page.fill(`#${ID}txtHRRep`, `${P} Recruitment Rep`);
  await page.fill(`#${ID}txtHRPhone`, '530-555-0100');
  await page.fill(`#${ID}txtHREmail`, `${P}-rep@example.com`);
  await page.setInputFiles(`#${ID}fileSearchPlan`, makePdf(path.join(pdfDir, `${P}-search-plan.pdf`), `${P} search plan`));
  await page.fill(`#${ID}txtShortDescription`, `${P}: a position created for the domain briefing walkthroughs.`);
  await page.evaluate(([id, html]) => { tinyMCE.get(id).setContent(html); tinyMCE.triggerSave(); }, [`${ID}txtReferenceTemplate`,
    '<p>Dear {ReferenceTitle} {ReferenceLastName},</p><p>{ApplicantName} has applied for the {PositionTitle} position in {PrimaryDepartment}. Please upload your letter of reference.</p><p>{UploadLink}</p><p>{RecruitmentAdminName}</p>']);
  await page.setInputFiles(`#${ID}filePositionDescription`, makePdf(path.join(pdfDir, `${P}-job-description.pdf`), `${P} job description`));
  await page.fill(`#${ID}txtPublications`, '1');
  await page.fill(`#${ID}txtReferences`, '1');
  await page.check(`#${ID}chkShowEducation`);
  await page.check(`#${ID}chkShowCurrentPosition`);
  for (const ft of ['Cover Letter', 'CV', 'Publication']) {
    await page.locator(`#${ID}gviewFileTypes tr`, { has: page.getByText(ft, { exact: true }) }).locator('input[type=checkbox]').check();
  }
  await page.check(`#${ID}chkAllowFaculty`);
  await Promise.all([page.waitForNavigation(), page.click(`#${ID}btnModifyPosition`)]);
  const body = await page.locator('body').innerText();
  if (!/Position Successfully Created/.test(body)) throw new Error('create failed at ' + page.url() + '\n' + body.slice(0, 1500));
}

async function acceptPosition(page) {
  await staffSignIn(page, 'admin01', '/Authorized/ViewPositionsPending.aspx');
  const row = page.locator('tr', { has: page.getByText(TITLE, { exact: true }) }).last();
  await Promise.all([page.waitForLoadState('networkidle'), row.getByText('Accept Position').click()]);
  await page.waitForTimeout(1000);
  if (await page.getByText(TITLE, { exact: true }).count()) throw new Error('position still pending after Accept');
}

async function assignCommittee(page) {
  await staffSignIn(page, 'admin01', '/Authorized/CommitteeManagement.aspx');
  const sel = page.locator(`#${ID}dlistPositions`);
  const value = await sel.locator('option').filter({ hasText: TITLE }).getAttribute('value');
  await Promise.all([page.waitForNavigation(), sel.selectOption(value)]);
  const grant = { chair01: 'chkAllowMember', comm01: 'chkAllowMember', fac01: 'chkAllowFaculty' };
  for (const [login, box] of Object.entries(grant)) {
    await page.locator('tr', { has: page.getByRole('cell', { name: login, exact: true }) }).locator(`input[id$=${box}]`).check();
  }
  await Promise.all([page.waitForNavigation(), page.click('input[value="Update Access"]')]);
  if (!(await page.getByText('Committee Membership Successfully Updated').count())) throw new Error('committee update not confirmed');
  return value;
}

async function createApplicant(page) {
  await page.goto(BASE + '/Login/CreateUser.aspx');
  await page.fill('input[id$=Email]', APPLICANT);
  await page.fill('input[id$=_Password]', APPLICANT_PW);
  await page.fill('input[id$=ConfirmPassword]', APPLICANT_PW);
  await page.fill('input[id$=Question]', `${P} favourite element`);
  await page.fill('input[id$=Answer]', 'carbon');
  await Promise.all([page.waitForNavigation(), page.click('input[id$=FinishButton]')]);
  if (!(await page.locator('body').innerText()).includes(APPLICANT)) throw new Error('account not created: ' + page.url());
}

const steps = [['position created by rmchem', createPosition], ['position accepted by admin01', acceptPosition],
  ['committee assigned by admin01', assignCommittee], ['applicant account created', createApplicant]];
const done = []; let positionId = '?';
try {
  for (const [label, fn] of steps) {
    const { browser, page } = await open();
    try { const r = await fn(page); if (fn === assignCommittee) positionId = r; } finally { await browser.close(); }
    done.push(label); console.log('done: ' + label);
  }
} finally {
  const line = `- ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC, briefing setup (prefix ${P}): ` +
    (done.length ? `position "${TITLE}" (id ${positionId}); ${done.join('; ')}; applicant ${done.includes('applicant account created') ? APPLICANT : '(not created)'}` : 'nothing created (failed at first step)') + '.\n';
  if (process.env.VM_DATA_LOG) fs.appendFileSync(process.env.VM_DATA_LOG, line); else process.stdout.write(line);
  if (done.includes('applicant account created')) fs.appendFileSync(SIGNINS, `- ${APPLICANT} / ${APPLICANT_PW} (setup ${suffix})\n`);
}
console.log(JSON.stringify({ prefix: P, position: { title: TITLE, id: positionId, reviewDate: REVIEW_DATE, createdBy: 'rmchem', acceptedBy: 'admin01',
  committee: { chair01: 'Committee', comm01: 'Committee', fac01: 'Faculty' } }, applicant: { email: APPLICANT, password: 'see ' + SIGNINS }, blockedHosts: [...blocked] }, null, 1));
