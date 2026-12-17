"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// 预设的安全问题列表
const SECURITY_QUESTIONS = [
  "你最喜欢的颜色是什么？",
  "你小学学校的名字是什么？",
  "你第一次养宠物的名字是什么？",
  "你母亲的生日是哪一天？",
  "你父亲的职业是什么？",
  "你最喜欢的电影是什么？",
  "你出生的城市是哪里？",
  "你最喜欢的食物是什么？",
];

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState(1); // 1: 输入邮箱, 2: 回答问题, 3: 邮箱验证码+重置密码
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sendingCode, setSendingCode] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [userData, setUserData] = useState<any>(null);
  const [skipSecurityQuestions, setSkipSecurityQuestions] = useState(false); // 是否跳过安全问题（未设置或验证失败）

  const [formData, setFormData] = useState({
    email: "",
    // 安全问题答案
    answer1: "",
    answer2: "",
    answer3: "",
    // 重置密码
    code: "",
    newPassword: "",
    confirmPassword: "",
  });

  // 步骤1：查询用户信息
  const handleStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (!formData.email.trim()) {
        setError("邮箱不能为空");
        setLoading(false);
        return;
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.email.trim())) {
        setError("邮箱格式不正确");
        setLoading(false);
        return;
      }

      const response = await fetch(`/api/auth/forgot-password?email=${encodeURIComponent(formData.email.trim())}`);
      const data = await response.json();

      if (data.success && data.user) {
        setUserData(data.user);

        // 检查用户是否设置了安全问题
        if (!data.user.securityQuestion1 || !data.user.securityQuestion2 || !data.user.securityQuestion3) {
          // 未设置安全问题，直接进入邮箱验证码步骤
          setSkipSecurityQuestions(true);
          setStep(3);
          setLoading(false);
        } else {
          // 已设置安全问题，进入安全问题验证步骤
          setSkipSecurityQuestions(false);
          setStep(2);
          setLoading(false);
        }
      } else {
        setError(data.error || "账号不存在");
        setLoading(false);
      }
    } catch (error) {
      console.error("查询账号错误:", error);
      setError("查询失败，请稍后重试");
      setLoading(false);
    }
  };

  // 步骤2：验证安全问题
  const handleStep2 = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (!formData.answer1.trim() || !formData.answer2.trim() || !formData.answer3.trim()) {
        setError("请回答所有安全问题");
        setLoading(false);
        return;
      }

      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: formData.email.trim(),
          answers: [
            formData.answer1.trim(),
            formData.answer2.trim(),
            formData.answer3.trim(),
          ],
        }),
      });

      const data = await response.json();

      if (data.success) {
        // 如果是跳过安全问题（未设置），直接进入邮箱验证码
        if (data.skipSecurityQuestions) {
          setSkipSecurityQuestions(true);
        }
        setStep(3);
        setLoading(false);
      } else {
        // 安全问题验证失败，使用邮箱验证码验证
        setSkipSecurityQuestions(true);
        setStep(3);
        setError(data.error || "安全问题验证失败，请使用邮箱验证码验证");
        setLoading(false);
      }
    } catch (error) {
      console.error("验证安全问题错误:", error);
      // 发生错误也使用邮箱验证码验证
      setSkipSecurityQuestions(true);
      setStep(3);
      setError("验证失败，请使用邮箱验证码验证");
      setLoading(false);
    }
  };

  // 发送验证码
  const handleSendCode = async () => {
    if (sendingCode || countdown > 0) {
      return;
    }

    setSendingCode(true);
    setError("");

    try {
      const response = await fetch("/api/auth/send-email-code", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: formData.email.trim(),
          type: "reset_password",
        }),
      });

      const data = await response.json();

      if (data.success) {
        setCountdown(60);
        const timer = setInterval(() => {
          setCountdown((prev) => {
            if (prev <= 1) {
              clearInterval(timer);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);

        if (data.code) {
          setError(`开发环境验证码: ${data.code}`);
        }
      } else {
        setError(data.error || "发送验证码失败");
      }
    } catch (error) {
      console.error("发送验证码失败:", error);
      setError("发送验证码失败，请稍后重试");
    } finally {
      setSendingCode(false);
    }
  };

  // 步骤3：重置密码
  const handleStep3 = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      // 验证验证码
      if (!formData.code.trim()) {
        setError("验证码不能为空");
        setLoading(false);
        return;
      }

      // 验证新密码
      if (!formData.newPassword.trim()) {
        setError("新密码不能为空");
        setLoading(false);
        return;
      }

      if (formData.newPassword.length < 6) {
        setError("密码至少6个字符");
        setLoading(false);
        return;
      }

      if (formData.newPassword !== formData.confirmPassword) {
        setError("两次输入的密码不一致");
        setLoading(false);
        return;
      }

      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: formData.email.trim(),
          code: formData.code.trim(),
          newPassword: formData.newPassword,
        }),
      });

      const data = await response.json();

      if (data.success) {
        alert("密码重置成功，请使用新密码登录");
        router.push("/login");
      } else {
        setError(data.error || "重置密码失败");
        setLoading(false);
      }
    } catch (error) {
      console.error("重置密码错误:", error);
      setError("重置失败，请稍后重试");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 px-4 py-6 sm:px-6">
      <div className="w-full max-w-md bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-5 sm:p-8">
        <div className="text-center mb-6 sm:mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl mb-3 sm:mb-4">
            <svg className="w-7 h-7 sm:w-8 sm:h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
            </svg>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-2">
            忘记密码
          </h1>
          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">
            {step === 1 && "请输入您的注册邮箱"}
            {step === 2 && "请回答安全问题以验证身份"}
            {step === 3 && "请输入邮箱验证码和新密码"}
          </p>
        </div>

        {/* 步骤进度指示 */}
        <div className="flex justify-center mb-6">
          <div className="flex space-x-2">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-2 rounded-full transition-all ${
                  s <= step ? "bg-blue-500 w-8" : "bg-gray-300 dark:bg-gray-600 w-2"
                }`}
              />
            ))}
          </div>
        </div>

        {/* 步骤1：输入邮箱 */}
        {step === 1 && (
          <form onSubmit={handleStep1} className="space-y-4 sm:space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                注册邮箱
              </label>
              <input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-4 py-3 sm:py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
                placeholder="请输入您的注册邮箱"
                disabled={loading}
                required
                autoComplete="email"
              />
            </div>

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 text-white py-3 sm:py-3 px-6 rounded-lg font-medium hover:from-blue-600 hover:to-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-base sm:text-lg touch-manipulation"
            >
              {loading ? "查询中..." : "下一步"}
            </button>
          </form>
        )}

        {/* 步骤2：回答安全问题 */}
        {step === 2 && userData && (
          <form onSubmit={handleStep2} className="space-y-4 sm:space-y-5">
            <div className="p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
              <p className="text-sm text-blue-600 dark:text-blue-400">
                💡 请回答以下安全问题（3个问题答对2个即可），回答失败将切换到邮箱验证码验证
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                问题 1
              </label>
              <p className="text-base text-gray-900 dark:text-white mb-2">
                {userData.securityQuestion1}
              </p>
              <input
                type="text"
                value={formData.answer1}
                onChange={(e) => setFormData({ ...formData, answer1: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
                placeholder="请输入答案"
                disabled={loading}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                问题 2
              </label>
              <p className="text-base text-gray-900 dark:text-white mb-2">
                {userData.securityQuestion2}
              </p>
              <input
                type="text"
                value={formData.answer2}
                onChange={(e) => setFormData({ ...formData, answer2: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
                placeholder="请输入答案"
                disabled={loading}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                问题 3
              </label>
              <p className="text-base text-gray-900 dark:text-white mb-2">
                {userData.securityQuestion3}
              </p>
              <input
                type="text"
                value={formData.answer3}
                onChange={(e) => setFormData({ ...formData, answer3: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
                placeholder="请输入答案"
                disabled={loading}
                required
              />
            </div>

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
              </div>
            )}

            <div className="flex space-x-3">
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setError("");
                }}
                disabled={loading}
                className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-base touch-manipulation"
              >
                上一步
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-gradient-to-r from-blue-500 to-indigo-600 text-white py-3 px-6 rounded-lg font-medium hover:from-blue-600 hover:to-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-base touch-manipulation"
              >
                {loading ? "验证中..." : "下一步"}
              </button>
            </div>
          </form>
        )}

        {/* 步骤3：邮箱验证码 + 重置密码 */}
        {step === 3 && (
          <form onSubmit={handleStep3} className="space-y-4 sm:space-y-5">
            <div>
              <label htmlFor="code" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                邮箱验证码 <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="code"
                  type="text"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
                  placeholder="请输入验证码"
                  disabled={loading}
                  maxLength={6}
                  required
                  autoComplete="one-time-code"
                />
                <button
                  type="button"
                  onClick={handleSendCode}
                  disabled={sendingCode || countdown > 0 || loading}
                  className="px-4 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg font-medium hover:from-blue-600 hover:to-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-base whitespace-nowrap touch-manipulation"
                >
                  {countdown > 0 ? `${countdown}秒` : sendingCode ? "发送中..." : "发送验证码"}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="newPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                新密码
              </label>
              <input
                id="newPassword"
                type="password"
                value={formData.newPassword}
                onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
                placeholder="请输入新密码（至少6个字符）"
                disabled={loading}
                required
                autoComplete="new-password"
              />
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                确认新密码
              </label>
              <input
                id="confirmPassword"
                type="password"
                value={formData.confirmPassword}
                onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
                placeholder="请再次输入新密码"
                disabled={loading}
                required
                autoComplete="new-password"
              />
            </div>

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
              </div>
            )}

            <div className="flex space-x-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                disabled={loading}
                className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-base touch-manipulation"
              >
                上一步
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-gradient-to-r from-blue-500 to-indigo-600 text-white py-3 px-6 rounded-lg font-medium hover:from-blue-600 hover:to-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-base touch-manipulation"
              >
                {loading ? "重置中..." : "重置密码"}
              </button>
            </div>
          </form>
        )}

        <div className="mt-5 sm:mt-6 text-center space-y-2">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            记起密码了？
            <a
              href="/login"
              className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
            >
              立即登录
            </a>
          </p>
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
