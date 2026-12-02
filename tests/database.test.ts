import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { orderBy } from "../lib/data-tables";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
const db = new PGlite({ extensions: { btree_gist } });
const ids = {
  admin: "00000000-0000-4000-8000-000000000001",
  reception: "00000000-0000-4000-8000-000000000002",
  specialist: "00000000-0000-4000-8000-000000000003",
  other: "00000000-0000-4000-8000-000000000004",
  patient: "00000000-0000-4000-8000-000000000005",
  patient2: "00000000-0000-4000-8000-000000000006",
  spec: "00000000-0000-4000-8000-000000000007",
  spec2: "00000000-0000-4000-8000-000000000008",
  appointment: "00000000-0000-4000-8000-000000000009",
};
let service: string;
async function as(
  role: keyof typeof ids | "anonymous",
  fn: () => Promise<void>,
) {
  await db.exec(
    role === "anonymous"
      ? `set role anon; select set_config('request.jwt.claim.sub','',false);`
      : `set role authenticated; select set_config('request.jwt.claim.sub','${ids[role]}',false);`,
  );
  try {
    await fn();
  } finally {
    await db.exec("reset role");
  }
}
before(async () => {
  await db.exec(
    `create schema auth;create role authenticated;create role anon;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`,
  );
  await db.exec(readFileSync("supabase/migrations/001_core.sql", "utf8"));
  await db.exec(
    readFileSync("supabase/migrations/002_center_identity.sql", "utf8"),
  );
  await db.exec(
    readFileSync("supabase/migrations/003_critical_fixes.sql", "utf8"),
  );
  await db.exec(
    `grant usage on schema public to authenticated,anon;grant select,insert,update,delete on all tables in schema public to authenticated,anon;`,
  );
  for (const key of ["admin", "reception", "specialist", "other"] as const) {
    await db.query("insert into auth.users values($1)", [ids[key]]);
    await db.query("insert into profiles(id,full_name,role) values($1,$2,$3)", [
      ids[key],
      "Test " + key,
      key === "other" ? "specialist" : key,
    ]);
  }
  await db.query(
    `insert into patients(id,full_name,guardian_name,phone) values($1,'Test One','Test Guardian','0590000001'),($2,'Test Two','Test Guardian','0590000002')`,
    [ids.patient, ids.patient2],
  );
  await db.query(
    `insert into specialists(id,profile_id,full_name,specialty) values($1,$2,'Specialist One','Therapy'),($3,$4,'Specialist Two','Therapy')`,
    [ids.spec, ids.specialist, ids.spec2, ids.other],
  );
  await db.query(
    `insert into working_hours(specialist_id,day_of_week,start_time,end_time) values($1,0,'08:00','17:00'),($2,0,'08:00','17:00')`,
    [ids.spec, ids.spec2],
  );
  service = (await db.query<{ id: string }>("select id from services limit 1"))
    .rows[0].id;
  await db.query(
    `insert into appointments(id,patient_id,specialist_id,service_id,starts_at,duration,ends_at,fee) values($1,$2,$3,$4,'2026-12-06T08:00:00Z',45,'2026-12-06T08:01:00Z',100.10)`,
    [ids.appointment, ids.patient, ids.spec, service],
  );
});
after(() => db.close());
test("migrations seed seven editable services, with no invented prices", async () => {
  const r = await db.query<{ n: number }>(
    "select count(*)::int as n from services where price is null",
  );
  assert.equal(r.rows[0].n, 7);
});
test("anonymous users cannot read or create patient data", async () =>
  as("anonymous", async () => {
    assert.equal((await db.query("select * from patients")).rows.length, 0);
    await assert.rejects(
      db.query(
        `insert into patients(full_name,guardian_name,phone) values('Blocked','Guardian','0590000000')`,
      ),
    );
  }));
test("reception can create, update, archive and search a patient but cannot change its own role", async () =>
  as("reception", async () => {
    const r = await db.query<{ id: string }>(
      `insert into patients(full_name,guardian_name,phone) values('CRUD test','Guardian','0591234567') returning id`,
    );
    const id = r.rows[0].id;
    await db.query(
      `update patients set full_name='Updated',active=false where id=$1`,
      [id],
    );
    assert.equal(
      (
        await db.query(
          `select id from patients where phone='0591234567' and not active`,
        )
      ).rows.length,
      1,
    );
    assert.equal(
      (
        await db.query(
          `update profiles set role='admin' where id=$1 returning id`,
          [ids.reception],
        )
      ).rows.length,
      0,
    );
    assert.equal(
      (await db.query(`delete from patients where id=$1 returning id`, [id]))
        .rows.length,
      0,
    );
  }));
