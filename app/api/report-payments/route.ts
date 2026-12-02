import {NextRequest,NextResponse} from 'next/server';
import {db,configured} from '@/lib/supabase';
import {parseMonth,monthBounds} from '@/lib/pagination';
export async function GET(req:NextRequest){
 if(!configured())return NextResponse.json({error:'قاعدة البيانات غير معدة.'},{status:503});
 const c=await db();const {data:{user}}=await c.auth.getUser();if(!user)return NextResponse.json({error:'يرجى تسجيل الدخول.'},{status:401});
 const {data:profile}=await c.from('profiles').select('role,active').eq('id',user.id).single();if(!profile?.active||profile.role!=='admin')return NextResponse.json({error:'غير مسموح.'},{status:403});
 const bounds=monthBounds(parseMonth(req.nextUrl.searchParams.get('month')));const rows:Record<string,unknown>[]=[];
 for(let offset=0;;offset+=500){const {data,error}=await c.from('payments').select('id,patient_id,created_at,amount,method').gte('created_at',bounds.start).lt('created_at',bounds.end).order('created_at').order('id').range(offset,offset+499);if(error)return NextResponse.json({error:'تعذّر تحميل التقرير.'},{status:503});rows.push(...data);if(data.length<500)break;}
 return NextResponse.json({data:rows},{headers:{'Cache-Control':'no-store'}});
}
