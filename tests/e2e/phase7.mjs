/**
 * End-to-End: Finanzen (Buchungen, Zuordnung zu Aktionen, Auslagen, Rechte).
 * Läuft NACH flow.mjs und phase2.mjs bis phase6.mjs auf derselben Datenbank.
 */
import { chromium, devices } from 'playwright';

const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const log = (...a) => console.log('•', ...a);

async function login(page, email, pw) {
  await page.goto(BASE + '/login');
  await page.fill('#email', email);
  await page.fill('#password', pw);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith('/login')), page.click('button[type=submit]')]);
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

(async () => {
  const b = await chromium.launch();
  const lena = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await login(lena, 'lena@test.de', 'Lena-Neu-456789');
  const tim = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
  await login(tim, 'tim@test.de', 'Tim-Passwort-1');
  // Next hält die vorige Seite versteckt im DOM, daher nur sichtbare Felder ansprechen
  const field = (page, id) => page.locator(`#${id}:visible`);
  /** Zahl neben „Einnahmen“, „Ausgaben“ oder „Saldo“ */
  const total = (page, label, value) =>
    page.locator('dl:visible > div').filter({ hasText: label }).getByText(value, { exact: true }).waitFor();

  // Aktion anlegen, Buchungen direkt von dort
  await lena.goto(BASE + '/aktionen/neu');
  await lena.fill('input[name=title]', 'Finanz-Testaktion');
  await lena.fill('input[name=date]', '2027-06-12');
  await lena.locator('main form button[type=submit]').click();
  await lena.waitForURL(/\/aktionen\/[0-9a-f-]{36}$/);
  const actionUrl = lena.url();
  await lena.getByRole('navigation', { name: 'Bereiche der Aktion' }).getByRole('link', { name: 'Finanzen' }).click();
  await lena.waitForURL(actionUrl + '?tab=finanzen');
  await lena.getByText('Noch keine Buchungen').waitFor();
  await lena.getByRole('link', { name: 'Neue Buchung' }).click();
  await lena.getByText('Einnahme', { exact: true }).click();
  assert((await field(lena, 'paidBy').count()) === 0, 'Einnahme fragt nach Auslage');
  await field(lena, 'amount').fill('abc');
  await field(lena, 'title').fill('Eintritt');
  await lena.getByRole('button', { name: 'Buchung anlegen' }).click();
  await lena.getByText('Bitte einen Betrag angeben').waitFor();
  assert(await lena.locator('input[name=kind][value=einnahme]').isChecked(), 'Art geht bei Fehlern verloren');
  assert((await field(lena, 'title').inputValue()) === 'Eintritt', 'Eingaben gehen bei Fehlern verloren');
  await field(lena, 'amount').fill('1.250,50');
  await lena.getByRole('button', { name: 'Buchung anlegen' }).click();
  await lena.waitForURL(actionUrl + '?tab=finanzen');
  await total(lena, 'Einnahmen', '1.250,50 €');
  log('Einnahme an der Aktion erfasst, ungültiger Betrag abgelehnt');

  // Tim legt mobil Geld aus
  await tim.goto(BASE + '/uebersicht');
  await tim.getByRole('button', { name: 'Mehr' }).click();
  await tim.getByRole('dialog', { name: 'Mehr' }).getByRole('link', { name: 'Finanzen' }).click();
  await tim.waitForURL('**/finanzen');
  await tim.getByRole('link', { name: 'Neue Buchung' }).click();
  await field(tim, 'amount').fill('80,25');
  await field(tim, 'title').fill('Getränke');
  const option = await field(tim, 'actionId').locator('option', { hasText: 'Finanz-Testaktion' }).getAttribute('value');
  await field(tim, 'actionId').selectOption(option);
  await field(tim, 'paidBy').selectOption({ label: 'Tim Teamer' });
  await tim.getByRole('button', { name: 'Buchung anlegen' }).click();
  await tim.waitForURL('**/finanzen?ansicht=buchungen');
  await tim.getByRole('link', { name: /Getränke.*Ausgelegt von Tim Teamer.*80,25/ }).waitFor();
  log('Auslage mobil erfasst');

  // Fremde Buchung: Tim sieht sie, kann sie aber nicht ändern
  await tim.getByRole('link', { name: /Eintritt/ }).click();
  await tim.getByText('Ändern können diese Buchung nur Admins').waitFor();
  assert((await tim.getByRole('button', { name: /Speichern|löschen/ }).count()) === 0, 'Tim darf fremde Buchung ändern');
  log('Fremde Buchungen sind nur lesbar');

  // Auswertung je Aktion und Erstattung
  await lena.goto(BASE + '/finanzen');
  await lena.getByRole('link', { name: /Finanz-Testaktion.*1\.250,50 € ein.*80,25 € aus.*1\.170,25 €/ }).waitFor();
  await lena.getByRole('link', { name: 'Auslagen (1)' }).click();
  await lena.getByRole('button', { name: '„Getränke“ als erstattet markieren' }).click();
  await lena.getByText('Alle Auslagen sind erstattet.').waitFor();
  await lena.goto(actionUrl + '?tab=finanzen');
  await lena.getByRole('link', { name: /Getränke.*Erstattet an Tim Teamer/ }).click();
  await lena.waitForURL(/\/finanzen\/[0-9a-f-]{36}\?von=/);
  await field(lena, 'amount').fill('90');
  await lena.getByRole('button', { name: 'Speichern' }).click();
  await lena.waitForURL(actionUrl + '?tab=finanzen');
  await total(lena, 'Saldo', '1.160,50 €');
  log('Saldo je Aktion, Erstattung und Bearbeiten');

  // Aktion löschen: Buchungen bleiben als „Allgemein“ erhalten; einzelne Buchung löschen
  await lena.goto(actionUrl + '/bearbeiten');
  lena.once('dialog', (d) => d.accept());
  await lena.getByRole('button', { name: 'Aktion löschen' }).click();
  await lena.waitForURL('**/aktionen');
  await lena.goto(BASE + '/finanzen');
  await total(lena, 'Saldo', '1.160,50 €');
  await lena.getByText('Allgemein', { exact: true }).waitFor();
  await lena.goto(BASE + '/finanzen?ansicht=buchungen');
  await lena.getByRole('link', { name: /Eintritt/ }).click();
  lena.once('dialog', (d) => d.accept());
  await lena.getByRole('button', { name: 'Buchung löschen' }).click();
  await lena.waitForURL('**/finanzen?ansicht=buchungen');
  await total(lena, 'Saldo', '-90,00 €');
  log('Buchungen überleben das Löschen der Aktion');

  await b.close();
  console.log('PHASE 7 OK');
})().catch((e) => {
  console.error('FEHLER', e);
  process.exit(1);
});
