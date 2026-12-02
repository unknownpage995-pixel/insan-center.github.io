import {createServerClient} from '@supabase/ssr';
import {NextResponse,type NextRequest} from 'next/server';
export async function proxy(req:NextRequest){
 let res=NextResponse.next({request:req});
 if(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return res;
 const client=createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{cookieOptions:{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production'},cookies:{getAll:()=>req.cookies.getAll(),setAll(values){values.forEach(({name,value})=>req.cookies.set(name,value));res=NextResponse.next({request:req});values.forEach(({name,value,options})=>res.cookies.set(name,value,options));}}});
 const {data:{user}}=await client.auth.getUser();
 if(['/settings','/reports'].includes(req.nextUrl.pathname)){if(!user)return NextResponse.redirect(new URL('/login',req.url));const {data:profile}=await client.from('profiles').select('role,active').eq('id',user.id).single();if(!profile?.active||profile.role!=='admin'){if(req.nextUrl.pathname==='/settings')return NextResponse.redirect(new URL('/',req.url));return new NextResponse('غير مسموح',{status:403});}}
 return res;
}
export const config={matcher:['/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|sw.js).*)']};
