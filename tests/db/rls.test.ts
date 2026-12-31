/**
 * Mandantentrennung & Rechte – RLS-Tests direkt gegen Postgres.
 *
 * Voraussetzung: TEST_DATABASE_URL zeigt auf eine LEERE Test-Datenbank (z. B. eigener Neon-Branch
 * oder lokales Postgres). Die Tests spielen alle Migrationen selbst ein. Niemals gegen Produktion!
 *
 *   TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/juna_test npm run test:db
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;
const root = join(__dirname, "..", "..");

const ids = {
  orgA: "aaaaaaaa-0000-0000-0000-000000000001",
  orgB: "bbbbbbbb-0000-0000-0000-000000000001",
  adminA: "aaaaaaaa-0000-0000-0000-0000000000a1",
  memberA: "aaaaaaaa-0000-0000-0000-0000000000b1",
  deactivatedA: "aaaaaaaa-0000-0000-0000-0000000000c1",
  memberB: "bbbbbbbb-0000-0000-0000-0000000000b1",
  superadmin: "99999999-0000-0000-0000-000000000001",
};

let db: Client;

/** Führt fn wie die App aus (src/db → withUser): app.user_id + Rolle juna_app, danach Rollback. */
async function asUser<T>(userId: string | null, fn: (c: Client) => Promise<T>): Promise<T> {
  await db.query("begin");
  try {
    if (userId) await db.query("select set_config('app.user_id', $1, true)", [userId]);
    await db.query("set local role juna_app");
    return await fn(db);
  } finally {
    await db.query("rollback");
  }
}

/** Erwartet, dass die Abfrage mit einem Rechtefehler scheitert. */
async function expectDenied(p: Promise<unknown>) {
  await expect(p).rejects.toThrow(/permission denied|row-level security/i);
}

