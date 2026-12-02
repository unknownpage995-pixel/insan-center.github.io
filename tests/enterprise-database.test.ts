import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { CENTER, CORE_SERVICES } from "../lib/center-profile";
const db = new PGlite({ extensions: { btree_gist } });
const admin = "a0000000-0000-4000-8000-000000000001",
  reception = "a0000000-0000-4000-8000-000000000002",
  third = "a0000000-0000-4000-8000-000000000003";
let patient: string,
  specialist: string,
  service: string,
  appointment: string,
  payment: string;
async function as(id: string | null, fn: () => Promise<void>) {
  await db.exec(
    `set role ${id ? "authenticated" : "anon"};select set_config('request.jwt.claim.sub','${id || ""}',false)`,
  );
  try {
    await fn();
  } finally {
    await db.exec("reset role");
  }
}
before(async () => {
  await db.exec(`create schema auth;create role authenticated;create role anon;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;
 create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;grant usage on schema storage to authenticated,anon;grant select,insert,update,delete on storage.objects to authenticated,anon;`);
  for (const file of readdirSync("supabase/migrations").sort()) {
    if (file.startsWith("008")) {
      await db.exec(
        `insert into auth.users values('${admin}'),('${reception}');insert into profiles(id,full_name,role) values('${admin}','Synthetic director','admin'),('${reception}','Synthetic reception','reception');`,
      );
    }
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  }
  // Mirror Supabase default privileges for original tables; preserve 008's explicit private grants.
  await db.exec(
    `grant usage on schema public to authenticated,anon;grant select,insert,update,delete on profiles,patients,specialists,services,working_hours,appointments,payments,clinical_notes,notifications,audit_logs,center_settings,appointment_history to authenticated,anon;`,
  );
  await as(admin, async () => {
    patient = (
      await db.query<{ id: string }>(
        `insert into patients(full_name,guardian_name,phone,gender,address,guardian_email,communication_consent) values('Synthetic child','Synthetic guardian','0590000000','female','Synthetic address','guardian@example.test',true) returning id`,
      )
    ).rows[0].id;
    specialist = (
      await db.query<{ id: string }>(
        `insert into specialists(full_name,specialty) values('Synthetic specialist','Support') returning id`,
      )
    ).rows[0].id;
    service = (
      await db.query<{ id: string }>(
        `update services set price=100 where name=$1 returning id`,
        [CORE_SERVICES[0].name],
      )
    ).rows[0].id;
    await db.query(
      `insert into working_hours(specialist_id,day_of_week,start_time,end_time) values($1,0,'08:00','17:00')`,
      [specialist],
    );
    await db.query(
      "update patients set requested_service_id=$1,responsible_specialist_id=$2 where id=$3",
      [service, specialist, patient],
    );
    appointment = (
      await db.query<{ id: string }>(
        `insert into appointments(patient_id,specialist_id,service_id,starts_at,ends_at,duration,fee) values($1,$2,$3,'2026-12-06T08:00:00Z','2026-12-06T08:45:00Z',45,100) returning id`,
        [patient, specialist, service],
      )
    ).rows[0].id;
  });
});
after(() => db.close());
test("008 keeps exactly two Auth accounts and one profile for each role", async () => {
  assert.equal((await db.query("select * from auth.users")).rows.length, 2);
  assert.equal(
    (await db.query("select distinct role from profiles")).rows.length,
    2,
  );
});
test("third Auth account rejected by DB even through privileged insertion", async () =>
  assert.rejects(db.query("insert into auth.users values($1)", [third]), {
    code: "I0020",
  }));
test("disabled reception still occupies its sole account slot", async () => {
  await as(admin, async () =>
    db
      .query("update profiles set active=false where id=$1", [reception])
      .then(() => {}),
  );
  await assert.rejects(db.query("insert into auth.users values($1)", [third]), {
    code: "I0020",
  });
  await as(admin, async () =>
    db
      .query("update profiles set active=true where id=$1", [reception])
      .then(() => {}),
  );
});
test("roles cannot be swapped or changed to create more accounts", async () =>
  as(admin, async () => {
    await assert.rejects(
      db.query("update profiles set role='admin' where id=$1", [reception]),
      { code: "I0020" },
    );
  }));
test("last-admin protection remains intact after account limit", async () =>
  as(admin, async () => {
    await assert.rejects(
      db.query("update profiles set active=false where id=$1", [admin]),
      { code: "I0011" },
    );
  }));
