import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
const db = new PGlite({ extensions: { btree_gist } });
const admin = "10000000-0000-4000-8000-000000000001",
  reception = "10000000-0000-4000-8000-000000000002",
  former = "10000000-0000-4000-8000-000000000003";
let patient: string,
  specialist: string,
  service: string,
  own: string,
  other: string;
async function as(id: string, fn: () => Promise<void>) {
  await db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${id}',false)`,
  );
  try {
    await fn();
  } finally {
    await db.exec("reset role");
  }
}
before(async () => {
  await db.exec(
    `create schema auth;create role authenticated;create role anon;create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;
     create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;grant usage on schema storage to authenticated,anon;grant select,insert,update,delete on storage.objects to authenticated,anon;`,
  );
  for (const f of readdirSync("supabase/migrations")
    .filter((f) => f < "008")
    .sort()) {
    if (f.startsWith("004"))
      await db.exec(
        `insert into auth.users(id) values('${admin}'),('${reception}'),('${former}');insert into profiles(id,full_name,role) values('${admin}','Test admin','admin'),('${reception}','Test reception','reception'),('${former}','Test former','specialist');`,
      );
    await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
  }
  await db.exec(
    "grant usage on schema public to authenticated,anon;grant select,insert,update,delete on all tables in schema public to authenticated,anon;grant execute on all functions in schema public to authenticated;",
  );
  patient = (
    await db.query<{ id: string }>(
      `insert into patients(full_name,guardian_name,phone) values('Synthetic patient','Synthetic contact','0590000000') returning id`,
    )
  ).rows[0].id;
  specialist = (
    await db.query<{ id: string }>(
      `insert into specialists(full_name,specialty) values('Synthetic specialist','Support') returning id`,
    )
  ).rows[0].id;
  service = (await db.query<{ id: string }>("select id from services limit 1"))
    .rows[0].id;
  await db.query(
    `insert into working_hours(specialist_id,day_of_week,start_time,end_time) values($1,0,'08:00','17:00')`,
    [specialist],
  );
  for (const [id, hour] of [
    [reception, "08"],
    [admin, "10"],
  ])
    await as(id, async () => {
      const a = (
        await db.query<{ id: string }>(
          `insert into appointments(patient_id,specialist_id,service_id,starts_at,ends_at,duration,fee) values($1,$2,$3,$4,$4,45,100) returning id`,
          [patient, specialist, service, `2026-12-06T${hour}:00:00Z`],
        )
      ).rows[0].id;
      if (id === reception) own = a;
      else other = a;
      await db.query(
        `insert into payments(patient_id,appointment_id,amount,method) values($1,$2,10,'cash')`,
        [patient, a],
      );
    });
});
after(() => db.close());
test("004 preserves former specialist account and changes role to reception", async () => {
  assert.equal(
    (
      await db.query<{ role: string }>(
        "select role from profiles where id=$1",
        [former],
      )
    ).rows[0].role,
    "reception",
  );
});
test("RLS 1 reception reads only payments for appointments it created", async () =>
  as(reception, async () => {
    const rows = (
      await db.query<{ appointment_id: string }>("select * from payments")
    ).rows;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].appointment_id, own);
  }));
test("RLS 2 reception cannot read audit logs", async () =>
  as(reception, async () =>
    assert.equal((await db.query("select * from audit_logs")).rows.length, 0),
  ));
test("RLS 3 reception cannot edit settings", async () =>
  as(reception, async () =>
    assert.equal(
      (await db.query("update center_settings set name='Blocked' returning id"))
        .rows.length,
      0,
    ),
  ));
test("RLS 4 reception cannot change another profile", async () =>
  as(reception, async () =>
    assert.equal(
      (
        await db.query(
          "update profiles set active=false where id=$1 returning id",
          [admin],
        )
      ).rows.length,
      0,
    ),
  ));
