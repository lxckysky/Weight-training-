import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Thai } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-noto-thai",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Wat-Weight • ตารางเวท & บันทึกการซ้อม",
  description:
    "เว็บแอปบันทึกเวทเทรนนิ่งและบอดี้เวทแบบ Local-First พร้อมซิงก์ข้ามอุปกรณ์ผ่าน Room Key + Supabase และนำเข้าโปรแกรมจาก AI JSON",
  applicationName: "Wat-Weight",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Wat-Weight",
  },
  icons: {
    icon: [
      {
        url: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='24' fill='%23161615'/%3E%3Cpath d='M22 50h56M32 34v32M68 34v32M24 40v20M76 40v20' stroke='%23D94E1F' stroke-width='7' stroke-linecap='round' fill='none'/%3E%3C/svg%3E",
        type: "image/svg+xml",
      },
    ],
    apple: [
      {
        url: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 180 180'%3E%3Crect width='180' height='180' rx='40' fill='%23161615'/%3E%3Cpath d='M38 90h104M56 60v60M124 60v60M42 72v36M138 72v36' stroke='%23D94E1F' stroke-width='12' stroke-linecap='round' fill='none'/%3E%3C/svg%3E",
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F6F5F0",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${inter.variable} ${notoSansThai.variable}`}
    >
      <body className="min-h-screen bg-paper-bg font-sans text-ink-primary antialiased">
        {children}
      </body>
    </html>
  );
}