test("official identity defaults match the supplied center profile verbatim", async () => {
  const c = (
    await db.query<Record<string, string>>("select * from center_settings")
  ).rows[0];
  for (const [k, v] of Object.entries(CENTER)) assert.equal(c[k], v);
});
for (const service of CORE_SERVICES)
  test(`official service wording: ${service.name}`, async () => {
    const row = (
      await db.query<{ description: string }>(
        "select description from services where name=$1",
        [service.name],
      )
    ).rows[0];
    assert.equal(row.description, service.description);
  });
test("reception can maintain new beneficiary fields and relationships", async () =>
  as(reception, async () => {
    await db.query(
      "update patients set address='Updated address',gender='male',requested_service_id=$1,responsible_specialist_id=$2 where id=$3",
      [service, specialist, patient],
    );
    assert.equal(
      (
        await db.query<{ gender: string }>(
          "select gender from patients where id=$1",
          [patient],
        )
      ).rows[0].gender,
      "male",
    );
  }));
test("anonymous visitor cannot read beneficiaries", async () =>
  as(null, async () =>
    assert.equal((await db.query("select * from patients")).rows.length, 0),
  ));
test("reception cannot change service prices", async () =>
  as(reception, async () =>
    assert.equal(
      (await db.query("update services set price=1 returning id")).rows.length,
      0,
    ),
  ));
test("reception cannot override appointment fees", async () =>
  as(reception, async () => {
    await assert.rejects(
      db.query("update appointments set fee=1 where id=$1", [appointment]),
      { code: "I0021" },
    );
  }));
test("reception can collect payment for an appointment created by director", async () =>
  as(reception, async () => {
    payment = (
      await db.query<{ id: string }>(
        "select record_payment($1,$2,20,'cash',$3) as id",
        [patient, appointment, "a1000000-0000-4000-8000-000000000001"],
      )
    ).rows[0].id;
    assert.ok(payment);
  }));
test("same payment key returns same numbered receipt, not another payment", async () =>
  as(reception, async () => {
    const id = (
      await db.query<{ id: string }>(
        "select record_payment($1,$2,20,'cash',$3) as id",
        [patient, appointment, "a1000000-0000-4000-8000-000000000001"],
      )
    ).rows[0].id;
    assert.equal(id, payment);
    const receipts = (
      await db.query<{ receipt_no: number }>(
        "select receipt_no from payments where id=$1",
        [id],
      )
    ).rows;
    assert.ok(Number(receipts[0].receipt_no) > 0);
    assert.equal(receipts.length, 1);
  }));
test("reception cannot delete payments", async () =>
  as(reception, async () =>
    assert.equal(
      (await db.query("delete from payments returning id")).rows.length,
      0,
    ),
  ));
test("explicit receipt numbers cannot be injected", async () =>
  as(admin, async () => {
    await assert.rejects(
      db.query(
        "insert into payments(patient_id,appointment_id,amount,method,receipt_no) values($1,$2,1,'cash',999)",
        [patient, appointment],
      ),
      { code: "428C9" },
    );
  }));
test("director can record exact expense amounts", async () =>
  as(admin, async () => {
    await db.query(
      "insert into expenses(description,category,amount,incurred_on,idempotency_key) values('Synthetic cost','Test',7.35,(now() at time zone 'Asia/Gaza')::date,$1)",
      ["a2000000-0000-4000-8000-000000000001"],
    );
  }));
test("reception cannot read expenses", async () =>
  as(reception, async () =>
    assert.equal((await db.query("select * from expenses")).rows.length, 0),
  ));
test("reception cannot insert expenses", async () =>
  as(reception, async () => {
    await assert.rejects(
      db.query(
        "insert into expenses(description,category,amount,incurred_on,idempotency_key) values('Forbidden','Test',1,current_date,gen_random_uuid())",
      ),
      { code: "42501" },
    );
  }));
test("negative and NaN expenses rejected by DB", async () =>
  as(admin, async () => {
    for (const amount of ["-1", "NaN"])
      await assert.rejects(
        db.query(
          "insert into expenses(description,category,amount,incurred_on,idempotency_key) values('Invalid','Test',$1,current_date,gen_random_uuid())",
          [amount],
        ),
        { code: "23514" },
      );
  }));
test("financial report computes numeric net exactly", async () =>
  as(admin, async () => {
    const report = (
      await db.query<{ r: { revenue: string; expenses: string; net: string } }>(
        "select financial_report(to_char(now() at time zone 'Asia/Gaza','YYYY-MM')) r",
      )
    ).rows[0].r;
    assert.equal(Number(report.revenue), 20);
    assert.equal(Number(report.expenses), 7.35);
    assert.equal(Number(report.net), 12.65);
  }));
