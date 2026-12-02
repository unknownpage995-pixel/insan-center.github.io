import {redirect} from 'next/navigation';
import {db,configured} from '@/lib/supabase';
import Workspace from '@/components/workspace';
import LogoutForm from '@/components/logout-form';
import {orderBy,type DataTable} from '@/lib/data-tables';
export const dynamic='force-dynamic';
export default async function Page({section='dashboard'}:{section?:string}){
 if(!configured())return <Workspace initial={{}} profile={null} setup/>;
 const c=await db();const {data:{user}}=await c.auth.getUser();if(!user)redirect('/login');
 const {data:profile}=await c.from('profiles').select('*').eq('id',user.id).single();
 if(!profile?.active)return <main className="access-denied"><h1>الحساب غير مفعّل</h1><p>تواصل مع المدير لربط حسابك بدور وظيفي.</p><LogoutForm/></main>;
 const tables:DataTable[]=['patients','specialists','services','appointments','appointment_history','working_hours','notifications','center_settings','payments',...(profile.role==='admin'?['profiles' as const,'audit_logs' as const]:[])];
 const results=await Promise.all(tables.map(async t=>{const rows:Record<string,unknown>[]=[];let failure:string|undefined;for(let offset=0;;offset+=500){const {data,error}=await c.from(t).select('*').order(orderBy[t],{ascending:false}).order('id').range(offset,offset+499);if(error){failure=error.message;break}rows.push(...data);if(data.length<500)break;}return [t,rows,failure] as const}));
 if(section==='settings'&&profile.role!=='admin')redirect('/');
 return <Workspace initialPage={section} profile={profile} initial={Object.fromEntries(results.map(([t,d])=>[t,d]))} loadError={results.some(r=>r[2])}/>;
}
