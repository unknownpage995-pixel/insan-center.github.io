import type {Metadata} from 'next';
import './globals.css';
import {headers} from 'next/headers';
export const metadata:Metadata={title:'إدراك | إدارة المركز',description:'نظام مركز إدراك للتعليم والتمكين',manifest:'/manifest.webmanifest',icons:{apple:'/icon-180.png',icon:'/icon-192.png'},appleWebApp:{capable:true,title:'إدراك'}};
export default async function Layout({children}:{children:React.ReactNode}){await headers();return <html lang="ar" dir="rtl"><body>{children}</body></html>}
