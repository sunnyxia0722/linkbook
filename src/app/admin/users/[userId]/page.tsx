"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";

interface User {
  id: string;
  nickname: string;
  email: string;
  phone: string | null;
  avatar: string | null;
  createdAt: string;
  stats: {
    bookmarkCount: number;
    groupCount: number;
    tagCount: number;
  };
}

interface RecentBookmark {
  id: string;
  url: string;
  title: string;
  subtitle: string;
  createdAt: string;
}

export default function UserDetailPage() {
  const router = useRouter();
  const params = useParams();
  const userId = params.userId as string;

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [recentBookmarks, setRecentBookmarks] = useState<RecentBookmark[]>([]);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchUserDetail();
  }, [userId]);

  const fetchUserDetail = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/admin/users/${userId}`);
      const data = await response.json();

      if (!response.ok) {
        if (response.status === 404) {
          alert("用户不存在");
          router.push("/admin/users");
        }
        throw new Error(data.error || "获取用户详情失败");
      }

      setUser(data.data.user);
      setRecentBookmarks(data.data.recentBookmarks || []);
    } catch (error) {
      console.error("获取用户详情失败:", error);
      alert(error instanceof Error ? error.message : "获取用户详情失败");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!confirm("确定要删除该用户吗？此操作不可恢复！")) {
      return;
    }

    setDeleting(true);

    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "删除用户失败");
      }

      alert("用户已删除");
      router.push("/admin/users");
    } catch (error) {
      console.error("删除用户失败:", error);
      alert(error instanceof Error ? error.message : "删除用户失败");
    } finally {
      setDeleting(false);
    }
  };

  const getFavicon = (url: string) => {
    try {
      const domain = new URL(url).hostname;
      return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
    } catch {
      return null;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-600">加载中...</div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 顶部导航栏 */}
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <button
                onClick={() => router.push("/admin/users")}
                className="text-gray-600 hover:text-gray-800 mr-4"
              >
                ← 返回
              </button>
              <h1 className="text-xl font-bold text-gray-800">
                用户详情
              </h1>
            </div>
          </div>
        </div>
      </nav>

      {/* 主要内容区域 */}
      <main className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {/* 用户基本信息 */}
        <div className="bg-white shadow-sm rounded-lg p-6 mb-6">
          <div className="flex items-start">
            {user.avatar ? (
              <img
                src={user.avatar}
                alt={user.nickname}
                className="w-24 h-24 rounded-full object-cover mr-6"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-gray-200 flex items-center justify-center mr-6">
                <span className="text-gray-500 text-3xl font-bold">
                  {user.nickname.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-gray-800 mb-2">
                {user.nickname}
              </h2>
              <div className="space-y-2 text-sm text-gray-600">
                <div className="flex items-center">
                  <span className="w-20 text-gray-500">邮箱:</span>
                  <a href={`mailto:${user.email}`} className="text-blue-600 hover:text-blue-800">
                    {user.email}
                  </a>
                </div>
                <div className="flex items-center">
                  <span className="w-20 text-gray-500">手机:</span>
                  <span>{user.phone || "未设置"}</span>
                </div>
                <div className="flex items-center">
                  <span className="w-20 text-gray-500">注册时间:</span>
                  <span>{new Date(user.createdAt).toLocaleString("zh-CN")}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 统计卡片 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <button
            onClick={() => router.push(`/admin/users/${userId}/bookmarks`)}
            className="bg-white shadow-sm rounded-lg p-6 hover:bg-gray-50 transition cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">收藏数</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">
                  {user.stats.bookmarkCount}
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
                    d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01"
                  />
                </svg>
              </div>
            </div>
          </button>

          <div className="bg-white shadow-sm rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">分组数</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">
                  {user.stats.groupCount}
                </p>
              </div>
              <div className="bg-purple-100 p-3 rounded-full">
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
                    d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"
                  />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-white shadow-sm rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">标签数</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">
                  {user.stats.tagCount}
                </p>
              </div>
              <div className="bg-yellow-100 p-3 rounded-full">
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
                    d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* 快捷操作 */}
        <div className="bg-white shadow-sm rounded-lg p-6 mb-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">快捷操作</h3>
          <div className="flex gap-3">
            <button
              onClick={() => router.push(`/admin/users/${userId}/bookmarks`)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition"
            >
              查看收藏
            </button>
            <button
              onClick={handleDeleteUser}
              disabled={deleting}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {deleting ? "删除中..." : "删除用户"}
            </button>
          </div>
        </div>

        {/* 最近收藏 */}
        <div className="bg-white shadow-sm rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-800">最近收藏</h3>
            <button
              onClick={() => router.push(`/admin/users/${userId}/bookmarks`)}
              className="text-blue-600 hover:text-blue-800 text-sm"
            >
              查看全部 →
            </button>
          </div>
          {recentBookmarks.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              暂无收藏记录
            </div>
          ) : (
            <div className="space-y-3">
              {recentBookmarks.map((bookmark) => (
                <div
                  key={bookmark.id}
                  className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition"
                >
                  {(() => {
                    const favicon = getFavicon(bookmark.url);
                    return favicon ? (
                      <img
                        src={favicon}
                        alt=""
                        className="w-5 h-5 mr-3 flex-shrink-0"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    ) : null;
                  })()}
                  <div className="flex-1 min-w-0">
                    <a
                      href={bookmark.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium text-gray-900 hover:text-blue-600 truncate block"
                    >
                      {bookmark.title || bookmark.url}
                    </a>
                    {bookmark.subtitle && (
                      <div className="text-xs text-gray-500 truncate">
                        {bookmark.subtitle}
                      </div>
                    )}
                    <div className="text-xs text-gray-400 truncate">
                      {bookmark.url}
                    </div>
                  </div>
                  <div className="text-xs text-gray-500 ml-4 whitespace-nowrap">
                    {new Date(bookmark.createdAt).toLocaleString("zh-CN")}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