describe.skipIf(!url)("RLS / Mandantentrennung", () => {
  beforeAll(async () => {
    db = new Client({ connectionString: url });
    await db.connect();
    const migDir = join(root, "db/migrations");
    for (const f of readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort()) {
      await db.query(readFileSync(join(migDir, f), "utf8"));
    }

    const users = [ids.adminA, ids.memberA, ids.deactivatedA, ids.memberB, ids.superadmin];
    for (const id of users) {
      await db.query(`insert into auth."user" (id, name, email) values ($1, $1, $1 || '@test.de')`, [id]);
    }

    await db.query(
      `insert into public.organizations (id, name) values ($1, 'Leiterrunde A'), ($2, 'Leiterrunde B')`,
      [ids.orgA, ids.orgB],
    );
    await db.query(
      `insert into public.profiles (id, org_id, role, status, display_name, email, is_superadmin) values
        ($1, $5, 'admin',  'active',      'Admin A',   'admin-a@test.de',  false),
        ($2, $5, 'member', 'active',      'Mitglied A','member-a@test.de', false),
        ($3, $5, 'member', 'deactivated', 'Ehemalig A','old-a@test.de',    false),
        ($4, $6, 'member', 'active',      'Mitglied B','member-b@test.de', false),
        ($7, null, 'member', 'active',    'Plattform', 'apps@test.de',     true)`,
      [ids.adminA, ids.memberA, ids.deactivatedA, ids.memberB, ids.orgA, ids.orgB, ids.superadmin],
    );
    await db.query(
      `insert into public.organization_applications (org_name, contact_name, contact_email)
       values ('Neue Runde', 'Max Muster', 'max@test.de')`,
    );
    await db.query(
      `insert into public.module_permissions (org_id, user_id, module, can_read) values ($1, $2, 'kasse', true)`,
      [ids.orgB, ids.memberB],
    );
  });

  // --- Phase 2: Aktionen / Reihen ---------------------------------------
  const seriesA = "aaaaaaaa-1111-0000-0000-000000000001";
  const seriesB = "bbbbbbbb-1111-0000-0000-000000000001";
  const actionA = "aaaaaaaa-2222-0000-0000-000000000001";
  const actionB = "bbbbbbbb-2222-0000-0000-000000000001";
  beforeAll(async () => {
    await db.query(
      `insert into public.action_series (id, org_id, name) values ($1, $2, 'Kuchenverkauf'), ($3, $4, 'Kuchenverkauf')`,
      [seriesA, ids.orgA, seriesB, ids.orgB],
    );
    await db.query(
      `insert into public.actions (id, org_id, series_id, title, date) values
        ($1, $2, $3, 'Kuchenverkauf Ostern', '2027-04-04'),
        ($4, $5, $6, 'Geheime Aktion B', '2027-05-01')`,
      [actionA, ids.orgA, seriesA, actionB, ids.orgB, seriesB],
    );
  });

  afterAll(async () => {
    await db?.end();
  });

  it("ohne User-Kontext sieht juna_app nichts", async () => {
    for (const table of ["organizations", "profiles", "organization_applications", "platform_settings"]) {
      const rows = await asUser(null, async (c) => (await c.query(`select * from public.${table}`)).rows);
      expect(rows).toHaveLength(0);
    }
  });

  it("Mitglied sieht nur die eigene Organisation", async () => {
    const rows = await asUser(ids.memberA, async (c) => (await c.query("select id from public.organizations")).rows);
    expect(rows.map((r) => r.id)).toEqual([ids.orgA]);
  });

  it("Mitglied sieht nur Profile der eigenen Organisation", async () => {
    const rows = await asUser(ids.memberA, async (c) => (await c.query("select id from public.profiles")).rows);
    const seen = rows.map((r) => r.id).sort();
    expect(seen).toEqual([ids.adminA, ids.memberA, ids.deactivatedA].sort());
    expect(seen).not.toContain(ids.memberB);
    expect(seen).not.toContain(ids.superadmin);
  });

  it("gezielter Zugriff auf fremde Organisation liefert nichts", async () => {
    const rows = await asUser(ids.memberA, async (c) =>
      (await c.query("select * from public.profiles where org_id = $1", [ids.orgB])).rows,
    );
    expect(rows).toHaveLength(0);
  });

  it("Modulberechtigungen fremder Organisationen sind unsichtbar", async () => {
    const rows = await asUser(ids.memberA, async (c) => (await c.query("select * from public.module_permissions")).rows);
    expect(rows).toHaveLength(0);
  });

  it("deaktivierter User sieht keine Organisationsdaten mehr", async () => {
    const orgs = await asUser(ids.deactivatedA, async (c) => (await c.query("select id from public.organizations")).rows);
    const profiles = await asUser(ids.deactivatedA, async (c) => (await c.query("select id from public.profiles")).rows);
    expect(orgs).toHaveLength(0);
    expect(profiles.map((r) => r.id)).toEqual([ids.deactivatedA]);
  });

  it("User kann eigene Rolle, Org oder Superadmin-Flag nicht ändern", async () => {
    await asUser(ids.memberA, async (c) => {
      await expectDenied(c.query("update public.profiles set role = 'admin' where id = $1", [ids.memberA]));
    });
    await asUser(ids.memberA, async (c) => {
      await expectDenied(c.query("update public.profiles set is_superadmin = true where id = $1", [ids.memberA]));
    });
    await asUser(ids.memberA, async (c) => {
      await expectDenied(c.query("update public.profiles set org_id = $2 where id = $1", [ids.memberA, ids.orgB]));
    });
    await asUser(ids.memberA, async (c) => {
      await expectDenied(c.query("update public.profiles set status = 'active' where id = $1", [ids.memberA]));
    });
  });

  it("User kann eigene Einstellungen ändern, aber keine fremden Profile", async () => {
    const own = await asUser(ids.memberA, async (c) =>
      (await c.query("update public.profiles set display_name = 'Neu', reminder_time = '19:30' where id = $1", [ids.memberA])).rowCount,
    );
    expect(own).toBe(1);
    const sameOrg = await asUser(ids.memberA, async (c) =>
      (await c.query("update public.profiles set display_name = 'Hack' where id = $1", [ids.adminA])).rowCount,
    );
    expect(sameOrg).toBe(0);
    const otherOrg = await asUser(ids.memberA, async (c) =>
      (await c.query("update public.profiles set display_name = 'Hack' where id = $1", [ids.memberB])).rowCount,
    );
    expect(otherOrg).toBe(0);
  });

  it("Erinnerungszeit nur in 15-Minuten-Schritten", async () => {
    await asUser(ids.memberA, async (c) => {
      await expect(
        c.query("update public.profiles set reminder_time = '19:07' where id = $1", [ids.memberA]),
      ).rejects.toThrow(/profiles_reminder_quarter_hour/);
    });
  });

  it("nur Admins bearbeiten die Organisation – und nur die eigene", async () => {
    const member = await asUser(ids.memberA, async (c) =>
      (await c.query("update public.organizations set name = 'X' where id = $1", [ids.orgA])).rowCount,
    );
    expect(member).toBe(0);
    const admin = await asUser(ids.adminA, async (c) =>
      (await c.query("update public.organizations set name = 'Leiterrunde A+' where id = $1", [ids.orgA])).rowCount,
    );
    expect(admin).toBe(1);
    const foreign = await asUser(ids.adminA, async (c) =>
      (await c.query("update public.organizations set name = 'X' where id = $1", [ids.orgB])).rowCount,
    );
    expect(foreign).toBe(0);
    await asUser(ids.adminA, async (c) => {
      await expectDenied(c.query("update public.organizations set status = 'suspended' where id = $1", [ids.orgA]));
    });
  });

  it("niemand außer Service-Role legt Organisationen oder Profile an", async () => {
    await asUser(ids.adminA, async (c) => {
      await expectDenied(c.query("insert into public.organizations (name) values ('Fake')"));
    });
    await asUser(ids.adminA, async (c) => {
      await expectDenied(
        c.query(
          "insert into public.profiles (id, org_id, display_name, email) values (gen_random_uuid(), $1, 'x', 'x@x.de')",
          [ids.orgA],
        ),
      );
    });
  });

  it("Anträge und Plattform-Einstellungen nur für Superadmin", async () => {
    const memberApps = await asUser(ids.adminA, async (c) =>
      (await c.query("select * from public.organization_applications")).rows,
    );
    expect(memberApps).toHaveLength(0);
    const superApps = await asUser(ids.superadmin, async (c) =>
      (await c.query("select * from public.organization_applications")).rows,
    );
    expect(superApps).toHaveLength(1);

    const memberSettings = await asUser(ids.adminA, async (c) =>
      (await c.query("select * from public.platform_settings")).rows,
    );
    expect(memberSettings).toHaveLength(0);
    await asUser(ids.adminA, async (c) => {
      await expectDenied(c.query(`insert into public.platform_settings (key, value) values ('x', '{}')`));
    });
  });

  it("juna_app hat keinen Zugriff auf Auth-Tabellen (Passwort-Hashes, Sessions)", async () => {
    for (const table of ['auth."user"', "auth.session", "auth.account", "auth.verification"]) {
      await asUser(ids.superadmin, async (c) => {
        await expectDenied(c.query(`select * from ${table}`));
      });
    }
  });

  it("Modulberechtigung kann nicht org-fremd verknüpft werden", async () => {
    await expect(
      db.query(`insert into public.module_permissions (org_id, user_id, module, can_read) values ($1, $2, 'mitgliederliste', true)`, [
        ids.orgA,
        ids.memberB,
      ]),
    ).rejects.toThrow(/foreign key/);
  });

  it("Aktionen und Reihen: nur die der eigenen Organisation sichtbar", async () => {
    const actions = await asUser(ids.memberA, async (c) => (await c.query("select id from public.actions")).rows);
    expect(actions.map((r) => r.id)).toEqual([actionA]);
    const series = await asUser(ids.memberA, async (c) => (await c.query("select id from public.action_series")).rows);
    expect(series.map((r) => r.id)).toEqual([seriesA]);
    const direct = await asUser(ids.memberA, async (c) =>
      (await c.query("select * from public.actions where id = $1", [actionB])).rows,
    );
    expect(direct).toHaveLength(0);
  });

  it("Mitglied legt Aktionen nur in der eigenen Organisation an (created_by automatisch)", async () => {
    const row = await asUser(ids.memberA, async (c) =>
      (await c.query(
        `insert into public.actions (org_id, title, date) values ($1, 'Waffelessen', '2027-02-14') returning created_by`,
        [ids.orgA],
      )).rows[0],
    );
    expect(row.created_by).toBe(ids.memberA);
    await asUser(ids.memberA, async (c) => {
      await expectDenied(
        c.query(`insert into public.actions (org_id, title, date) values ($1, 'Fremd', '2027-02-14')`, [ids.orgB]),
      );
    });
  });

  it("Aktion kann nicht mit einer Reihe einer fremden Organisation verknüpft werden", async () => {
    await asUser(ids.memberA, async (c) => {
      await expect(
        c.query(`insert into public.actions (org_id, series_id, title, date) values ($1, $2, 'Fremde Reihe', '2027-01-01')`, [
          ids.orgA,
          seriesB,
        ]),
      ).rejects.toThrow(/foreign key|permission denied/);
    });
  });

  it("Mitglied bearbeitet Aktionen der eigenen Org, aber nicht org_id oder fremde", async () => {
    const own = await asUser(ids.memberA, async (c) =>
      (await c.query(`update public.actions set title = 'Kuchenverkauf Ostern 2027' where id = $1 returning updated_by`, [actionA])).rows,
    );
    expect(own).toHaveLength(1);
    expect(own[0].updated_by).toBe(ids.memberA);
    const foreign = await asUser(ids.memberA, async (c) =>
      (await c.query(`update public.actions set title = 'Hack' where id = $1`, [actionB])).rowCount,
    );
    expect(foreign).toBe(0);
    await asUser(ids.memberA, async (c) => {
      await expectDenied(c.query(`update public.actions set org_id = $2 where id = $1`, [actionA, ids.orgB]));
    });
  });

  it("nur Admins löschen Aktionen und Reihen", async () => {
    const member = await asUser(ids.memberA, async (c) =>
      (await c.query(`delete from public.actions where id = $1`, [actionA])).rowCount,
    );
    expect(member).toBe(0);
    const admin = await asUser(ids.adminA, async (c) =>
      (await c.query(`delete from public.actions where id = $1`, [actionA])).rowCount,
    );
    expect(admin).toBe(1);
    const foreign = await asUser(ids.adminA, async (c) =>
      (await c.query(`delete from public.actions where id = $1`, [actionB])).rowCount,
    );
    expect(foreign).toBe(0);
  });

  it("Löschen einer Reihe behält die Aktionen (series_id wird null)", async () => {
    const remaining = await asUser(ids.adminA, async (c) => {
      await c.query(`delete from public.action_series where id = $1`, [seriesA]);
      return (await c.query(`select series_id from public.actions where id = $1`, [actionA])).rows;
    });
    expect(remaining).toEqual([{ series_id: null }]);
  });

  it("Aktion ohne Datum nur als Idee", async () => {
    await asUser(ids.memberA, async (c) => {
      await expect(
        c.query(`insert into public.actions (org_id, title, status) values ($1, 'Ohne Datum', 'geplant')`, [ids.orgA]),
      ).rejects.toThrow(/actions_date_required/);
    });
    const idea = await asUser(ids.memberA, async (c) =>
      (await c.query(`insert into public.actions (org_id, title, status) values ($1, 'Kinderdisco?', 'idee')`, [ids.orgA])).rowCount,
    );
    expect(idea).toBe(1);
  });

  // --- Phase 3: Planung --------------------------------------------------
  it("Planung: Zeitplan, Teilnahme, Aufgaben, Feedback nur innerhalb der Organisation", async () => {
    // Fixture als Owner: Aktion in A (ohne Reihe), Aktion B existiert schon
    const actA = "aaaaaaaa-3333-0000-0000-000000000001";
    await db.query(`insert into public.actions (id, org_id, title, date) values ($1, $2, 'Zeltlager', '2027-07-10')`, [actA, ids.orgA]);
    try {
      // Mitglied A legt Slot, Teilnahme, Aufgabe, Feedback an
      const res = await asUser(ids.memberA, async (c) => {
        const slot = (await c.query(
          `insert into public.action_slots (org_id, action_id, title, starts_at, ends_at) values ($1, $2, 'Aufbau', '2027-07-10 09:00', '2027-07-10 11:00') returning id`,
          [ids.orgA, actA],
        )).rows[0].id;
        await c.query(`insert into public.action_participants (org_id, action_id, user_id, status) values ($1, $2, $3, 'dabei')`, [ids.orgA, actA, ids.adminA]);
        await c.query(`update public.action_participants set status = 'vielleicht' where action_id = $1 and user_id = $2`, [actA, ids.adminA]);
        const task = (await c.query(
          `insert into public.tasks (org_id, action_id, title, due_days_before) values ($1, $2, 'Plakat drucken', 14) returning id, created_by`,
          [ids.orgA, actA],
        )).rows[0];
        await c.query(`insert into public.task_assignees (org_id, task_id, user_id) values ($1, $2, $3)`, [ids.orgA, task.id, ids.memberA]);
        const fb = (await c.query(
          `insert into public.feedback (org_id, action_id, kind, text) values ($1, $2, 'naechstes_mal', 'Mehr Kuchen') returning author_id`,
          [ids.orgA, actA],
        )).rows[0];
        const hist = (await c.query(
          `select old_status, new_status, changed_by from public.participation_history where action_id = $1 order by id`,
          [actA],
        )).rows;
        return { slot, task, fb, hist };
      });
      expect(res.task.created_by).toBe(ids.memberA);
      expect(res.fb.author_id).toBe(ids.memberA);
      expect(res.hist).toEqual([
        { old_status: null, new_status: "dabei", changed_by: ids.memberA },
        { old_status: "dabei", new_status: "vielleicht", changed_by: ids.memberA },
      ]);

      // Fremde Organisation: weder sehen noch verknüpfen
      await db.query(`insert into public.action_slots (org_id, action_id, title, starts_at, ends_at) values ($1, $2, 'Slot A', '2027-07-10 12:00', '2027-07-10 13:00')`, [ids.orgA, actA]);
      const seen = await asUser(ids.memberB, async (c) => ({
        slots: (await c.query(`select * from public.action_slots where action_id = $1`, [actA])).rows,
        hist: (await c.query(`select * from public.participation_history where action_id = $1`, [actA])).rows,
      }));
      expect(seen.slots).toHaveLength(0);
      expect(seen.hist).toHaveLength(0);
      // B kann sich nicht in eine Aktion von A eintragen (RLS bzw. org-sicherer Fremdschlüssel)
      await asUser(ids.memberB, async (c) => {
        await expect(
          c.query(`insert into public.action_participants (org_id, action_id, user_id, status) values ($1, $2, $3, 'dabei')`, [ids.orgB, actA, ids.memberB]),
        ).rejects.toThrow(/foreign key|permission denied|row-level security/);
      });
      await asUser(ids.memberB, async (c) => {
        await expectDenied(
          c.query(`insert into public.action_participants (org_id, action_id, user_id, status) values ($1, $2, $3, 'dabei')`, [ids.orgA, actA, ids.memberB]),
        );
      });
      // Org A kann kein Mitglied aus B eintragen (FK user/org)
      await asUser(ids.memberA, async (c) => {
        await expect(
          c.query(`insert into public.action_participants (org_id, action_id, user_id, status) values ($1, $2, $3, 'dabei')`, [ids.orgA, actA, ids.memberB]),
        ).rejects.toThrow(/foreign key/);
      });
      // Historie ist nur lesbar
      await asUser(ids.memberA, async (c) => {
        await expectDenied(c.query(`delete from public.participation_history where action_id = $1`, [actA]));
      });
    } finally {
      // Kaskade inkl. Teilnahmen/Historie darf beim Löschen der Aktion nicht scheitern
      await db.query(`delete from public.actions where id = $1`, [actA]);
    }
  });

  it("Feedback: nur Autor*in oder Admin ändern/löschen; Autor nicht fälschbar", async () => {
    const actA = "aaaaaaaa-3333-0000-0000-000000000002";
    await db.query(`insert into public.actions (id, org_id, title, date) values ($1, $2, 'Kinderkino', '2027-03-01')`, [actA, ids.orgA]);
    const fbId = (await db.query(
      `insert into public.feedback (org_id, action_id, kind, text, author_id) values ($1, $2, 'gut', 'Toller Film', $3) returning id`,
      [ids.orgA, actA, ids.adminA],
    )).rows[0].id;
    try {
      const byMember = await asUser(ids.memberA, async (c) => (await c.query(`delete from public.feedback where id = $1`, [fbId])).rowCount);
      expect(byMember).toBe(0);
      await asUser(ids.memberA, async (c) => {
        await expectDenied(
          c.query(`insert into public.feedback (org_id, action_id, kind, text, author_id) values ($1, $2, 'gut', 'Fake', $3)`, [ids.orgA, actA, ids.adminA]),
        );
      });
      const byAdmin = await asUser(ids.adminA, async (c) => (await c.query(`update public.feedback set text = 'Sehr toller Film' where id = $1`, [fbId])).rowCount);
      expect(byAdmin).toBe(1);
    } finally {
      await db.query(`delete from public.actions where id = $1`, [actA]);
    }
  });

  // --- Phase 4: Treffen & Dateien -----------------------------------------
  // Hinweis: asUser() rollt zurück – dauerhafte Fixtures daher als Owner anlegen.
  it("Sonstiges (kind = thema): ohne Termin und Reihe; Art nachträglich nicht änderbar", async () => {
    await asUser(ids.memberA, async (c) => {
      const { rows } = await c.query(
        `insert into public.actions (org_id, title, kind) values ($1, 'Schlüsselliste', 'thema') returning status, date`,
        [ids.orgA],
      );
      expect(rows[0]).toMatchObject({ status: "geplant", date: null });
    });
    await asUser(ids.memberA, async (c) => {
      await expect(
        c.query(`insert into public.actions (org_id, title, kind, date) values ($1, 'Mit Datum', 'thema', '2027-01-01')`, [ids.orgA]),
      ).rejects.toThrow(/actions_topic_shape/);
    });
    await asUser(ids.memberA, async (c) => {
      await expectDenied(c.query(`update public.actions set kind = 'thema' where id = $1`, [actionA]));
    });
  });

  it("Wiki: nur die eigene Organisation; alle schreiben, löschen nur Admins", async () => {
    const pageA = "aaaaaaaa-5555-0000-0000-000000000001";
    await db.query(`insert into public.wiki_pages (id, org_id, title, category) values ($1, $2, 'Schlüssel', 'Räume')`, [pageA, ids.orgA]);
    try {
      expect(await asUser(ids.memberB, async (c) => (await c.query(`select id from public.wiki_pages`)).rows)).toEqual([]);
      const foreign = await asUser(ids.memberB, async (c) => (await c.query(`update public.wiki_pages set title = 'Gekapert' where id = $1`, [pageA])).rowCount);
      expect(foreign).toBe(0);
      await asUser(ids.memberB, async (c) => {
        await expectDenied(c.query(`insert into public.wiki_pages (org_id, title) values ($1, 'Eingeschleust')`, [ids.orgA]));
      });
      await asUser(ids.memberA, async (c) => {
        const { rows } = await c.query(`update public.wiki_pages set title = 'Schlüssel neu' where id = $1 returning updated_by`, [pageA]);
        expect(rows).toEqual([{ updated_by: ids.memberA }]);
        await expectDenied(c.query(`update public.wiki_pages set org_id = $2 where id = $1`, [pageA, ids.orgB]));
      });
      expect(await asUser(ids.deactivatedA, async (c) => (await c.query(`select id from public.wiki_pages`)).rows)).toEqual([]);
      const byMember = await asUser(ids.memberA, async (c) => (await c.query(`delete from public.wiki_pages where id = $1`, [pageA])).rowCount);
      const byAdmin = await asUser(ids.adminA, async (c) => (await c.query(`delete from public.wiki_pages where id = $1`, [pageA])).rowCount);
      expect([byMember, byAdmin]).toEqual([0, 1]);
    } finally {
      await db.query(`delete from public.wiki_pages where id = $1`, [pageA]);
    }
  });

  it("Inventar: nur die eigene Organisation; alle schreiben, löschen nur Admins", async () => {
    const itemA = "aaaaaaaa-6666-0000-0000-000000000001";
    await db.query(`insert into public.inventory_items (id, org_id, name, quantity) values ($1, $2, 'Zelt', 4)`, [itemA, ids.orgA]);
    try {
      expect(await asUser(ids.memberB, async (c) => (await c.query(`select id from public.inventory_items`)).rows)).toEqual([]);
      const foreign = await asUser(ids.memberB, async (c) => (await c.query(`update public.inventory_items set quantity = 0 where id = $1`, [itemA])).rowCount);
      expect(foreign).toBe(0);
      await asUser(ids.memberB, async (c) => {
        await expectDenied(c.query(`insert into public.inventory_items (org_id, name) values ($1, 'Eingeschleust')`, [ids.orgA]));
      });
      await asUser(ids.memberA, async (c) => {
        const { rows } = await c.query(`update public.inventory_items set lent_to = 'KjG' where id = $1 returning updated_by`, [itemA]);
        expect(rows).toEqual([{ updated_by: ids.memberA }]);
        await expectDenied(c.query(`update public.inventory_items set org_id = $2 where id = $1`, [itemA, ids.orgB]));
      });
      expect(await asUser(ids.deactivatedA, async (c) => (await c.query(`select id from public.inventory_items`)).rows)).toEqual([]);
      const byMember = await asUser(ids.memberA, async (c) => (await c.query(`delete from public.inventory_items where id = $1`, [itemA])).rowCount);
      const byAdmin = await asUser(ids.adminA, async (c) => (await c.query(`delete from public.inventory_items where id = $1`, [itemA])).rowCount);
      expect([byMember, byAdmin]).toEqual([0, 1]);
    } finally {
      await db.query(`delete from public.inventory_items where id = $1`, [itemA]);
    }
  });

  it("Finanzen: nur die eigene Organisation; ändern und löschen nur Ersteller oder Admin", async () => {
    const byAdmin = "aaaaaaaa-7777-0000-0000-000000000001";
    const byMember = "aaaaaaaa-7777-0000-0000-000000000002";
    const actionB = "bbbbbbbb-7777-0000-0000-0000000000a1";
    await db.query(`insert into public.actions (id, org_id, title, status) values ($1, $2, 'Fremd', 'idee')`, [actionB, ids.orgB]);
    await db.query(
      `insert into public.finance_entries (id, org_id, kind, title, amount_cents, date, created_by) values
        ($1, $3, 'einnahme', 'Zuschuss', 5000, '2027-01-01', $4), ($2, $3, 'ausgabe', 'Kreide', 300, '2027-01-02', $5)`,
      [byAdmin, byMember, ids.orgA, ids.adminA, ids.memberA],
    );
    const insert = `insert into public.finance_entries (org_id, kind, title, amount_cents, date, action_id, paid_by, created_by) values ($1, 'ausgabe', 'Test', 100, '2027-01-03', $2, $3, $4)`;
    const update = `update public.finance_entries set amount_cents = 1 where id = $1`;
    const remove = `delete from public.finance_entries where id = $1`;
    const affected = (user: string, q: string, id: string) => asUser(user, async (c) => (await c.query(q, [id])).rowCount);
    try {
      const visible = (user: string) => asUser(user, async (c) => (await c.query(`select id from public.finance_entries`)).rowCount);
      expect([await visible(ids.memberA), await visible(ids.memberB), await visible(ids.deactivatedA)]).toEqual([2, 0, 0]);
      for (const q of [update, remove]) {
        expect(await affected(ids.memberB, q, byMember)).toBe(0);
        expect(await affected(ids.memberA, q, byAdmin)).toBe(0);
        expect(await affected(ids.memberA, q, byMember)).toBe(1);
        expect(await affected(ids.adminA, q, byMember)).toBe(1);
      }
      expect(await asUser(ids.memberA, async (c) => (await c.query(insert, [ids.orgA, null, ids.adminA, ids.memberA])).rowCount)).toBe(1);
      await asUser(ids.memberB, async (c) => expectDenied(c.query(insert, [ids.orgA, null, null, ids.memberB])));
      // Nicht im Namen anderer buchen, keine fremden Aktionen oder Personen zuordnen
      await asUser(ids.memberA, async (c) => expectDenied(c.query(insert, [ids.orgA, null, null, ids.adminA])));
      await asUser(ids.memberA, async (c) => expect(c.query(insert, [ids.orgA, actionB, null, ids.memberA])).rejects.toThrow(/foreign key/i));
      await asUser(ids.memberA, async (c) => expect(c.query(insert, [ids.orgA, null, ids.memberB, ids.memberA])).rejects.toThrow(/foreign key/i));
      await asUser(ids.memberA, async (c) => expectDenied(c.query(`update public.finance_entries set created_by = $2 where id = $1`, [byMember, ids.adminA])));
    } finally {
      await db.query(`delete from public.finance_entries where org_id = $1`, [ids.orgA]);
      await db.query(`delete from public.actions where id = $1`, [actionB]);
    }
  });

  it("Treffen, Agenda, Anwesenheit nur in der eigenen Organisation; Löschen nur Admins", async () => {
    const actA = "aaaaaaaa-4444-0000-0000-000000000001";
    const meetingId = "aaaaaaaa-4444-1111-0000-000000000001";
    await db.query(`insert into public.actions (id, org_id, title, date) values ($1, $2, 'Waffelessen', '2027-02-14')`, [actA, ids.orgA]);
    await db.query(`insert into public.meetings (id, org_id, title, date) values ($1, $2, 'Monatstreffen Februar', '2027-02-01')`, [meetingId, ids.orgA]);
    try {
      // Mitglied darf anlegen/planen (innerhalb einer zurückgerollten Transaktion geprüft)
      const created = await asUser(ids.memberA, async (c) => {
        const m = (await c.query(
          `insert into public.meetings (org_id, title, date, protocol_owner) values ($1, 'Jahresplanung', '2027-01-10', $2) returning id, created_by`,
          [ids.orgA, ids.memberA],
        )).rows[0];
        await c.query(`insert into public.meeting_agenda (org_id, meeting_id, action_id, kind, position) values ($1, $2, $3, 'planung', 0)`, [ids.orgA, m.id, actA]);
        await c.query(`insert into public.meeting_attendance (org_id, meeting_id, user_id, status) values ($1, $2, $3, 'anwesend')`, [ids.orgA, m.id, ids.adminA]);
        return (await c.query(`select count(*)::int n from public.meeting_agenda where meeting_id = $1`, [m.id])).rows[0].n === 1 && m.created_by === ids.memberA;
      });
      expect(created).toBe(true);
      await db.query(`insert into public.meeting_agenda (org_id, meeting_id, action_id) values ($1, $2, $3)`, [ids.orgA, meetingId, actA]);
      await db.query(`insert into public.meeting_attendance (org_id, meeting_id, user_id, status) values ($1, $2, $3, 'anwesend')`, [ids.orgA, meetingId, ids.memberA]);

      const seenByB = await asUser(ids.memberB, async (c) => ({
        meetings: (await c.query(`select id from public.meetings`)).rows,
        agenda: (await c.query(`select id from public.meeting_agenda`)).rows,
        attendance: (await c.query(`select * from public.meeting_attendance`)).rows,
      }));
      expect(seenByB).toEqual({ meetings: [], agenda: [], attendance: [] });
      const seenByA = await asUser(ids.memberA, async (c) => (await c.query(`select id from public.meeting_agenda`)).rows);
      expect(seenByA).toHaveLength(1);

      // Protokollführer muss zur Organisation gehören
      await asUser(ids.memberA, async (c) => {
        await expect(c.query(`update public.meetings set protocol_owner = $2 where id = $1`, [meetingId, ids.memberB])).rejects.toThrow(
          /foreign key/,
        );
      });
      const byMember = await asUser(ids.memberA, async (c) => (await c.query(`delete from public.meetings where id = $1`, [meetingId])).rowCount);
      expect(byMember).toBe(0);
      const byAdmin = await asUser(ids.adminA, async (c) => (await c.query(`delete from public.meetings where id = $1`, [meetingId])).rowCount);
      expect(byAdmin).toBe(1);
    } finally {
      await db.query(`delete from public.meetings where org_id = $1`, [ids.orgA]);
      await db.query(`delete from public.actions where id = $1`, [actA]);
    }
  });

  it("Dateien: Speicherpfad muss zur Org/Aktion passen, Uploader nicht fälschbar, Löschen nur Uploader/Admin", async () => {
    const actA = "aaaaaaaa-4444-0000-0000-000000000002";
    const fileId = "aaaaaaaa-4444-2222-0000-000000000001";
    const key = (org: string, name: string) => `orgs/${org}/actions/${actA}/${name}`;
    await db.query(`insert into public.actions (id, org_id, title, date) values ($1, $2, 'Ostereiersuche', '2027-03-28')`, [actA, ids.orgA]);
    await db.query(
      `insert into public.action_files (id, org_id, action_id, storage_key, filename, content_type, size_bytes, uploaded_by) values ($1, $2, $3, $4, 'plakat.pdf', 'application/pdf', 1000, $5)`,
      [fileId, ids.orgA, actA, key(ids.orgA, "plakat.pdf"), ids.adminA],
    );
    try {
      const uploaded = await asUser(ids.memberA, async (c) =>
        (await c.query(
          `insert into public.action_files (org_id, action_id, storage_key, filename, content_type, size_bytes) values ($1, $2, $3, 'flyer.png', 'image/png', 10) returning uploaded_by`,
          [ids.orgA, actA, key(ids.orgA, "flyer.png")],
        )).rows[0].uploaded_by,
      );
      expect(uploaded).toBe(ids.memberA);
      await asUser(ids.memberA, async (c) => {
        await expect(
          c.query(
            `insert into public.action_files (org_id, action_id, storage_key, filename, content_type, size_bytes) values ($1, $2, $3, 'x.pdf', 'application/pdf', 1)`,
            [ids.orgA, actA, key(ids.orgB, "x.pdf")],
          ),
        ).rejects.toThrow(/action_files_key_scope/);
      });
      await asUser(ids.memberA, async (c) => {
        await expectDenied(
          c.query(
            `insert into public.action_files (org_id, action_id, storage_key, filename, content_type, size_bytes, uploaded_by) values ($1, $2, $3, 'y.pdf', 'application/pdf', 1, $4)`,
            [ids.orgA, actA, key(ids.orgA, "y.pdf"), ids.adminA],
          ),
        );
      });
      const seenByB = await asUser(ids.memberB, async (c) => (await c.query(`select * from public.action_files`)).rows);
      expect(seenByB).toHaveLength(0);
      const seenByA = await asUser(ids.memberA, async (c) => (await c.query(`select id from public.action_files`)).rows);
      expect(seenByA).toHaveLength(1);
      const deletedByMember = await asUser(ids.memberA, async (c) => (await c.query(`delete from public.action_files where id = $1`, [fileId])).rowCount);
      expect(deletedByMember).toBe(0);
      const deletedByAdmin = await asUser(ids.adminA, async (c) => (await c.query(`delete from public.action_files where id = $1`, [fileId])).rowCount);
      expect(deletedByAdmin).toBe(1);
    } finally {
      await db.query(`delete from public.actions where id = $1`, [actA]);
    }
  });
  it("Kalender-Feeds: nur der eigene, nicht für andere anlegbar", async () => {
    await db.query(`insert into public.calendar_feeds (org_id, user_id) values ($1, $2)`, [ids.orgA, ids.adminA]);
    try {
      const seen = await asUser(ids.memberA, async (c) => (await c.query(`select user_id from public.calendar_feeds`)).rows);
      expect(seen).toEqual([]);
      const own = await asUser(ids.adminA, async (c) => (await c.query(`select user_id from public.calendar_feeds`)).rows);
      expect(own).toEqual([{ user_id: ids.adminA }]);
      // Für jemand anderen anlegen oder in fremder Org: verboten
      await asUser(ids.memberA, (c) =>
        expectDenied(c.query(`insert into public.calendar_feeds (org_id, user_id) values ($1, $2)`, [ids.orgA, ids.adminA])),
      );
      await asUser(ids.memberA, (c) =>
        expectDenied(c.query(`insert into public.calendar_feeds (org_id, user_id) values ($1, $2)`, [ids.orgB, ids.memberA])),
      );
      // Eigenen anlegen geht; fremden löschen nicht
      const created = await asUser(ids.memberA, async (c) =>
        (await c.query(`insert into public.calendar_feeds (org_id, user_id) values ($1, $2) returning id`, [ids.orgA, ids.memberA])).rowCount,
      );
      expect(created).toBe(1);
      const deleted = await asUser(ids.memberA, async (c) => (await c.query(`delete from public.calendar_feeds where user_id = $1`, [ids.adminA])).rowCount);
      expect(deleted).toBe(0);
      // last_accessed_at darf die App-Rolle nicht setzen
      await asUser(ids.adminA, (c) => expectDenied(c.query(`update public.calendar_feeds set last_accessed_at = now()`)));
    } finally {
      await db.query(`delete from public.calendar_feeds`);
    }
  });
});
