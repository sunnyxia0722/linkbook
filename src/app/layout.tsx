import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "云端私人网址仓库 - 智能网址管理工具",
  description: "收藏和管理您的常用网站，支持分组、标签、AI智能搜索等功能",
  // 微信公众号优化
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  // 禁用自动转换为链接
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "云端私人网址仓库",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