test("RLS 5 admin sees both payment owners", async () =>
  as(admin, async () =>
    assert.equal((await db.query("select * from payments")).rows.length, 2),
  ));
test("RLS reception cannot insert payment for another creator appointment", async () =>
  as(reception, async () => {
    await assert.rejects(
      db.query(
        `insert into payments(patient_id,appointment_id,amount,method) values($1,$2,1,'cash')`,
        [patient, other],
      ),
      { code: "42501" },
    );
  }));
test("clinical records reject even privileged writes at trigger level", async () => {
  await assert.rejects(
    db.query(
      `insert into clinical_notes(appointment_id,specialist_id,content) values($1,$2,'Synthetic')`,
      [own, specialist],
    ),
    { code: "42501" },
  );
});
test("removed specialist role cannot be assigned again", async () => {
  await assert.rejects(
    db.query("update profiles set role='specialist' where id=$1", [former]),
    { code: "23514" },
  );
});
test("appointment creator is immutable", async () =>
  as(reception, async () => {
    await db.query("update appointments set created_by=$1 where id=$2", [
      admin,
      own,
    ]);
    assert.equal(
      (
        await db.query<{ created_by: string }>(
          "select created_by from appointments where id=$1",
          [own],
        )
      ).rows[0].created_by,
      reception,
    );
  }));

test("DB cannot disable last active admin", async () =>
  as(admin, async () => {
    await assert.rejects(
      db.query("update profiles set active=false where id=$1", [admin]),
      { code: "I0011" },
    );
  }));
test("DB cannot demote last active admin", async () =>
  as(admin, async () => {
    await assert.rejects(
      db.query("update profiles set role='reception' where id=$1", [admin]),
      { code: "I0011" },
    );
  }));
test("DB cannot delete last active admin", async () => {
  await assert.rejects(db.query("delete from profiles where id=$1", [admin]), {
    code: "I0011",
  });
});
test("DB permits disabling an admin when another active admin exists", async () => {
  const second = "10000000-0000-4000-8000-000000000004";
  await db.exec(
    `insert into auth.users(id) values('${second}');insert into profiles(id,full_name,role) values('${second}','Second admin','admin')`,
  );
  await as(admin, async () => {
    await db.query("update profiles set active=false where id=$1", [second]);
    assert.equal(
      (
        await db.query<{ active: boolean }>(
          "select active from profiles where id=$1",
          [second],
        )
      ).rows[0].active,
      false,
    );
  });
  await db.query("delete from profiles where id=$1", [second]);
  await db.query("delete from auth.users where id=$1", [second]);
});
test("DB rejects backdated payments without trusting API validation", async () =>
  as(admin, async () => {
    await assert.rejects(
      db.query(
        "insert into payments(patient_id,appointment_id,amount,method,created_at) values($1,$2,1,'cash','2020-01-01')",
        [patient, own],
      ),
      { code: "I0012" },
    );
  }));
test("payment RPC repeats one key without duplicating payment", async () =>
  as(reception, async () => {
    const key = "20000000-0000-4000-8000-000000000001";
    const args = [patient, own, 1, "cash", key];
    const first = await db.query<{ id: string }>(
      "select record_payment($1,$2,$3,$4,$5) as id",
      args,
    );
    const second = await db.query<{ id: string }>(
      "select record_payment($1,$2,$3,$4,$5) as id",
      args,
    );
    assert.equal(first.rows[0].id, second.rows[0].id);
    assert.equal(
      (
        await db.query("select id from payments where idempotency_key=$1", [
          key,
        ])
      ).rows.length,
      1,
    );
  }));
test("payment RPC rejects same key with changed amount", async () =>
  as(reception, async () => {
    await assert.rejects(
      db.query("select record_payment($1,$2,2,$3,$4)", [
        patient,
        own,
        "cash",
        "20000000-0000-4000-8000-000000000001",
      ]),
      { code: "I0013" },
    );
  }));
