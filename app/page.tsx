import {redirect} from 'next/navigation';
import {db,configured} from '@/lib/supabase';
import Workspace from '@/components/workspace';
export const dynamic='force-dynamic';
export default async function Page(){
 if(!configured())return <Workspace initial={{}} profile={null} setup/>;
 const c=await db();const {data:{user}}=await c.auth.getUser();if(!user)redirect('/login');
 const {data:profile}=await c.from('profiles').select('*').eq('id',user.id).single();
 if(!profile?.active)return <main className="access-denied"><h1>الحساب غير مفعّل</h1><p>تواصل مع المدير لربط حسابك بدور وظيفي.</p><form action="/auth/logout" method="post"><button>تسجيل الخروج</button></form></main>;
 const tables=['patients','specialists','services','appointments','appointment_history','working_hours','notifications','center_settings',...(profile.role!=='specialist'?['payments']:['clinical_notes']),...(profile.role==='admin'?['profiles','audit_logs']:[])];
 const results=await Promise.all(tables.map(async t=>{const rows:Record<string,unknown>[]=[];let failure:string|undefined;for(let offset=0;;offset+=500){const {data,error}=await c.from(t).select('*').order(t==='working_hours'?'day_of_week':'created_at',{ascending:false}).order('id').range(offset,offset+499);if(error){failure=error.message;break}rows.push(...data);if(data.length<500)break;}return [t,rows,failure] as const}));
 return <Workspace profile={profile} initial={Object.fromEntries(results.map(([t,d])=>[t,d]))} loadError={results.some(r=>r[2])}/>;
}
