import type { Metadata } from "next";
import { Noto_Serif_SC, ZCOOL_XiaoWei } from "next/font/google";
import "./globals.css";

const notoSerifSC = Noto_Serif_SC({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-noto-serif-sc",
  display: "swap",
});

const zcoolXiaoWei = ZCOOL_XiaoWei({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-zcool-xiaowei",
  display: "swap",
});

export const metadata: Metadata = {
  title: "胡庆余堂 · AI 养生顾问",
  description: "戒欺问养 — 胡庆余堂语音养生顾问界面视觉稿",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className={`${notoSerifSC.variable} ${zcoolXiaoWei.variable}`}
      style={
        {
          ["--font-ibm-plex-sans-sc" as string]:
            '"IBM Plex Sans SC", "PingFang SC", "Noto Sans SC", sans-serif',
        } as React.CSSProperties
      }
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+SC:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="hqyt-app">{children}</body>
    </html>
  );
}
