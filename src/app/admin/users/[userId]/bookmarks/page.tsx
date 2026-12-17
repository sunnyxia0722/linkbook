"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";

interface Bookmark {
  id: string;
  url: string;
  title: string;
  subtitle: string;
  note: string;
  serialNumber: string;
  groupName: string;
  tags: Array<{ id: string; name: string; color: string }>;
  createdAt: string;
}

interface User {
  id: string;
  nickname: string;
  email: string;
  avatar: string;
}

interface Stats {
  totalBookmarks: number;
  totalGroups: number;
  totalTags: number;
  bookmarksByGroup: Array<{ groupName: string; count: number }>;
  topTags: Array<{ tagName: string; count: number }>;
  recentActivity: {
    addedThisWeek: number;
    deletedThisWeek: number;
    lastActiveAt: string | null;
  };
}

export default function UserBookmarksPage() {
  const router = useRouter();
  const params = useParams();
  const userId = params.userId as string;

  const [user, setUser] = useState<User | null>(null);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pageSize] = useState(20);

  const fetchUserBookmarks = async () => {
    try {
      setLoading(true);
      const params1 = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
        search,
      });

      const response = await fetch(
        `/api/admin/users/${userId}/bookmarks?${params1}`
      );
      const data = await response.json();

      if (data.success) {
        setUser(data.data.user);
        setBookmarks(data.data.bookmarks);
        setTotal(data.data.total);
      }
    } catch (error) {
      console.error("获取用户收藏失败:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await fetch(`/api/admin/users/${userId}/bookmarks/stats`);
      const data = await response.json();

      if (data.success) {
        setStats(data.data);
      }
    } catch (error) {
      console.error("获取统计信息失败:", error);
    }
  };

  useEffect(() => {
    fetchUserBookmarks();
    fetchStats();
  }, [userId, search, page]);

  const handleExport = async () => {
    try {
      const response = await fetch(
        `/api/admin/users/${userId}/bookmarks/export`
      );

      if (!response.ok) {
        throw new Error("导出失败");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${user?.nickname || "用户"}_收藏列表.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      alert("导出失败，请稍后重试");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* 页面头部 */}
      <div className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                用户收藏管理
              </h1>
              {user && (
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-sm text-gray-600 dark:text-gray-400">
                    {user.nickname} ({user.email})
                  </span>
                </div>
              )}
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleExport}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition flex items-center gap-2"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                导出Excel
              </button>
              <button
                onClick={() => router.push("/admin/users")}
                className="px-4 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-lg transition"
              >
                返回用户列表
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 左侧：统计信息 */}
          <div className="lg:col-span-1">
            {stats && (
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                  统计信息
                </h3>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 dark:text-gray-400">
                      收藏总数
                    </span>
                    <span className="font-semibold text-gray-900 dark:text-white">
                      {stats.totalBookmarks}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 dark:text-gray-400">
                      分组数量
                    </span>
                    <span className="font-semibold text-gray-900 dark:text-white">
                      {stats.totalGroups}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 dark:text-gray-400">
                      标签数量
                    </span>
                    <span className="font-semibold text-gray-900 dark:text-white">
                      {stats.totalTags}
                    </span>
                  </div>
                  <hr className="border-gray-200 dark:border-gray-700" />
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 dark:text-gray-400">
                      本周新增
                    </span>
                    <span className="font-semibold text-green-600">
                      +{stats.recentActivity.addedThisWeek}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 dark:text-gray-400">
                      本周删除
                    </span>
                    <span className="font-semibold text-red-600">
                      -{stats.recentActivity.deletedThisWeek}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {stats && stats.bookmarksByGroup.length > 0 && (
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                  分组分布
                </h3>
                <div className="space-y-3">
                  {stats.bookmarksByGroup.map((item) => (
                    <div key={item.groupName}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-600 dark:text-gray-400">
                          {item.groupName || "未分组"}
                        </span>
                        <span className="text-gray-900 dark:text-white font-medium">
                          {item.count}
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full"
                          style={{
                            width: `${(item.count / stats.totalBookmarks) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {stats && stats.topTags.length > 0 && (
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                  热门标签
                </h3>
                <div className="space-y-2">
                  {stats.topTags.map((item) => (
                    <div
                      key={item.tagName}
                      className="flex justify-between items-center text-sm"
                    >
                      <span className="text-gray-600 dark:text-gray-400">
                        {item.tagName}
                      </span>
                      <span className="text-gray-900 dark:text-white font-medium">
                        {item.count}次
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 右侧：收藏列表 */}
          <div className="lg:col-span-2">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-4 mb-6">
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="搜索标题或URL..."
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm overflow-hidden">
              {loading ? (
                <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                  加载中...
                </div>
              ) : bookmarks.length === 0 ? (
                <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                  暂无收藏记录
                </div>
              ) : (
                <>
                  <div className="divide-y divide-gray-200 dark:divide-gray-700">
                    {bookmarks.map((bookmark) => (
                      <div
                        key={bookmark.id}
                        className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              {bookmark.serialNumber && (
                                <span className="text-xs text-gray-500 dark:text-gray-400">
                                  #{bookmark.serialNumber}
                                </span>
                              )}
                              <a
                                href={bookmark.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline truncate"
                              >
                                {bookmark.title || "无标题"}
                              </a>
                            </div>
                            {bookmark.subtitle && (
                              <p className="text-xs text-gray-600 dark:text-gray-400 truncate mb-1">
                                {bookmark.subtitle}
                              </p>
                            )}
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                              {bookmark.url}
                            </p>
                            {bookmark.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-2">
                                {bookmark.tags.map((tag) => (
                                  <span
                                    key={tag.id}
                                    className="text-xs px-2 py-1 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400"
                                  >
                                    {tag.name}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="flex flex-col items-end gap-1 text-xs text-gray-500 dark:text-gray-400 flex-shrink-0">
                            {bookmark.groupName && (
                              <span>{bookmark.groupName}</span>
                            )}
                            <span>
                              {new Date(bookmark.createdAt).toLocaleDateString(
                                "zh-CN"
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* 分页 */}
                  {total > pageSize && (
                    <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700">
                      <div className="flex items-center justify-between">
                        <div className="text-sm text-gray-500 dark:text-gray-400">
                          共 {total} 条记录
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            disabled={page === 1}
                            className="px-3 py-1 border border-gray-300 dark:border-gray-600 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed dark:text-white dark:bg-gray-700"
                          >
                            上一页
                          </button>
                          <span className="px-3 py-1 text-sm text-gray-500 dark:text-gray-400">
                            {page} / {Math.ceil(total / pageSize)}
                          </span>
                          <button
                            onClick={() =>
                              setPage((p) =>
                                Math.min(Math.ceil(total / pageSize), p + 1)
                              )
                            }
                            disabled={page >= Math.ceil(total / pageSize)}
                            className="px-3 py-1 border border-gray-300 dark:border-gray-600 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed dark:text-white dark:bg-gray-700"
                          >
                            下一页
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