test("payment RPC rejects missing key", async () =>
  as(reception, async () => {
    await assert.rejects(
      db.query("select record_payment($1,$2,1,'cash',null)", [patient, own]),
      { code: "42501" },
    );
  }));
test("rate counter scopes cannot be selected by caller", async () =>
  as(reception, async () => {
    await assert.rejects(
      db.query("select consume_request_limit('api:'||$1,999)", [admin]),
      { code: "42501" },
    );
  }));
test("API rate counter permits exactly 60 requests even if caller asks for more", async () =>
  as(reception, async () => {
    for (let i = 1; i <= 61; i++) {
      const r = await db.query<{ ok: boolean }>(
        "select consume_request_limit('api:'||$1,999) as ok",
        [reception],
      );
      assert.equal(r.rows[0].ok, i <= 60);
    }
  }));
test("login rate counter permits exactly five requests", async () => {
  for (let i = 1; i <= 6; i++) {
    const r = await db.query<{ ok: boolean }>(
      "select consume_request_limit($1,999) as ok",
      ["login:" + "a".repeat(64)],
    );
    assert.equal(r.rows[0].ok, i <= 5);
  }
});
test("rate counters are not directly readable by reception", async () =>
  as(reception, async () => {
    assert.equal(
      (await db.query("select * from request_limits")).rows.length,
      0,
    );
  }));
test("financial summary includes every RLS-visible payment, independent of pagination", async () =>
  as(admin, async () => {
    const summary = (
      await db.query<{ data: { all_total: number } }>(
        "select payment_summary('2026-12') as data",
      )
    ).rows[0].data;
    const total = (
      await db.query<{ total: string }>(
        "select sum(amount) as total from payments",
      )
    ).rows[0].total;
    assert.equal(Number(summary.all_total), Number(total));
  }));
test("financial summary cannot leak another creator payments to reception", async () =>
  as(reception, async () => {
    const summary = (
      await db.query<{ data: { all_total: number } }>(
        "select payment_summary('2026-12') as data",
      )
    ).rows[0].data;
    assert.equal(Number(summary.all_total), 11);
  }));
test("008 refuses existing excess accounts without deleting them", async () => {
  await assert.rejects(
    db.exec(readFileSync("supabase/migrations/008_enterprise.sql", "utf8")),
    { code: "I0020" },
  );
  await db.exec("rollback");
  assert.ok((await db.query("select id from auth.users")).rows.length > 2);

  await db.query("delete from profiles where id=$1", [former]);
  await db.query("delete from auth.users where id=$1", [former]);
  await db.exec(readFileSync("supabase/migrations/008_enterprise.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/009_username_login.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/010_recovery_email_auth.sql", "utf8"));
});

test("009 enforces the lowercase username format and case-insensitive uniqueness", async () => {
  for (const username of [
    "ab",
    "1abc",
    "Aabc",
    "a".repeat(31),
    "a_bcd",
    "a-bcd",
    "a b c",
  ]) {
    await assert.rejects(
      db.query("update profiles set username=$1 where id=$2", [username, admin]),
      { code: "23514" },
    );
  }
  await db.query("update profiles set username='admin.test1' where id=$1", [
    admin,
  ]);
  await db.query("update profiles set username='reception1' where id=$1", [
    reception,
  ]);
  await assert.rejects(
    db.query("update profiles set username='admin.test1' where id=$1", [
      reception,
    ]),
    { code: "23505" },
  );
  assert.equal(
    (
      await db.query<{ must_change_password: boolean }>(
        "select must_change_password from profiles where id=$1",
        [admin],
      )
    ).rows[0].must_change_password,
    false,
  );
});

test("change_own_username changes only the caller's username and not their fixed role", async () =>
  as(reception, async () => {
    await db.query("select change_own_username('desk.user9')");
    const ownProfile = (
      await db.query<{ username: string; role: string }>(
        "select username,role from profiles where id=$1",
        [reception],
      )
    ).rows[0];
    assert.deepEqual(ownProfile, { username: "desk.user9", role: "reception" });
    assert.equal((await db.query("select * from profiles")).rows.length, 1);
    await assert.rejects(
      db.query("select change_own_username($1)", ["a".repeat(31)]),
      { code: "22023" },
    );
  }));

