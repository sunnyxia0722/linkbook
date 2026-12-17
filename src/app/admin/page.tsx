"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";

export default function AdminRootPage() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // 只在根路径 /admin 时重定向到登录页面
    // 避免影响 /admin/register 等其他页面
    if (pathname === "/admin") {
      router.push("/admin/login");
    }
  }, [router, pathname]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-gray-600">跳转中...</div>
    </div>
  );
}
