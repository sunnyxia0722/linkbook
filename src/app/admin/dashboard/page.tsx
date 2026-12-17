"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface PopularBookmark {
  url: string;
  title: string;
  count: number;
}

interface Stats {
  totalUsers: number;
  totalBookmarks: number;
  totalGroups: number;
  totalTags: number;
  activeUsers: number;
  todayUsers: number;
  monthUsers: number;
  onlineUsers: number;
  popularBookmarks: PopularBookmark[];
  systemStatus: {
    level: string;
    color: string;
    text: string;
  };
  capacity: {
    maxConcurrentRequests: number;
    currentConcurrentRequests: number;
    requestPressurePercent: number;
    maxDbConnections: number;
    dbConnectionPressurePercent: number;
  };
  platform: {
    name: string;
    autoScaling: boolean;
    description: string;
  };
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [admin, setAdmin] = useState<{ username: string; email: string } | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  useEffect(() => {
    checkAuth();
    fetchStats();

    // 自动刷新统计数据（每30秒）
    let interval: NodeJS.Timeout;
    if (autoRefresh) {
      interval = setInterval(fetchStats, 30000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [autoRefresh]);

  const checkAuth = async () => {
    try {
      const response = await fetch("/api/admin/verify");
      const data = await response.json();

      if (!data.authenticated) {
        router.push("/admin/login");
        return;
      }

      setAdmin(data.admin);
    } catch (error) {
      console.error("验证失败:", error);
      router.push("/admin/login");
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await fetch("/api/admin/stats");
      const data = await response.json();

      if (!response.ok) {
        console.error("获取统计数据失败:", data.error);
        return;
      }

      setStats(data.stats);
    } catch (error) {
      console.error("获取统计数据失败:", error);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/logout", { method: "POST" });
      router.push("/admin/login");
    } catch (error) {
      console.error("退出登录失败:", error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-600">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 顶部导航栏 */}
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-bold text-gray-800">
                管理后台 - 云端私人网址仓库
              </h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-gray-600">{admin?.username}</span>
              <button
                onClick={handleLogout}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition"
              >
                退出登录
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* 主要内容区域 */}
      <main className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">
            欢迎回来，{admin?.username}
          </h2>
          <p className="text-gray-600">
            这是管理后台首页。您可以在这里管理系统数据和配置。
          </p>
        </div>

        {/* 系统性能监控面板 */}
        <div className="bg-white rounded-lg shadow mb-8">
          <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
            <h3 className="text-lg font-semibold text-gray-800">
              服务器性能监控
            </h3>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">
                {stats?.systemStatus.text}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  stats?.systemStatus.level === 'critical'
                    ? 'bg-red-100 text-red-800'
                    : stats?.systemStatus.level === 'warning'
                    ? 'bg-yellow-100 text-yellow-800'
                    : 'bg-green-100 text-green-800'
                }`}
              >
                {stats?.systemStatus.level === 'critical'
                  ? '高负载'
                  : stats?.systemStatus.level === 'warning'
                  ? '中等负载'
                  : '正常'}
              </span>
            </div>
          </div>
          <div className="p-6">
            {/* 在线用户数 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
              <div className="bg-blue-50 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-blue-600">在线用户</p>
                    <p className="text-3xl font-bold text-blue-800 mt-2">
                      {stats?.onlineUsers || 0}
                    </p>
                    <p className="text-xs text-blue-600 mt-1">
                      实时活跃用户
                    </p>
                  </div>
                  <div className="bg-blue-100 p-3 rounded-full">
                    <svg
                      className="w-8 h-8 text-blue-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                      />
                    </svg>
                  </div>
                </div>
              </div>

              {/* 并发请求压力 */}
              <div className="bg-green-50 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-green-600">并发请求压力</p>
                    <p className="text-3xl font-bold text-green-800 mt-2">
                      {stats?.capacity?.requestPressurePercent || 0}%
                    </p>
                    <p className="text-xs text-green-600 mt-1">
                      {stats?.capacity?.currentConcurrentRequests || 0} / {stats?.capacity?.maxConcurrentRequests || 20}
                    </p>
                  </div>
                  <div className="bg-green-100 p-3 rounded-full">
                    <svg
                      className="w-8 h-8 text-green-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M13 10V3L4 14h7v7l9-11h-7z"
                      />
                    </svg>
                  </div>
                </div>
                {/* 进度条 */}
                <div className="mt-4">
                  <div className="w-full bg-green-200 rounded-full h-2">
                    <div
                      className="bg-green-600 h-2 rounded-full transition-all duration-300"
                      style={{
                        width: `${stats?.capacity?.requestPressurePercent || 0}%`
                      }}
                    ></div>
                  </div>
                </div>
              </div>

              {/* 数据库连接压力 */}
              <div className="bg-purple-50 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-purple-600">数据库连接压力</p>
                    <p className="text-3xl font-bold text-purple-800 mt-2">
                      {stats?.capacity?.dbConnectionPressurePercent || 0}%
                    </p>
                    <p className="text-xs text-purple-600 mt-1">
                      假设连接池：50
                    </p>
                  </div>
                  <div className="bg-purple-100 p-3 rounded-full">
                    <svg
                      className="w-8 h-8 text-purple-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4"
                      />
                    </svg>
                  </div>
                </div>
                {/* 进度条 */}
                <div className="mt-4">
                  <div className="w-full bg-purple-200 rounded-full h-2">
                    <div
                      className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                      style={{
                        width: `${stats?.capacity?.dbConnectionPressurePercent || 0}%`
                      }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>

            {/* 平台信息 */}
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-start space-x-3">
                <div className="bg-blue-100 p-2 rounded-lg">
                  <svg
                    className="w-6 h-6 text-blue-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold text-gray-800">
                    {stats?.platform.name || 'Vercel Serverless'}
                  </h4>
                  <p className="text-sm text-gray-600 mt-1">
                    {stats?.platform.description || '平台会自动根据流量扩缩容，无需手动管理服务器'}
                  </p>
                  <div className="mt-2 flex items-center space-x-2">
                    <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-green-100 text-green-800">
                      自动扩缩容
                    </span>
                    <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-blue-100 text-blue-800">
                      免费版：20并发
                    </span>
                    <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-purple-100 text-purple-800">
                      Pro版：100并发（可增加）
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 统计卡片 */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-8">
          {/* 总用户数卡片 */}
          <button
            onClick={() => router.push("/admin/users")}
            className="bg-white rounded-lg shadow p-6 hover:bg-gray-50 hover:shadow-md transition-all duration-200 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <div className="flex-1 text-left">
                <p className="text-sm font-medium text-gray-600">总用户数</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">
                  {stats?.totalUsers || 0}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  活跃用户：{stats?.activeUsers || 0}
                </p>
              </div>
              <div className="flex flex-col items-center gap-2">
                <div className="bg-blue-100 p-3 rounded-full">
                  <svg
                    className="w-6 h-6 text-blue-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                    />
                  </svg>
                </div>
                <svg
                  className="w-4 h-4 text-gray-400 group-hover:text-blue-600 transition-colors"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5l7 7-7 7"
                  />
                </svg>
              </div>
            </div>
          </button>

          {/* 总网址数卡片 */}
          <button
            onClick={() => router.push("/admin/bookmarks")}
            className="bg-white rounded-lg shadow p-6 hover:bg-gray-50 hover:shadow-md transition-all duration-200 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <div className="flex-1 text-left">
                <p className="text-sm font-medium text-gray-600">总网址数</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">
                  {stats?.totalBookmarks || 0}
                </p>
              </div>
              <div className="flex flex-col items-center gap-2">
                <div className="bg-green-100 p-3 rounded-full">
                  <svg
                    className="w-6 h-6 text-green-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01"
                    />
                  </svg>
                </div>
                <svg
                  className="w-4 h-4 text-gray-400 group-hover:text-green-600 transition-colors"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5l7 7-7 7"
                  />
                </svg>
              </div>
            </div>
          </button>

          {/* 热门链接卡片 */}
          <button
            onClick={() => router.push("/admin/popular-bookmarks")}
            className="bg-white rounded-lg shadow p-6 hover:bg-gray-50 hover:shadow-md transition-all duration-200 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <div className="flex-1 text-left">
                <p className="text-sm font-medium text-gray-600">热门链接</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">
                  {stats?.popularBookmarks?.length || 0}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  最近7天最受欢迎
                </p>
              </div>
              <div className="flex flex-col items-center gap-2">
                <div className="bg-orange-100 p-3 rounded-full">
                  <svg
                    className="w-6 h-6 text-orange-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13 10V3L4 14h7v7l9-11h-7z"
                    />
                  </svg>
                </div>
                <svg
                  className="w-4 h-4 text-gray-400 group-hover:text-orange-600 transition-colors"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5l7 7-7 7"
                  />
                </svg>
              </div>
            </div>
          </button>

          {/* 今日注册卡片 */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div className="flex-1 text-left">
                <p className="text-sm font-medium text-gray-600">今日注册</p>
                <p className="text-3xl font-bold text-blue-600 mt-2">
                  {stats?.todayUsers || 0}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  今天新注册用户数
                </p>
              </div>
              <div className="bg-blue-100 p-3 rounded-full">
                <svg
                  className="w-6 h-6 text-blue-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
                  />
                </svg>
              </div>
            </div>
          </div>

          {/* 本月注册卡片 */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div className="flex-1 text-left">
                <p className="text-sm font-medium text-gray-600">本月注册</p>
                <p className="text-3xl font-bold text-green-600 mt-2">
                  {stats?.monthUsers || 0}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  本月新注册用户数
                </p>
              </div>
              <div className="bg-green-100 p-3 rounded-full">
                <svg
                  className="w-6 h-6 text-green-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
              </div>
            </div>
          </div>

        </div>

        {/* 快捷操作 */}
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800">
              快捷操作
            </h3>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                onClick={() => router.push("/admin/users")}
                className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition text-left"
              >
                <div className="bg-blue-100 p-3 rounded-lg mr-4">
                  <svg
                    className="w-6 h-6 text-blue-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                    />
                  </svg>
                </div>
                <div>
                  <p className="font-medium text-gray-800">用户管理</p>
                  <p className="text-sm text-gray-600">
                    查看和管理系统用户
                  </p>
                </div>
              </button>

              <button
                onClick={() => router.push("/admin/bookmarks")}
                className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition text-left"
              >
                <div className="bg-green-100 p-3 rounded-lg mr-4">
                  <svg
                    className="w-6 h-6 text-green-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01"
                    />
                  </svg>
                </div>
                <div>
                  <p className="font-medium text-gray-800">收藏管理</p>
                  <p className="text-sm text-gray-600">
                    查看全局收藏列表
                  </p>
                </div>
              </button>

              <button
                onClick={() => router.push("/admin/settings")}
                className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition text-left"
              >
                <div className="bg-yellow-100 p-3 rounded-lg mr-4">
                  <svg
                    className="w-6 h-6 text-yellow-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                </div>
                <div>
                  <p className="font-medium text-gray-800">系统设置</p>
                  <p className="text-sm text-gray-600">
                    修改管理员密码
                  </p>
                </div>
              </button>

              {admin?.username === "admin" && (
                <>
                  <button
                    onClick={() => router.push("/admin/admins")}
                    className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition text-left"
                  >
                    <div className="bg-purple-100 p-3 rounded-lg mr-4">
                      <svg
                        className="w-6 h-6 text-purple-600"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                        />
                      </svg>
                    </div>
                    <div>
                      <p className="font-medium text-gray-800">管理员管理</p>
                      <p className="text-sm text-gray-600">
                        查看和管理管理员账号
                      </p>
                    </div>
                  </button>

                  <button
                    onClick={() => router.push("/admin/applications")}
                    className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition text-left"
                  >
                    <div className="bg-green-100 p-3 rounded-lg mr-4">
                      <svg
                        className="w-6 h-6 text-green-600"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                    </div>
                    <div>
                      <p className="font-medium text-gray-800">申请审核</p>
                      <p className="text-sm text-gray-600">
                        审核管理员注册申请
                      </p>
                    </div>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