test("reception cannot read or modify another profile; own password flag is isolated", async () => {
  await db.query("update profiles set must_change_password=true where id=$1", [
    admin,
  ]);
  await as(reception, async () => {
    assert.equal((await db.query("select * from profiles")).rows.length, 1);
    assert.equal(
      (
        await db.query(
          "update profiles set username='stolen_name' where id=$1 returning id",
          [admin],
        )
      ).rows.length,
      0,
    );
    await db.query("update profiles set must_change_password=true where id=$1", [
      reception,
    ]);
    await db.query("select mark_own_password_changed()");
  });
  const rows = (
    await db.query<{ id: string; must_change_password: boolean }>(
      "select id,must_change_password from profiles order by id",
    )
  ).rows;
  assert.equal(rows.find((row) => row.id === admin)?.must_change_password, true);
  assert.equal(
    rows.find((row) => row.id === reception)?.must_change_password,
    false,
  );
  assert.equal(
    (
      await db.query<{ username: string }>(
        "select username from profiles where id=$1",
        [admin],
      )
    ).rows[0].username,
    "admin.test1",
  );
  assert.equal(
    (
      await db.query<{ action: string }>(
        "select action from audit_logs where actor_id=$1 and action='password_changed'",
        [reception],
      )
    ).rows.length,
    1,
  );
});

test("username login limit resets after fifteen minutes and remains separate from the IP limit", async () => {
  const usernameKey = "login:" + "b".repeat(64);
  const ipKey = "iplogin:" + "c".repeat(64);
  for (let i = 1; i <= 6; i++) {
    const r = await db.query<{ ok: boolean }>(
      "select consume_request_limit($1,5) as ok",
      [usernameKey],
    );
    assert.equal(r.rows[0].ok, i <= 5);
  }

  await db.query(
    "update request_limits set window_start=now()-interval '16 minutes' where key=$1",
    [usernameKey],
  );
  assert.equal(
    (
      await db.query<{ ok: boolean }>(
        "select consume_request_limit($1,5) as ok",
        [usernameKey],
      )
    ).rows[0].ok,
    true,
  );

  for (let i = 1; i <= 6; i++) {
    const r = await db.query<{ ok: boolean }>(
      "select consume_request_limit($1,5) as ok",
      [ipKey],
    );
    assert.equal(r.rows[0].ok, i <= 5);
  }
});

test("username-to-email lookup requires the server secret and returns only active staff Auth email", async () => {
  const secret = "test-only-secret-that-is-long-enough-010";
  await db.query(
    "insert into auth_runtime_secrets(name,value) values('username_email_lookup',$1)",
    [secret],
  );
  await db.query(
    "update auth.users set email=case when id=$1 then 'admin@example.test' else 'reception@example.test' end where id in ($1,$2)",
    [admin, reception],
  );

  await db.exec("set role anon");
  try {
    assert.equal(
      (
        await db.query<{ email: string }>(
          "select lookup_auth_email_for_username('admin.test1',$1) as email",
          [secret],
        )
      ).rows[0].email,
      "admin@example.test",
    );
    await assert.rejects(
      db.query(
        "select lookup_auth_email_for_username('admin.test1',$1)",
        ["wrong-secret"],
      ),
      { code: "42501" },
    );
    await assert.rejects(db.query("select * from auth_runtime_secrets"), {
      code: "42501",
    });
    assert.equal(
      (
        await db.query<{ lookup_auth_email_for_username: string | null }>(
          "select lookup_auth_email_for_username('unknown.user',$1)",
          [secret],
        )
      ).rows[0].lookup_auth_email_for_username,
      null,
    );
  } finally {
    await db.exec("reset role");
  }
});
