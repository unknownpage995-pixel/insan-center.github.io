'use client';
export default function ErrorPage({reset}:{reset:()=>void}){return <main className="access-denied"><span className="eyebrow">مركز إدراك</span><h1>تعذّر تحميل مساحة العمل</h1><p>تحقق من اتصال الإنترنت وإعدادات قاعدة البيانات، ثم أعد المحاولة. لم يتم حفظ بيانات على جهازك.</p><button className="primary" onClick={reset}>إعادة المحاولة</button></main>}
