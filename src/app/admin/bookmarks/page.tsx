"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

interface Tag {
  id: string;
  name: string;
  color: string;
}

interface User {
  id: string;
  nickname: string;
  email: string;
  avatar: string;
}

interface Group {
  id: string;
  name: string;
  color: string;
}

interface Bookmark {
  id: string;
  url: string;
  title: string;
  subtitle: string;
  note: string;
  serialNumber: string;
  createdAt: string;
  userId: string;
  groupId: string;
  user: User;
  group: Group;
  tags: Tag[];
}

export default function AdminBookmarksPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [search, setSearch] = useState("");
  const [filterUserId, setFilterUserId] = useState("");
  const [filterGroupId, setFilterGroupId] = useState("");
  const [filterTagId, setFilterTagId] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pageSize] = useState(20);
  const [deletingBookmarkId, setDeletingBookmarkId] = useState<string | null>(null);

  useEffect(() => {
    fetchUsers();
    fetchBookmarks();
  }, [page, search, filterUserId, filterGroupId, filterTagId]);

  const fetchUsers = async () => {
    try {
      const response = await fetch("/api/admin/users?limit=1000");
      const data = await response.json();
      if (data.users) {
        setUsers(data.users);
      }
    } catch (error) {
      console.error("获取用户列表失败:", error);
    }
  };

  const fetchBookmarks = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
        search,
      });

      if (filterUserId) params.append("userId", filterUserId);
      if (filterGroupId) params.append("groupId", filterGroupId);
      if (filterTagId) params.append("tagId", filterTagId);

      const response = await fetch(`/api/admin/bookmarks?${params}`);
      const data = await response.json();

      if (data.success) {
        setBookmarks(data.data.bookmarks);
        setTotal(data.data.total);
      }
    } catch (error) {
      console.error("获取收藏列表失败:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteBookmark = async (bookmarkId: string) => {
    if (!confirm("确定要删除该收藏吗？此操作不可恢复！")) {
      return;
    }

    setDeletingBookmarkId(bookmarkId);

    try {
      const response = await fetch(`/api/admin/bookmarks/${bookmarkId}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "删除收藏失败");
      }

      alert("收藏已删除");
      fetchBookmarks();
    } catch (error) {
      console.error("删除收藏失败:", error);
      alert(error instanceof Error ? error.message : "删除收藏失败");
    } finally {
      setDeletingBookmarkId(null);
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

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 顶部导航栏 */}
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <button
                onClick={() => router.push("/admin/dashboard")}
                className="text-gray-600 hover:text-gray-800 mr-4"
              >
                ← 返回
              </button>
              <h1 className="text-xl font-bold text-gray-800">
                全局收藏管理
              </h1>
            </div>
          </div>
        </div>
      </nav>

      {/* 主要内容区域 */}
      <main className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {/* 筛选栏 */}
        <div className="bg-white shadow-sm rounded-lg p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* 用户筛选 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                所属用户
              </label>
              <select
                value={filterUserId}
                onChange={(e) => {
                  setFilterUserId(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">全部用户</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.nickname}
                  </option>
                ))}
              </select>
            </div>

            {/* 搜索框 */}
            <div className="md:col-span-3">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                搜索
              </label>
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="搜索标题、URL、备注..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
        </div>

        {/* 收藏列表 */}
        {loading ? (
          <div className="text-center py-12 text-gray-600">加载中...</div>
        ) : bookmarks.length === 0 ? (
          <div className="text-center py-12 text-gray-600">暂无收藏数据</div>
        ) : (
          <div className="bg-white shadow-sm rounded-lg overflow-hidden relative">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    链接
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    所属用户
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    分组
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    标签
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    创建时间
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {bookmarks.map((bookmark) => (
                  <tr key={bookmark.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="flex items-start">
                        {(() => {
                          const favicon = getFavicon(bookmark.url);
                          return favicon ? (
                            <img
                              src={favicon}
                              alt=""
                              className="w-5 h-5 mr-3 mt-1 flex-shrink-0"
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                              }}
                            />
                          ) : null;
                        })()}
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-gray-900 truncate">
                            <a
                              href={bookmark.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:text-blue-600"
                            >
                              {bookmark.title || bookmark.url}
                            </a>
                          </div>
                          {bookmark.subtitle && (
                            <div className="text-xs text-gray-500 truncate">
                              {bookmark.subtitle}
                            </div>
                          )}
                          <div className="text-xs text-gray-400 truncate">
                            {bookmark.url}
                          </div>
                          {bookmark.note && (
                            <div className="text-xs text-gray-600 mt-1">
                              {bookmark.note}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <button
                        onClick={() => router.push(`/admin/users/${bookmark.userId}`)}
                        className="flex items-center hover:text-blue-600"
                      >
                        {bookmark.user?.avatar ? (
                          <img
                            src={bookmark.user.avatar}
                            alt={bookmark.user.nickname}
                            className="w-8 h-8 rounded-full object-cover mr-2"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center mr-2 flex-shrink-0">
                            <span className="text-gray-500 text-xs font-medium">
                              {bookmark.user?.nickname?.charAt(0).toUpperCase()}
                            </span>
                          </div>
                        )}
                        <div className="text-sm text-gray-900">
                          {bookmark.user?.nickname}
                        </div>
                      </button>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      {bookmark.group ? (
                        <span
                          className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium"
                          style={{
                            backgroundColor: `${bookmark.group.color}20`,
                            color: bookmark.group.color,
                          }}
                        >
                          {bookmark.group.name}
                        </span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1">
                        {bookmark.tags && bookmark.tags.length > 0 ? (
                          bookmark.tags.map((tag) => (
                            <span
                              key={tag.id}
                              className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium"
                              style={{
                                backgroundColor: `${tag.color}20`,
                                color: tag.color,
                              }}
                            >
                              {tag.name}
                            </span>
                          ))
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(bookmark.createdAt).toLocaleString("zh-CN")}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <button
                        onClick={() => router.push(`/admin/users/${bookmark.userId}/bookmarks`)}
                        className="text-blue-600 hover:text-blue-900 mr-3 pointer-events-auto"
                      >
                        查看
                      </button>
                      <button
                        onClick={() => handleDeleteBookmark(bookmark.id)}
                        disabled={deletingBookmarkId === bookmark.id}
                        className="text-red-600 hover:text-red-900 disabled:opacity-50 disabled:cursor-not-allowed pointer-events-auto"
                      >
                        {deletingBookmarkId === bookmark.id ? "删除中..." : "删除"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* 分页 */}
            {total > pageSize && (
              <div className="bg-white px-4 py-3 border-t border-gray-200 sm:px-6 relative z-10">
                <div className="flex items-center justify-between">
                  <div className="flex-1 flex justify-between sm:hidden">
                    <button
                      onClick={() => setPage(Math.max(1, page - 1))}
                      disabled={page === 1}
                      className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      上一页
                    </button>
                    <button
                      onClick={() => setPage(Math.min(Math.ceil(total / pageSize), page + 1))}
                      disabled={page >= Math.ceil(total / pageSize)}
                      className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      下一页
                    </button>
                  </div>
                  <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm text-gray-700">
                        第 {page} 页 / 共 {Math.ceil(total / pageSize)} 页（共 {total} 条）
                      </p>
                    </div>
                    <div>
                      <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                        <button
                          onClick={() => setPage(Math.max(1, page - 1))}
                          disabled={page === 1}
                          className="px-4 py-2 border border-gray-300 rounded-l-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          上一页
                        </button>
                        <button
                          onClick={() => setPage(Math.min(Math.ceil(total / pageSize), page + 1))}
                          disabled={page >= Math.ceil(total / pageSize)}
                          className="px-4 py-2 border border-gray-300 rounded-r-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          下一页
                        </button>
                      </nav>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
