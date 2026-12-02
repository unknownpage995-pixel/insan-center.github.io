import type {Metadata} from 'next';
import './globals.css';
export const metadata:Metadata={title:'إدراك | إدارة المركز',description:'نظام مركز إدراك للتعليم والتمكين',manifest:'/manifest.webmanifest',icons:{apple:'/icon-180.png',icon:'/icon-192.png'},appleWebApp:{capable:true,title:'إدراك'}};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="ar" dir="rtl"><body>{children}</body></html>}