test("specialist sees only assigned patients and appointments; no finances or audit", async () =>
  as("specialist", async () => {
    assert.equal((await db.query("select * from patients")).rows.length, 1);
    assert.equal((await db.query("select * from appointments")).rows.length, 1);
    assert.equal((await db.query("select * from payments")).rows.length, 0);
    assert.equal((await db.query("select * from audit_logs")).rows.length, 0);
    await assert.rejects(
      db.query(
        `insert into patients(full_name,guardian_name,phone) values('Blocked','Guardian','0590000000')`,
      ),
    );
    await assert.rejects(
      db.query(`update appointments set fee=1 where id=$1`, [ids.appointment]),
    );
    await db.query(`update appointments set attendance='present' where id=$1`, [
      ids.appointment,
    ]);
  }));
test("unassigned specialist cannot see another specialist appointment or patient", async () =>
  as("other", async () => {
    assert.equal((await db.query("select * from appointments")).rows.length, 0);
    assert.equal((await db.query("select * from patients")).rows.length, 0);
  }));
test("database automatically computes end time", async () => {
  const r = await db.query<{ minutes: number }>(
    `select extract(epoch from ends_at-starts_at)/60 as minutes from appointments where id=$1`,
    [ids.appointment],
  );
  assert.equal(Number(r.rows[0].minutes), 45);
});
test("database prevents specialist overlap, patient overlap and outside working hours", async () => {
  const insert = (patient: string, spec: string, start: string) =>
    db.query(
      `insert into appointments(patient_id,specialist_id,service_id,starts_at,duration,ends_at,fee) values($1,$2,$3,$4,45,$4::timestamptz+interval '45 minutes',100)`,
      [patient, spec, service, start],
    );
  await assert.rejects(
    insert(ids.patient2, ids.spec, "2026-12-06T08:15:00Z"),
    /specialist_no_overlap/,
  );
  await assert.rejects(
    insert(ids.patient, ids.spec2, "2026-12-06T08:15:00Z"),
    /patient_no_overlap/,
  );
  await assert.rejects(
    insert(ids.patient2, ids.spec, "2026-12-06T20:00:00Z"),
    /working hours/,
  );
  await assert.rejects(
    insert(ids.patient2, ids.spec, "2026-12-07T08:00:00Z"),
    /working hours/,
  );
  await insert(ids.patient2, ids.spec, "2026-12-06T08:45:00Z");
});
test("partial payments are exact; overpayments, mismatches, fee reductions rejected", async () =>
  as("reception", async () => {
    const pay = (patient: string, amount: number) =>
      db.query(
        `insert into payments(patient_id,appointment_id,amount,method) values($1,$2,$3,'cash')`,
        [patient, ids.appointment, amount],
      );
    await pay(ids.patient, 33.35);
    await pay(ids.patient, 33.35);
    await assert.rejects(pay(ids.patient, 33.41), /exceeds/);
    await assert.rejects(pay(ids.patient2, 1), /Invalid appointment/);
    await assert.rejects(
      db.query(`update appointments set fee=1 where id=$1`, [ids.appointment]),
      /below paid amount/,
    );
    await pay(ids.patient, 33.4);
    const r = await db.query<{ paid: string }>(
      "select sum(amount)::text as paid from payments where appointment_id=$1",
      [ids.appointment],
    );
    assert.equal(r.rows[0].paid, "100.10");
    assert.equal(
      (await db.query("delete from payments returning id")).rows.length,
      0,
    );
  }));
test("clinical notes isolated from reception, admin and other specialists", async () => {
  await as("specialist", async () => {
    await db.query(
      `insert into clinical_notes(appointment_id,specialist_id,content) values($1,$2,'Restricted test note')`,
      [ids.appointment, ids.spec],
    );
    assert.equal(
      (await db.query("select * from clinical_notes")).rows.length,
      1,
    );
  });
  for (const role of ["admin", "reception", "other"] as const)
    await as(role, async () =>
      assert.equal(
        (await db.query("select * from clinical_notes")).rows.length,
        0,
      ),
    );
});
test("admin manages services, working hours, role assignments and reads immutable audit metadata", async () =>
  as("admin", async () => {
    await db.query(`update services set price=0 where id=$1`, [service]);
    assert.ok((await db.query("select * from audit_logs")).rows.length > 0);
    assert.equal(
      (await db.query("delete from audit_logs returning id")).rows.length,
      0,
    );
    await db.query(`update profiles set active=false where id=$1`, [ids.other]);
  }));
test("disabled staff lose all sensitive access", async () =>
  as("other", async () =>
    assert.equal((await db.query("select * from specialists")).rows.length, 0),
  ));
test("paid appointments cannot be cancelled or transferred", async () =>
  as("reception", async () => {
    await assert.rejects(
      db.query(`update appointments set status='cancelled' where id=$1`, [
        ids.appointment,
      ]),
      /Paid appointments/,
    );
    await assert.rejects(
      db.query(`update appointments set patient_id=$1 where id=$2`, [
        ids.patient2,
        ids.appointment,
      ]),
      /Paid appointments/,
    );
  }));
