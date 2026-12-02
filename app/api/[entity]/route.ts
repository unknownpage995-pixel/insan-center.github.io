import {NextRequest,NextResponse} from 'next/server';
import {db,configured} from '@/lib/supabase';
import {schemas,canWrite,type Entity} from '@/lib/domain';
export async function POST(req:NextRequest,{params}:{params:Promise<{entity:string}>}){
 if(!configured()) return NextResponse.json({error:'يجب ربط قاعدة البيانات أولاً'},{status:503});
 if(req.headers.get('origin')!==req.nextUrl.origin && req.headers.get('origin')!==`https://${req.headers.get('x-forwarded-host')}`)return NextResponse.json({error:'طلب غير مسموح'},{status:403});
 const {entity}=await params;if(!(entity in schemas))return NextResponse.json({error:'غير موجود'},{status:404});
 const client=await db();const {data:{user}}=await client.auth.getUser();if(!user)return NextResponse.json({error:'يرجى تسجيل الدخول'},{status:401});
 const {data:profile}=await client.from('profiles').select('role,active').eq('id',user.id).single();
 if(!profile?.active||!canWrite(profile.role,entity))return NextResponse.json({error:'ليس لديك صلاحية لهذه العملية'},{status:403});
 try{
 if(Number(req.headers.get('content-length')||0)>220000)return NextResponse.json({error:'حجم الطلب كبير'},{status:413});
 const body=await req.json();const {id,...values}=body;
 if(id&&!/^[0-9a-f-]{36}$/i.test(id))throw new Error('Invalid id');
 if(entity==='notifications'&&!id)return NextResponse.json({error:'غير مسموح'},{status:403});
 if(['payments','clinical_notes'].includes(entity)&&id)return NextResponse.json({error:'هذا السجل غير قابل للتعديل'},{status:403});
 const schema=profile.role==='specialist'&&entity==='appointments' ? schemas.appointments.pick({status:true,attendance:true}).strict() : schemas[entity as Entity];
 const parsed=schema.safeParse(values);if(!parsed.success)return NextResponse.json({error:'يرجى مراجعة الحقول المطلوبة والقيم المدخلة'},{status:400});
 if(entity==='profiles'&&id===user.id&&(values.role!=='admin'||!values.active))return NextResponse.json({error:'لا يمكنك تعطيل حسابك الإداري'},{status:400});
 if(entity==='center_settings'&&values.logo_url&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(values.logo_url))throw new Error('Invalid logo');
 const query=id?client.from(entity).update(parsed.data).eq('id',id):client.from(entity).insert(parsed.data as Record<string,unknown>);
 const {data,error}=await query.select('id').single();
 if(error){const message=error.code==='23P01'?'الوقت محجوز بالفعل للطفل أو فرد الأسرة أو الأخصائي':error.message.includes('working hours')?'الموعد خارج أوقات عمل الأخصائي':error.message.includes('exceeds')?'المبلغ يتجاوز الرصيد المتبقي':'تعذّر الحفظ. تحقق من البيانات والصلاحيات وإعدادات الخدمة.';return NextResponse.json({error:message},{status:400});}
 return NextResponse.json({data});
 }catch{return NextResponse.json({error:'طلب غير صالح'},{status:400});}
}