test("reception cannot call net-income RPC", async () =>
  as(reception, async () => {
    await assert.rejects(db.query("select financial_report('2026-12')"), {
      code: "42501",
    });
  }));
test("anonymous cannot invoke financial report", async () =>
  as(null, async () => {
    await assert.rejects(db.query("select financial_report('2026-12')"), {
      code: "42501",
    });
  }));
test("reception cannot read audit log", async () =>
  as(reception, async () =>
    assert.equal((await db.query("select * from audit_logs")).rows.length, 0),
  ));
test("reception cannot update center identity", async () =>
  as(reception, async () =>
    assert.equal(
      (
        await db.query(
          "update center_settings set phone='Blocked' returning id",
        )
      ).rows.length,
      0,
    ),
  ));
test("reception can read template but cannot change it", async () =>
  as(reception, async () => {
    assert.equal(
      (await db.query("select * from message_templates")).rows.length,
      1,
    );
    assert.equal(
      (
        await db.query(
          "update message_templates set body='Blocked' returning id",
        )
      ).rows.length,
      0,
    );
  }));
test("director can manage reminder template", async () =>
  as(admin, async () => {
    assert.equal(
      (
        await db.query(
          "update message_templates set subject='Test subject' returning id",
        )
      ).rows.length,
      1,
    );
  }));
test("private storage bucket enforces size and MIME allowlist", async () => {
  const b = (
    await db.query<{
      public: boolean;
      file_size_limit: number;
      allowed_mime_types: string[];
    }>("select * from storage.buckets")
  ).rows[0];
  assert.equal(b.public, false);
  assert.equal(Number(b.file_size_limit), 3145728);
  assert.ok(!b.allowed_mime_types.includes("image/svg+xml"));
});
let fileId: string;
let objectPath: string;
test("reception can reserve a private beneficiary attachment", async () =>
  as(reception, async () => {
    objectPath = patient + "/synthetic.pdf";
    fileId = (
      await db.query<{ id: string }>(
        "insert into patient_files(patient_id,object_path,original_name,mime_type,size_bytes) values($1,$2,'Synthetic.pdf','application/pdf',100) returning id",
        [patient, objectPath],
      )
    ).rows[0].id;
    await db.query(
      "insert into storage.objects(bucket_id,name) values('idrak-files',$1)",
      [objectPath],
    );
    assert.ok(fileId);
  }));
test("anonymous cannot read private storage objects", async () =>
  as(null, async () =>
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      0,
    ),
  ));
test("storage upload without matching file reservation denied", async () =>
  as(reception, async () => {
    await assert.rejects(
      db.query(
        "insert into storage.objects(bucket_id,name) values('idrak-files','unreserved.pdf')",
      ),
      { code: "42501" },
    );
  }));
test("pending attachment is not readable by a different account", async () =>
  as(admin, async () =>
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      0,
    ),
  ));
test("ready attachment is available to both internal roles", async () => {
  await as(reception, async () => {
    await db.query("update patient_files set status='ready' where id=$1", [
      fileId,
    ]);
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      1,
    );
  });
  await as(admin, async () =>
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      1,
    ),
  );
});
test("attachment metadata cannot be redirected to another object", async () =>
  as(reception, async () => {
    assert.equal(
      (
        await db.query(
          "update patient_files set object_path='wrong/path' where id=$1 returning id",
          [fileId],
        )
      ).rows.length,
      0,
    );
  }));
test("reception cannot delete ready storage objects", async () =>
  as(reception, async () =>
    assert.equal(
      (await db.query("delete from storage.objects returning id")).rows.length,
      0,
    ),
  ));
test("upload size and MIME constraints cannot be bypassed in metadata", async () =>
  as(reception, async () => {
    await assert.rejects(
      db.query(
        "insert into patient_files(patient_id,object_path,original_name,mime_type,size_bytes) values($1,$2,'bad.svg','image/svg+xml',1)",
        [patient, patient + "/bad.svg"],
      ),
      { code: "23514" },
    );
  }));
test("outbound message attempts have actor-scoped idempotency keys", async () =>
  as(reception, async () => {
    const key = "a3000000-0000-4000-8000-000000000001";
    await db.query(
      "insert into message_deliveries(appointment_id,idempotency_key) values($1,$2)",
      [appointment, key],
    );
    await assert.rejects(
      db.query(
        "insert into message_deliveries(appointment_id,idempotency_key) values($1,$2)",
        [appointment, key],
      ),
      { code: "23505" },
    );
  }));
