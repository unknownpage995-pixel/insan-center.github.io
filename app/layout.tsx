import type {Metadata} from "next";
import { Tajawal } from "next/font/google";
import './globals.css';
import { headers } from "next/headers";

const tajawal = Tajawal({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700"],
  display: "swap",
  variable: "--font-tajawal",
});

export const metadata: Metadata = {
  title: "إدراك | إدارة المركز",
  description: "نظام مركز إدراك للتعليم والتمكين",
  manifest: "/manifest.webmanifest",
  icons: { apple: "/icon-180.png", icon: "/icon-192.png" },
  appleWebApp: { capable: true, title: "إدراك" },
};

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  await headers();
  return (
    <html lang="ar" dir="rtl" className={tajawal.className}>
      <body className={tajawal.variable}>{children}</body>
    </html>
  );
}
