"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";

interface Admin {
  id: string;
  username: string;
  email: string;
  createdAt: string;
  stats: {
    approvedCount: number;
    rejectedCount: number;
    totalReviewCount: number;
  };
}

interface RecentReview {
  id: string;
  username: string;
  email: string;
  status: string;
  reviewNote: string | null;
  reviewedAt: string | null;
}

export default function AdminDetailPage() {
  const router = useRouter();
  const params = useParams();
  const adminId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [recentReviews, setRecentReviews] = useState<RecentReview[]>([]);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchAdminDetail();
  }, [adminId]);

  const fetchAdminDetail = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/admin/admins/${adminId}`);
      const data = await response.json();

      if (!response.ok) {
        if (response.status === 403) {
          alert("权限不足，仅超级管理员可访问此页面");
          router.push("/admin/dashboard");
          return;
        }
        if (response.status === 404) {
          alert("管理员不存在");
          router.push("/admin/admins");
          return;
        }
        throw new Error(data.error || "获取管理员详情失败");
      }

      setAdmin(data.data.admin);
      setRecentReviews(data.data.recentReviews || []);
    } catch (error) {
      console.error("获取管理员详情失败:", error);
      alert(error instanceof Error ? error.message : "获取管理员详情失败");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAdmin = async () => {
    if (!confirm(`确定要删除管理员 ${admin?.username} 吗？此操作不可恢复！`)) {
      return;
    }

    setDeleting(true);

    try {
      const response = await fetch(`/api/admin/admins/${adminId}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "删除管理员失败");
      }

      alert("管理员已删除");
      router.push("/admin/admins");
    } catch (error) {
      console.error("删除管理员失败:", error);
      alert(error instanceof Error ? error.message : "删除管理员失败");
    } finally {
      setDeleting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      approved: "bg-green-100 text-green-800",
      rejected: "bg-red-100 text-red-800",
      pending: "bg-yellow-100 text-yellow-800",
    };

    const labels = {
      approved: "已通过",
      rejected: "已拒绝",
      pending: "待审核",
    };

    return (
      <span
        className={`px-2 py-1 rounded-full text-xs font-medium ${
          styles[status as keyof typeof styles] || styles.pending
        }`}
      >
        {labels[status as keyof typeof labels] || status}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-600">加载中...</div>
      </div>
    );
  }

  if (!admin) {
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
                onClick={() => router.push("/admin/admins")}
                className="text-gray-600 hover:text-gray-800 mr-4"
              >
                ← 返回
              </button>
              <h1 className="text-xl font-bold text-gray-800">
                管理员详情
              </h1>
            </div>
          </div>
        </div>
      </nav>

      {/* 主要内容区域 */}
      <main className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {/* 管理员基本信息 */}
        <div className="bg-white shadow-sm rounded-lg p-6 mb-6">
          <div className="flex items-start">
            <div className="w-24 h-24 rounded-full bg-blue-100 flex items-center justify-center mr-6">
              <span className="text-blue-600 text-3xl font-bold">
                {admin.username.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-gray-800 mb-2 flex items-center">
                {admin.username}
                {admin.username === "admin" && (
                  <span className="ml-3 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                    超级管理员
                  </span>
                )}
              </h2>
              <div className="space-y-2 text-sm text-gray-600">
                <div className="flex items-center">
                  <span className="w-20 text-gray-500">邮箱:</span>
                  <a href={`mailto:${admin.email}`} className="text-blue-600 hover:text-blue-800">
                    {admin.email}
                  </a>
                </div>
                <div className="flex items-center">
                  <span className="w-20 text-gray-500">创建时间:</span>
                  <span>{new Date(admin.createdAt).toLocaleString("zh-CN")}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 统计卡片 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <div className="bg-white shadow-sm rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">总审核次数</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">
                  {admin.stats.totalReviewCount}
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
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
                  />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-white shadow-sm rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">通过申请</p>
                <p className="text-3xl font-bold text-green-600 mt-2">
                  {admin.stats.approvedCount}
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
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-white shadow-sm rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">拒绝申请</p>
                <p className="text-3xl font-bold text-red-600 mt-2">
                  {admin.stats.rejectedCount}
                </p>
              </div>
              <div className="bg-red-100 p-3 rounded-full">
                <svg
                  className="w-6 h-6 text-red-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* 快捷操作 */}
        {admin.username !== "admin" && (
          <div className="bg-white shadow-sm rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">快捷操作</h3>
            <div className="flex gap-3">
              <button
                onClick={handleDeleteAdmin}
                disabled={deleting}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {deleting ? "删除中..." : "删除管理员"}
              </button>
            </div>
          </div>
        )}

        {/* 最近审核记录 */}
        <div className="bg-white shadow-sm rounded-lg p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">最近审核记录</h3>
          {recentReviews.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              暂无审核记录
            </div>
          ) : (
            <div className="space-y-3">
              {recentReviews.map((review) => (
                <div
                  key={review.id}
                  className="flex items-start p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition"
                >
                  <div className="flex-1">
                    <div className="flex items-center mb-2">
                      <span className="text-sm font-medium text-gray-900 mr-2">
                        {review.username}
                      </span>
                      <span className="text-xs text-gray-500">
                        {review.email}
                      </span>
                      {getStatusBadge(review.status)}
                    </div>
                    {review.reviewNote && (
                      <div className="text-sm text-gray-600 mt-1">
                        <span className="text-gray-500">审核备注：</span>
                        {review.reviewNote}
                      </div>
                    )}
                  </div>
                  {review.reviewedAt && (
                    <div className="text-xs text-gray-500 ml-4 whitespace-nowrap">
                      {new Date(review.reviewedAt).toLocaleString("zh-CN")}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