test("appointment history is append-only and cancellation notifications are delivered", async () =>
  as("admin", async () => {
    const row = (
      await db.query<{ id: string }>(
        "select id from appointments where patient_id=$1",
        [ids.patient2],
      )
    ).rows[0];
    await db.query(`update appointments set status='cancelled' where id=$1`, [
      row.id,
    ]);
    assert.ok((await db.query("select * from notifications")).rows.length > 0);
    assert.ok(
      (
        await db.query(
          "select * from appointment_history where appointment_id=$1",
          [row.id],
        )
      ).rows.length >= 2,
    );
    assert.equal(
      (await db.query("delete from appointment_history returning id")).rows
        .length,
      0,
    );
  }));
test("admin service, specialist and working-hours lifecycle", async () =>
  as("admin", async () => {
    const serviceRow = (
      await db.query<{ id: string }>(
        `insert into services(name,duration,price) values('Lifecycle service',30,0) returning id`,
      )
    ).rows[0];
    await db.query(`update services set active=false where id=$1`, [
      serviceRow.id,
    ]);
    assert.equal(
      (
        await db.query(`select id from services where id=$1 and not active`, [
          serviceRow.id,
        ])
      ).rows.length,
      1,
    );
    const specRow = (
      await db.query<{ id: string }>(
        `insert into specialists(full_name,specialty) values('Lifecycle specialist','Learning') returning id`,
      )
    ).rows[0];
    const hours = (
      await db.query<{ id: string }>(
        `insert into working_hours(specialist_id,day_of_week,start_time,end_time) values($1,1,'09:00','13:00') returning id`,
        [specRow.id],
      )
    ).rows[0];
    await db.query(`update working_hours set end_time='14:00' where id=$1`, [
      hours.id,
    ]);
    await db.query("delete from working_hours where id=$1", [hours.id]);
    await db.query("update specialists set active=false where id=$1", [
      specRow.id,
    ]);
    assert.equal(
      (
        await db.query("select * from specialists where id=$1 and not active", [
          specRow.id,
        ])
      ).rows.length,
      1,
    );
  }));
test("child, adult and family files are supported with constrained types", async () =>
  as("reception", async () => {
    for (const type of ["child", "adult", "family"]) {
      const row = (
        await db.query<{ beneficiary_type: string }>(
          `insert into patients(full_name,guardian_name,phone,beneficiary_type) values('Type test','Contact name','0590000022',$1) returning beneficiary_type`,
          [type],
        )
      ).rows[0];
      assert.equal(row.beneficiary_type, type);
    }
    await assert.rejects(
      db.query(
        `insert into patients(full_name,guardian_name,phone,beneficiary_type) values('Invalid test','Contact','0590000022','unknown')`,
      ),
    );
  }));
test("only admin can edit center identity and contact details", async () => {
  await as("reception", async () =>
    assert.equal(
      (
        await db.query(
          `update center_settings set tagline='Not allowed' returning id`,
        )
      ).rows.length,
      0,
    ),
  );
  await as("admin", async () => {
    await db.query(
      `update center_settings set name='مركز إدراك',tagline='من الإدراك تبدأ الرحلة',phone='0590000000',address='عنوان المركز'`,
    );
    const row = (
      await db.query<{ phone: string; tagline: string }>(
        "select phone,tagline from center_settings",
      )
    ).rows[0];
    assert.equal(row.phone, "0590000000");
    assert.equal(row.tagline, "من الإدراك تبدأ الرحلة");
  });
});
test("every explicit orderBy column exists after all migrations", async () => {
  for (const [table, column] of Object.entries(orderBy).filter(
    ([t]) => t !== "message_templates",
  )) {
    const rows = await db.query(
      `select column_name from information_schema.columns where table_schema='public' and table_name=$1 and column_name=$2`,
      [table, column],
    );
    assert.equal(rows.rows.length, 1, `${table}.${column}`);
  }
});
test("database exceptions expose stable SQLSTATE codes for scheduling and finance", async () => {
  const insert = (start: string) =>
    db.query(
      `insert into appointments(patient_id,specialist_id,service_id,starts_at,duration,ends_at,fee) values($1,$2,$3,$4,45,$4::timestamptz+interval '45 minutes',100)`,
      [ids.patient2, ids.spec, service, start],
    );
  await assert.rejects(insert("2026-12-06T08:15:00Z"), { code: "23P01" });
  await assert.rejects(insert("2026-12-06T20:00:00Z"), { code: "I0001" });
  await as("reception", async () => {
    await assert.rejects(
      db.query(
        `insert into payments(patient_id,appointment_id,amount,method) values($1,$2,1,'cash')`,
        [ids.patient2, ids.appointment],
      ),
      { code: "I0002" },
    );
    await assert.rejects(
      db.query(
        `insert into payments(patient_id,appointment_id,amount,method) values($1,$2,1,'cash')`,
        [ids.patient, ids.appointment],
      ),
      { code: "I0003" },
    );
    await assert.rejects(
      db.query(`update appointments set status='cancelled' where id=$1`, [
        ids.appointment,
      ]),
      { code: "I0004" },
    );
  });
  await as("admin", async () => {
    await assert.rejects(
      db.query(`update center_settings set currency='USD'`),
      { code: "I0009" },
    );
  });
});
