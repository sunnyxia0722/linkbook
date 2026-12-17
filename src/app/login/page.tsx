"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [requiresAccountSelection, setRequiresAccountSelection] = useState(false);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [cleanupLoading, setCleanupLoading] = useState(false);
  const [formData, setFormData] = useState({
    identifier: "",
    password: "",
  });

  // 从URL参数获取手机号并自动填充
  useEffect(() => {
    const phoneFromUrl = searchParams.get("phone");
    if (phoneFromUrl) {
      setFormData((prev) => ({ ...prev, identifier: phoneFromUrl }));
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      // 验证
      if (!formData.identifier.trim()) {
        setError("账号不能为空");
        setLoading(false);
        return;
      }

      if (!formData.password.trim()) {
        setError("密码不能为空");
        setLoading(false);
        return;
      }

      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          identifier: formData.identifier.trim(),
          password: formData.password,
        }),
      });

      const data = await response.json();

      // 检测是否需要选择账号（一个手机号多个账号）
      if (data.requiresAccountSelection) {
        setRequiresAccountSelection(true);
        setAccounts(data.accounts);
        setLoading(false);
        return;
      }

      if (data.success) {
        // 保存用户信息到localStorage
        localStorage.setItem("user", JSON.stringify(data.user));
        router.push("/");
      } else {
        setError(data.error || "登录失败");
        setLoading(false);
      }
    } catch (error) {
      console.error("登录错误:", error);
      setError("登录失败，请稍后重试");
      setLoading(false);
    }
  };

  // 选择账号并清理其他账号
  const handleSelectAccount = async (selectedAccountId: string) => {
    setCleanupLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/cleanup-duplicate-users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          phone: formData.identifier,
          keepUserId: selectedAccountId,
        }),
      });

      const data = await response.json();

      if (data.success) {
        // 清理成功，重新登录
        const loginResponse = await fetch("/api/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            identifier: formData.identifier.trim(),
            password: formData.password,
          }),
        });

        const loginData = await loginResponse.json();

        if (loginData.success) {
          localStorage.setItem("user", JSON.stringify(loginData.user));
          router.push("/");
        } else {
          setError("登录失败，请重试");
          setCleanupLoading(false);
        }
      } else {
        setError(data.error || "清理失败，请稍后重试");
        setCleanupLoading(false);
      }
    } catch (error) {
      console.error("选择账号错误:", error);
      setError("操作失败，请稍后重试");
      setCleanupLoading(false);
    }
  };

  const handleGoToRegister = () => {
    router.push("/register");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 px-4 py-6 sm:px-6">
      <div className="w-full max-w-md bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-5 sm:p-8">
        <div className="text-center mb-6 sm:mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl mb-3 sm:mb-4">
            <svg className="w-7 h-7 sm:w-8 sm:h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
            </svg>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-2">
            登录
          </h1>
          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">
            欢迎使用云端私人网址仓库
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
          <div>
            <label htmlFor="identifier" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              昵称 / 邮箱 / 手机号
            </label>
            <input
              id="identifier"
              type="text"
              value={formData.identifier}
              onChange={(e) => setFormData({ ...formData, identifier: e.target.value })}
              className="w-full px-4 py-3 sm:py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
              placeholder="请输入昵称、邮箱或手机号"
              disabled={loading}
              required
              autoComplete="username"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              密码
            </label>
            <input
              id="password"
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full px-4 py-3 sm:py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
              placeholder="请输入密码"
              disabled={loading}
              required
              autoComplete="current-password"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}

          {requiresAccountSelection && accounts.length > 0 && (
            <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
              <h3 className="text-sm font-semibold text-yellow-800 dark:text-yellow-200 mb-3">
                检测到该手机号有多个账号，请选择要保留的账号：
              </h3>
              <div className="space-y-2">
                {accounts.map((account) => (
                  <button
                    key={account.id}
                    type="button"
                    onClick={() => handleSelectAccount(account.id)}
                    disabled={cleanupLoading}
                    className="w-full text-left p-3 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg hover:border-blue-500 dark:hover:border-blue-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed touch-manipulation"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-gray-900 dark:text-white">
                          {account.nickname}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          创建时间：{new Date(account.createdAt).toLocaleString('zh-CN')}
                        </p>
                      </div>
                      {cleanupLoading && (
                        <svg className="animate-spin h-5 w-5 text-blue-500" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                        </svg>
                      )}
                    </div>
                  </button>
                ))}
              </div>
              <p className="text-xs text-yellow-700 dark:text-yellow-300 mt-2">
                ⚠️ 选择后，其他账号将被永久删除，无法恢复
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || requiresAccountSelection}
            className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 text-white py-3 sm:py-3 px-6 rounded-lg font-medium hover:from-blue-600 hover:to-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-base sm:text-lg touch-manipulation"
          >
            {loading ? "登录中..." : "登录"}
          </button>
        </form>

        <div className="mt-5 sm:mt-6 text-center space-y-2">
          <div className="flex justify-center items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
            <a
              href="/forgot-password"
              className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
            >
              忘记密码
            </a>
            <span className="text-gray-400">|</span>
            <a
              href="/register"
              className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
            >
              立即注册
            </a>
          </div>
          <a
            href="/"
            className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors block"
          >
            返回首页
          </a>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
        <p className="mt-4 text-gray-600 dark:text-gray-400">加载中...</p>
      </div>
    </div>}>
      <LoginForm />
    </Suspense>
  );
}
