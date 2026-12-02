import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parsePage,parseMonth,pageRange,monthBounds} from '../lib/pagination';
import {buildAppointmentIndexes} from '../lib/appointment-index';
for(const input of ['-1','0','NaN','1.1','Infinity','100001',undefined])test(`invalid page ${input} defaults safely`,()=>assert.equal(parsePage(input),1));
for(const page of [1,2,3,99])test(`page ${page} has exact non-overlapping 50 row range`,()=>assert.deepEqual(pageRange(page),[(page-1)*50,page*50-1]));
for(const month of ['2026-01','2026-03','2026-10','2026-12','2028-02'])test(`month bounds are Palestine midnight for ${month}`,()=>{assert.equal(parseMonth(month),month);const b=monthBounds(month);assert.equal(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Gaza',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(b.start)),month+'-01');assert.ok(b.start<b.end);assert.equal(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Gaza',hour:'2-digit',hourCycle:'h23'}).format(new Date(b.start)),'00')});
test('appointment indexes preserve all patient/specialist/status buckets and Gaza dates',()=>{
 const rows=[{id:'a',patient_id:'p',specialist_id:'s',status:'completed',starts_at:'2026-12-01T23:30:00Z'},{id:'b',patient_id:'p',specialist_id:'t',status:'scheduled',starts_at:'2026-12-02T08:00:00Z'}];const i=buildAppointmentIndexes(rows);assert.equal(i.byPatient.get('p')?.length,2);assert.equal(i.byDate.get('2026-12-02')?.length,2);assert.equal(i.bySpecialist.get('s')?.[0].id,'a');assert.equal(i.byStatus.get('scheduled')?.[0].id,'b');
});
test('empty appointment indexes have no phantom entries',()=>{for(const map of Object.values(buildAppointmentIndexes([])))assert.equal(map.size,0)});
