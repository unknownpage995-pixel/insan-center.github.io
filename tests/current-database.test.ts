import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {btree_gist} from '@electric-sql/pglite/contrib/btree_gist';
const db=new PGlite({extensions:{btree_gist}});
const admin='10000000-0000-4000-8000-000000000001', reception='10000000-0000-4000-8000-000000000002', former='10000000-0000-4000-8000-000000000003';
let patient:string,specialist:string,service:string,own:string,other:string;
async function as(id:string,fn:()=>Promise<void>){await db.exec(`set role authenticated;select set_config('request.jwt.claim.sub','${id}',false)`);try{await fn()}finally{await db.exec('reset role')}}
before(async()=>{
 await db.exec(`create schema auth;create role authenticated;create role anon;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
 for(const f of readdirSync('supabase/migrations').sort()){
  if(f.startsWith('004'))await db.exec(`insert into auth.users values('${admin}'),('${reception}'),('${former}');insert into profiles(id,full_name,role) values('${admin}','Test admin','admin'),('${reception}','Test reception','reception'),('${former}','Test former','specialist');`);
  await db.exec(readFileSync('supabase/migrations/'+f,'utf8'));
 }
 await db.exec('grant usage on schema public to authenticated,anon;grant select,insert,update,delete on all tables in schema public to authenticated,anon;grant execute on all functions in schema public to authenticated;');
 patient=(await db.query<{id:string}>(`insert into patients(full_name,guardian_name,phone) values('Synthetic patient','Synthetic contact','0590000000') returning id`)).rows[0].id;
 specialist=(await db.query<{id:string}>(`insert into specialists(full_name,specialty) values('Synthetic specialist','Support') returning id`)).rows[0].id;
 service=(await db.query<{id:string}>('select id from services limit 1')).rows[0].id;
 await db.query(`insert into working_hours(specialist_id,day_of_week,start_time,end_time) values($1,0,'08:00','17:00')`,[specialist]);
 for(const [id,hour] of [[reception,'08'],[admin,'10']])await as(id,async()=>{const a=(await db.query<{id:string}>(`insert into appointments(patient_id,specialist_id,service_id,starts_at,ends_at,duration,fee) values($1,$2,$3,$4,$4,45,100) returning id`,[patient,specialist,service,`2026-12-06T${hour}:00:00Z`])).rows[0].id;if(id===reception)own=a;else other=a;await db.query(`insert into payments(patient_id,appointment_id,amount,method) values($1,$2,10,'cash')`,[patient,a]);});
});
after(()=>db.close());
test('004 preserves former specialist account and changes role to reception',async()=>{assert.equal((await db.query<{role:string}>('select role from profiles where id=$1',[former])).rows[0].role,'reception')});
test('RLS 1 reception reads only payments for appointments it created',async()=>as(reception,async()=>{const rows=(await db.query<{appointment_id:string}>('select * from payments')).rows;assert.equal(rows.length,1);assert.equal(rows[0].appointment_id,own)}));
test('RLS 2 reception cannot read audit logs',async()=>as(reception,async()=>assert.equal((await db.query('select * from audit_logs')).rows.length,0)));
test('RLS 3 reception cannot edit settings',async()=>as(reception,async()=>assert.equal((await db.query("update center_settings set name='Blocked' returning id")).rows.length,0)));
test('RLS 4 reception cannot change another profile',async()=>as(reception,async()=>assert.equal((await db.query("update profiles set active=false where id=$1 returning id",[admin])).rows.length,0)));
test('RLS 5 admin sees both payment owners',async()=>as(admin,async()=>assert.equal((await db.query('select * from payments')).rows.length,2)));
test('RLS reception cannot insert payment for another creator appointment',async()=>as(reception,async()=>{await assert.rejects(db.query(`insert into payments(patient_id,appointment_id,amount,method) values($1,$2,1,'cash')`,[patient,other]),{code:'42501'})}));
test('clinical records reject even privileged writes at trigger level',async()=>{await assert.rejects(db.query(`insert into clinical_notes(appointment_id,specialist_id,content) values($1,$2,'Synthetic')`,[own,specialist]),{code:'42501'})});
test('removed specialist role cannot be assigned again',async()=>{await assert.rejects(db.query("update profiles set role='specialist' where id=$1",[former]),{code:'23514'})});
test('appointment creator is immutable',async()=>as(reception,async()=>{await db.query('update appointments set created_by=$1 where id=$2',[admin,own]);assert.equal((await db.query<{created_by:string}>('select created_by from appointments where id=$1',[own])).rows[0].created_by,reception)}));
