/**
 * End-to-End: Sonstiges (Kanban-Board, Agenda der Leiterrunde), Wiki und Inventar.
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

  // ---------------------------------------------------------------- Sonstiges
  const newTopic = async (title) => {
    await lena.goto(BASE + '/sonstiges');
    await lena.getByRole('link', { name: 'Neuer Punkt' }).click();
    await lena.fill('#title', title);
    await lena.getByRole('button', { name: 'Punkt anlegen' }).click();
    await lena.waitForURL(/\/sonstiges\/[0-9a-f-]{36}$/);
    return lena.url();
  };
  const topicUrl = await newTopic('Schlüsselliste aktualisieren');
  const topicId = topicUrl.split('/').pop();
  assert((await lena.getByRole('link', { name: /Zeitplan|Feedback/ }).count()) === 0, 'Punkt zeigt Zeitplan oder Feedback');
  await lena.locator('.bn-editor').click();
  await lena.keyboard.type('Wer hat welchen Schlüssel?');
  await lena.keyboard.press('Enter');
  await lena.keyboard.type('/Aufgabe');
  await lena.getByRole('option', { name: /Aufgabe/ }).first().click();
  const dialog = lena.getByRole('dialog');
  await dialog.locator('input[name=title]').fill('Schlüssel zählen');
  await dialog.locator('button[type=submit]').click();
  await lena.locator('[data-task-block]').getByText('Schlüssel zählen').waitFor();
  await lena.getByText(/Gespeichert um/).waitFor();
  const planners = lena.locator('form', { has: lena.getByRole('button', { name: 'Verantwortliche speichern' }) });
  await planners.getByText('Tim Teamer', { exact: true }).click();
  await planners.getByRole('button', { name: 'Verantwortliche speichern' }).click();
  await lena.getByText('Gespeichert.', { exact: true }).waitFor();
  log('Punkt mit Beschreibung, Aufgabe und Verantwortlichem angelegt');

  // Alte/gemeinsame Links auf /aktionen leiten weiter; unter Aktionen taucht der Punkt nicht auf
  await lena.goto(`${BASE}/aktionen/${topicId}?tab=planung`);
  await lena.waitForURL('**/sonstiges/' + topicId);
  await lena.goto(BASE + '/aktionen?ansicht=ideen');
  await lena.getByRole('link', { name: 'Ideen', exact: true }).waitFor();
  await lena.waitForLoadState('networkidle');
  assert((await lena.getByText('Schlüsselliste aktualisieren').count()) === 0, 'Punkt taucht unter Ideen auf');

  // ---------------------------------------------------------------- Kanban-Board
  await newTopic('Gruppenkasse einführen');
  const column = (page, name) => page.getByRole('region', { name, exact: true });
  const card = (page, col, title) => column(page, col).getByRole('listitem').filter({ hasText: title });
  const titles = (page, col) => column(page, col).locator('[data-card] a').allInnerTexts();
  const saved = (page) => page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/sonstiges'));
  await lena.goto(BASE + '/sonstiges');
  await card(lena, 'Offen', 'Schlüsselliste aktualisieren').getByText('0/1').waitFor();
  await card(lena, 'Offen', 'Schlüsselliste aktualisieren').getByText('Tim Teamer').waitFor();
  await Promise.all([saved(lena), card(lena, 'Offen', 'Gruppenkasse').dragTo(column(lena, 'In Arbeit'))]);
  await lena.reload();
  await card(lena, 'In Arbeit', 'Gruppenkasse einführen').waitFor();
  // Vor eine andere Karte ziehen: Reihenfolge bleibt erhalten
  await Promise.all([
    saved(lena),
    card(lena, 'Offen', 'Schlüsselliste').dragTo(card(lena, 'In Arbeit', 'Gruppenkasse'), { targetPosition: { x: 40, y: 4 } }),
  ]);
  await lena.reload();
  await card(lena, 'In Arbeit', 'Schlüsselliste').waitFor();
  assert((await titles(lena, 'In Arbeit')).join('|') === 'Schlüsselliste aktualisieren|Gruppenkasse einführen', 'Reihenfolge falsch: ' + (await titles(lena, 'In Arbeit')));
  log('Karten zwischen Spalten und innerhalb der Reihenfolge gezogen');

  // Mobil: über die untere Leiste öffnen, mit dem Pfeil-Menü verschieben
  await tim.goto(BASE + '/uebersicht');
  await tim.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('link', { name: 'Sonstiges' }).click();
  await tim.waitForURL('**/sonstiges');
  await Promise.all([saved(tim), tim.getByLabel('„Schlüsselliste aktualisieren“ verschieben').selectOption({ label: 'Offen' })]);
  await tim.reload();
  await card(tim, 'Offen', 'Schlüsselliste').waitFor();
  log('Tim verschiebt mobil über das Menü');

  // ---------------------------------------------------------------- Leiterrunde
  await lena.goto(BASE + '/leiterrunde');
  const form = lena.locator('form', { has: lena.locator('input[name=autoAgenda]') });
  await form.locator('input[name=title]').fill('Orga-Runde');
  await form.locator('input[name=date]').fill('2027-11-08');
  await form.locator('button[type=submit]').click();
  await lena.waitForURL(/\/leiterrunde\/[0-9a-f-]{36}$/);
  const meetingUrl = lena.url();
  await lena.getByRole('listitem').filter({ hasText: 'Schlüsselliste aktualisieren' }).getByText('Sonstiges', { exact: true }).waitFor();
  log('Agenda-Vorschlag enthält den offenen Punkt');

  await newTopic('Vereinsheim streichen');
  const option = await lena.locator('select[name=meetingId] option', { hasText: 'Orga-Runde' }).getAttribute('value');
  await lena.selectOption('select[name=meetingId]', option);
  await lena.getByRole('button', { name: 'Auf die Agenda' }).click();
  await lena.getByRole('link', { name: /Orga-Runde/ }).waitFor();
  log('Punkt von seiner Seite aus eingeplant');

  await lena.goto(meetingUrl);
  await lena.getByRole('link', { name: /Schlüsselliste aktualisieren/ }).click();
  await lena.getByRole('heading', { name: /Schlüsselliste aktualisieren/ }).waitFor();
  await lena.getByText('Wer hat welchen Schlüssel?').waitFor();
  assert((await lena.getByRole('navigation', { name: 'Bereiche' }).count()) === 0, 'Punkt zeigt Aktions-Bereiche im Ablauf');
  await lena.getByRole('button', { name: 'Punkt abschließen' }).click();
  await lena.getByRole('button', { name: 'Wieder öffnen' }).waitFor();
  await lena.goto(BASE + '/sonstiges');
  await card(lena, 'Erledigt', 'Schlüsselliste aktualisieren').waitFor();
  log('Punkt im Ablauf besprochen und abgeschlossen');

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
  const more = tim.getByRole('dialog', { name: 'Mehr' });
  await tim.getByRole('button', { name: 'Mehr' }).click();
  await more.getByRole('link', { name: 'Meine Aufgaben' }).waitFor();
  await more.getByRole('link', { name: 'Wiki' }).click();
  await tim.waitForURL('**/wiki');
  await more.waitFor({ state: 'hidden' });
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

  // ---------------------------------------------------------------- Inventar
  await tim.goto(BASE + '/inventar');
  await tim.getByText('Noch nichts im Inventar').waitFor();
  const newItem = async (fields) => {
    await tim.goto(BASE + '/inventar/neu');
    for (const [k, v] of Object.entries(fields)) await tim.fill('#' + k, v);
    await tim.getByRole('button', { name: 'Hinzufügen' }).click();
    await tim.waitForURL('**/inventar');
  };
  await newItem({ name: 'Bierzeltgarnitur', quantity: '6', category: 'Möbel', location: 'Keller' });
  await newItem({ name: 'Beamer', category: 'Technik', lentTo: 'KjG' });
  await tim.getByRole('link', { name: /^6 Stück.*Bierzeltgarnitur.*Keller/ }).click();
  await tim.waitForURL(/\/inventar\/[0-9a-f-]{36}$/);
  // Next hält die vorige Seite versteckt im DOM, daher nur sichtbare Felder ansprechen
  await tim.locator('#condition:visible').selectOption('reparatur');
  await tim.locator('#quantity:visible').fill('5');
  assert((await tim.getByRole('button', { name: 'Gegenstand löschen' }).count()) === 0, 'Tim darf Inventar löschen');
  await tim.getByRole('button', { name: 'Speichern' }).click();
  await tim.waitForURL('**/inventar');
  await tim.getByRole('link', { name: /^5 Stück.*Muss repariert werden/ }).waitFor();
  log('Inventar mobil angelegt und bearbeitet');

  await lena.goto(BASE + '/inventar');
  await lena.getByRole('link', { name: 'Ausgeliehen', exact: true }).click();
  await lena.waitForURL('**/inventar?ansicht=ausgeliehen');
  await lena.getByText('Bierzeltgarnitur').waitFor({ state: 'detached' });
  await lena.getByText('Ausgeliehen an KjG').waitFor();
  await lena.goto(BASE + '/inventar?suche=keller');
  await lena.getByText('1 Treffer').waitFor();
  await lena.getByRole('link', { name: /Bierzeltgarnitur/ }).click();
  lena.once('dialog', (d) => d.accept());
  await lena.getByRole('button', { name: 'Gegenstand löschen' }).click();
  await lena.waitForURL('**/inventar');
  await lena.getByRole('link', { name: /Beamer/ }).waitFor();
  assert((await lena.getByText('Bierzeltgarnitur').count()) === 0, 'Gegenstand nicht gelöscht');
  log('Filter, Suche und Löschen im Inventar');

  await b.close();
  console.log('PHASE 6 OK');
})().catch((e) => {
  console.error('FEHLER', e);
  process.exit(1);
});
