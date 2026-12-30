/**
 * End-to-End: Themen (organisatorische Punkte ohne Termin) auf der Agenda der Leiterrunde und Wiki.
 * Läuft NACH flow.mjs und phase2.mjs bis phase5.mjs auf derselben Datenbank.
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

  // ---------------------------------------------------------------- Themen
  const newTopic = async (title) => {
    await lena.goto(BASE + '/aktionen?ansicht=themen');
    await lena.getByRole('link', { name: 'Neues Thema' }).click();
    await lena.fill('#title', title);
    await lena.getByRole('button', { name: 'Thema anlegen' }).click();
    await lena.waitForURL(/\/aktionen\/[0-9a-f-]{36}$/);
    return lena.url();
  };
  const topicUrl = await newTopic('Schlüsselliste aktualisieren');
  assert((await lena.getByRole('link', { name: /Zeitplan|Feedback/ }).count()) === 0, 'Thema zeigt Zeitplan oder Feedback');
  await lena.locator('.bn-editor').click();
  await lena.keyboard.type('Wer hat welchen Schlüssel?');
  await lena.getByText(/Gespeichert um/).waitFor();
  const planners = lena.locator('form', { has: lena.getByRole('button', { name: 'Verantwortliche speichern' }) });
  await planners.getByText('Tim Teamer', { exact: true }).click();
  await planners.getByRole('button', { name: 'Verantwortliche speichern' }).click();
  await lena.getByText('Gespeichert.', { exact: true }).waitFor();
  log('Thema mit Notiz und Verantwortlichem angelegt');

  await lena.goto(BASE + '/aktionen?ansicht=themen');
  await lena.getByRole('link', { name: /Schlüsselliste aktualisieren.*Offen.*Tim Teamer/ }).waitFor();
  await lena.goto(BASE + '/aktionen?ansicht=ideen');
  await lena.getByRole('link', { name: 'Themen', exact: true }).waitFor();
  assert((await lena.getByText('Schlüsselliste aktualisieren').count()) === 0, 'Thema taucht unter Ideen auf');
  log('Thema steht unter Themen, nicht unter Ideen');

  // Neues Treffen: offenes Thema wird vorgeschlagen
  await lena.goto(BASE + '/leiterrunde');
  const form = lena.locator('form', { has: lena.locator('input[name=autoAgenda]') });
  await form.locator('input[name=title]').fill('Orga-Runde');
  await form.locator('input[name=date]').fill('2027-11-08');
  await form.locator('button[type=submit]').click();
  await lena.waitForURL(/\/leiterrunde\/[0-9a-f-]{36}$/);
  const meetingUrl = lena.url();
  await lena.getByRole('listitem').filter({ hasText: 'Schlüsselliste aktualisieren' }).getByText('Thema', { exact: true }).waitFor();
  log('Agenda-Vorschlag enthält das offene Thema');

  // Weiteres Thema von der Themenseite aus einplanen
  await newTopic('Gruppenkasse einführen');
  const option = await lena.locator('select[name=meetingId] option', { hasText: 'Orga-Runde' }).getAttribute('value');
  await lena.selectOption('select[name=meetingId]', option);
  await lena.getByRole('button', { name: 'Auf die Agenda' }).click();
  await lena.getByRole('link', { name: /Orga-Runde/ }).waitFor();
  log('Thema von der Themenseite aus eingeplant');

  // Im Ablauf: nur Notizen, Thema dort abschließen
  await lena.goto(meetingUrl);
  await lena.getByRole('link', { name: /Schlüsselliste aktualisieren/ }).click();
  await lena.getByRole('heading', { name: /Schlüsselliste aktualisieren/ }).waitFor();
  await lena.getByText('Wer hat welchen Schlüssel?').waitFor();
  assert((await lena.getByRole('navigation', { name: 'Bereiche' }).count()) === 0, 'Thema zeigt Aktions-Bereiche im Ablauf');
  await lena.getByRole('button', { name: 'Thema abschließen' }).click();
  await lena.getByRole('button', { name: 'Wieder öffnen' }).waitFor();
  await lena.goto(BASE + '/aktionen?ansicht=themen');
  await lena.getByText('Erledigt (1)').waitFor();
  await lena.goto(topicUrl + '/bearbeiten');
  assert((await lena.locator('#status').inputValue()) === 'abgeschlossen', 'Status nicht gespeichert');
  log('Thema im Ablauf besprochen und abgeschlossen');

  // ---------------------------------------------------------------- Wiki
  await lena.goto(BASE + '/wiki');
  await lena.getByText('Noch keine Seiten').waitFor();
  await lena.getByRole('link', { name: 'Neue Seite' }).click();
  await lena.fill('#title', 'Pfarrheim');
  await lena.fill('#category', 'Räume');
  await lena.getByRole('button', { name: 'Seite anlegen' }).click();
  await lena.waitForURL(/\/wiki\/[0-9a-f-]{36}$/);
  const wikiUrl = lena.url();
  await lena.locator('.bn-editor').click();
  await lena.keyboard.type('Der Sicherungskasten ist im Keller.');
  await lena.getByText(/Gespeichert um/).waitFor();
  log('Wiki-Seite angelegt und beschrieben');

  // Tim (mobil, kein Admin): über „Mehr“ finden, suchen, mitschreiben, nicht löschen
  await tim.goto(BASE + '/einstellungen');
  await tim.locator('main').getByRole('link', { name: /Wiki/ }).click();
  await tim.waitForURL('**/wiki');
  await tim.getByRole('searchbox').fill('sicherungskasten');
  await tim.getByRole('button', { name: 'Suchen' }).click();
  await tim.waitForURL('**/wiki?suche=*');
  await tim.getByText('1 Treffer').waitFor();
  await tim.getByRole('link', { name: /Pfarrheim/ }).click();
  await tim.locator('.bn-editor').click();
  await tim.keyboard.press('End');
  await tim.keyboard.type(' Schlüssel bei Tim.');
  await tim.getByText(/Gespeichert um/).waitFor();
  await tim.goto(wikiUrl + '/bearbeiten');
  await tim.locator('#title').waitFor();
  assert((await tim.getByRole('button', { name: 'Seite löschen' }).count()) === 0, 'Tim darf Wiki-Seiten löschen');
  await tim.goto(BASE + '/wiki?suche=100%25');
  await tim.getByText('0 Treffer').waitFor();
  log('Tim findet und ergänzt die Seite mobil, darf sie aber nicht löschen');

  await lena.goto(wikiUrl);
  await lena.getByText('Schlüssel bei Tim.').waitFor();
  await lena.goto(wikiUrl + '/bearbeiten');
  lena.once('dialog', (d) => d.accept());
  await lena.getByRole('button', { name: 'Seite löschen' }).click();
  await lena.waitForURL('**/wiki');
  await lena.getByText('Noch keine Seiten').waitFor();
  log('Admin löscht die Wiki-Seite');

  await b.close();
  console.log('PHASE 6 OK');
})().catch((e) => {
  console.error('FEHLER', e);
  process.exit(1);
});
