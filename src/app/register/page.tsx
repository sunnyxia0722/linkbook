"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sendingCode, setSendingCode] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [emailExists, setEmailExists] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [nicknameExists, setNicknameExists] = useState(false);
  const [checkingNickname, setCheckingNickname] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    code: "",
    nickname: "",
    phone: "",
    password: "",
    confirmPassword: "",
    // 安全问题
    question1: "",
    answer1: "",
    question2: "",
    answer2: "",
    question3: "",
    answer3: "",
  });

  // 检查邮箱是否已注册
  const checkEmailExists = async (email: string) => {
    if (!email || email.length === 0) {
      setEmailExists(false);
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setEmailExists(false);
      return;
    }

    if (checkingEmail) {
      return;
    }

    setCheckingEmail(true);
    try {
      const response = await fetch(`/api/check-email?email=${encodeURIComponent(email)}`);
      const data = await response.json();
      setEmailExists(data.exists || false);
    } catch (error) {
      console.error("检查邮箱失败:", error);
      setEmailExists(false);
    } finally {
      setCheckingEmail(false);
    }
  };

  // 邮箱输入框失焦时检查
  const handleEmailBlur = () => {
    checkEmailExists(formData.email);
  };

  // 检查昵称是否已被使用
  const checkNicknameExists = async (nickname: string) => {
    if (!nickname || nickname.trim().length === 0) {
      setNicknameExists(false);
      return;
    }

    if (checkingNickname) {
      return;
    }

    setCheckingNickname(true);
    try {
      const response = await fetch(`/api/check-nickname?nickname=${encodeURIComponent(nickname)}`);
      const data = await response.json();
      setNicknameExists(data.exists);
    } catch (error) {
      console.error("检查昵称失败:", error);
      setNicknameExists(false);
    } finally {
      setCheckingNickname(false);
    }
  };

  // 昵称输入框失焦时检查
  const handleNicknameBlur = () => {
    checkNicknameExists(formData.nickname);
  };

  // 发送验证码
  const handleSendCode = async () => {
    if (!formData.email.trim()) {
      setError("请先输入邮箱");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email.trim())) {
      setError("邮箱格式不正确");
      return;
    }

    if (emailExists) {
      setError("该邮箱已注册");
      return;
    }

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
          type: "register",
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      // 验证邮箱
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

      // 再次检查邮箱是否已注册
      if (emailExists) {
        setError("该邮箱已注册");
        setLoading(false);
        return;
      }

      // 验证验证码
      if (!formData.code.trim()) {
        setError("验证码不能为空");
        setLoading(false);
        return;
      }

      // 验证昵称
      if (!formData.nickname.trim()) {
        setError("昵称不能为空");
        setLoading(false);
        return;
      }

      // 再次检查昵称是否已被使用
      if (nicknameExists) {
        setError("该昵称已被使用，请更换");
        setLoading(false);
        return;
      }

      if (formData.nickname.trim().length > 128) {
        setError("昵称不能超过128个字符");
        setLoading(false);
        return;
      }

      // 验证手机号（如果填写了）
      if (formData.phone.trim()) {
        const phoneRegex = /^1[3-9]\d{9}$/;
        if (!phoneRegex.test(formData.phone.trim())) {
          setError("手机号格式不正确");
          setLoading(false);
          return;
        }
      }

      // 验证密码
      if (!formData.password.trim()) {
        setError("密码不能为空");
        setLoading(false);
        return;
      }

      if (formData.password.length < 6) {
        setError("密码至少6个字符");
        setLoading(false);
        return;
      }

      if (formData.password !== formData.confirmPassword) {
        setError("两次输入的密码不一致");
        setLoading(false);
        return;
      }

      // 验证安全问题
      if (!formData.question1 || !formData.answer1.trim()) {
        setError("请设置第1个安全问题");
        setLoading(false);
        return;
      }

      if (!formData.question2 || !formData.answer2.trim()) {
        setError("请设置第2个安全问题");
        setLoading(false);
        return;
      }

      if (!formData.question3 || !formData.answer3.trim()) {
        setError("请设置第3个安全问题");
        setLoading(false);
        return;
      }

      // 检查安全问题是否重复
      if (formData.question1 === formData.question2 || formData.question1 === formData.question3 || formData.question2 === formData.question3) {
        setError("安全问题不能重复");
        setLoading(false);
        return;
      }

      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: formData.email.trim(),
          code: formData.code.trim(),
          nickname: formData.nickname.trim(),
          phone: formData.phone.trim() || null,
          password: formData.password,
          // 安全问题
          securityQuestions: [
            { question: formData.question1, answer: formData.answer1.trim() },
            { question: formData.question2, answer: formData.answer2.trim() },
            { question: formData.question3, answer: formData.answer3.trim() },
          ],
        }),
      });

      const data = await response.json();

      if (data.success) {
        localStorage.setItem("user", JSON.stringify(data.user));
        router.push("/");
      } else {
        setError(data.error || "注册失败");
        setLoading(false);
      }
    } catch (error) {
      console.error("注册错误:", error);
      setError("注册失败，请稍后重试");
      setLoading(false);
    }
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
            注册账号
          </h1>
          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">
            创建您的云端私人网址仓库账号
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-4">
          {/* 邮箱（必填） */}
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              邮箱 <span className="text-red-500">*</span>
            </label>
            <input
              id="email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              onBlur={handleEmailBlur}
              className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base ${
                emailExists
                  ? "border-red-500 focus:ring-red-500"
                  : "border-gray-300 dark:border-gray-600 focus:ring-blue-500"
              }`}
              placeholder="请输入邮箱"
              disabled={loading}
              required
              autoComplete="email"
            />
            {emailExists && (
              <p className="text-sm text-red-600 dark:text-red-400 mt-1 font-medium">
                该邮箱已注册，请直接登录
              </p>
            )}
          </div>

          {/* 验证码 */}
          <div>
            <label htmlFor="code" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              验证码 <span className="text-red-500">*</span>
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

          {/* 昵称（必填） */}
          <div>
            <label htmlFor="nickname" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              昵称 <span className="text-red-500">*</span>
            </label>
            <input
              id="nickname"
              type="text"
              value={formData.nickname}
              onChange={(e) => setFormData({ ...formData, nickname: e.target.value })}
              onBlur={handleNicknameBlur}
              className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base ${
                nicknameExists
                  ? "border-red-500 focus:ring-red-500"
                  : "border-gray-300 dark:border-gray-600 focus:ring-blue-500"
              }`}
              placeholder="请输入您的昵称"
              disabled={loading}
              maxLength={128}
              required
              autoComplete="nickname"
            />
            {nicknameExists && (
              <p className="text-sm text-red-600 dark:text-red-400 mt-1 font-medium">
                该昵称已被使用，请更换
              </p>
            )}
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              昵称将用于标识您的收藏，最多128个字符
            </p>
          </div>

          {/* 手机号（选填） */}
          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              手机号 <span className="text-gray-400 text-xs">(选填)</span>
            </label>
            <input
              id="phone"
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
              placeholder="可用于手机号登录"
              disabled={loading}
              maxLength={11}
              autoComplete="tel"
            />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              可选填写，可用于手机号登录
            </p>
          </div>

          {/* 密码 */}
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              密码 <span className="text-red-500">*</span>
            </label>
            <input
              id="password"
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
              placeholder="请输入密码（至少6个字符）"
              disabled={loading}
              required
              autoComplete="new-password"
            />
          </div>

          {/* 确认密码 */}
          <div>
            <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              确认密码 <span className="text-red-500">*</span>
            </label>
            <input
              id="confirmPassword"
              type="password"
              value={formData.confirmPassword}
              onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
              placeholder="请再次输入密码"
              disabled={loading}
              required
              autoComplete="new-password"
            />
          </div>

          {/* 安全问题设置 */}
          <div className="space-y-3">
            <div className="text-sm font-medium text-gray-700 dark:text-gray-300">
              安全问题设置 <span className="text-red-500">*</span>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">用于忘记密码时验证身份</p>
            </div>

            {/* 问题1 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                问题 1
              </label>
              <select
                value={formData.question1}
                onChange={(e) => setFormData({ ...formData, question1: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
                disabled={loading}
                required
              >
                <option value="">请选择安全问题</option>
                <option value="你最喜欢的颜色是什么？">你最喜欢的颜色是什么？</option>
                <option value="你小学学校的名字是什么？">你小学学校的名字是什么？</option>
                <option value="你第一次养宠物的名字是什么？">你第一次养宠物的名字是什么？</option>
                <option value="你母亲的生日是哪一天？">你母亲的生日是哪一天？</option>
                <option value="你父亲的职业是什么？">你父亲的职业是什么？</option>
                <option value="你最喜欢的电影是什么？">你最喜欢的电影是什么？</option>
                <option value="你出生的城市是哪里？">你出生的城市是哪里？</option>
                <option value="你最喜欢的食物是什么？">你最喜欢的食物是什么？</option>
              </select>
              <input
                type="text"
                value={formData.answer1}
                onChange={(e) => setFormData({ ...formData, answer1: e.target.value })}
                className="w-full mt-2 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
                placeholder="请输入答案"
                disabled={loading}
                required
              />
            </div>

            {/* 问题2 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                问题 2
              </label>
              <select
                value={formData.question2}
                onChange={(e) => setFormData({ ...formData, question2: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
                disabled={loading}
                required
              >
                <option value="">请选择安全问题</option>
                <option value="你最喜欢的颜色是什么？">你最喜欢的颜色是什么？</option>
                <option value="你小学学校的名字是什么？">你小学学校的名字是什么？</option>
                <option value="你第一次养宠物的名字是什么？">你第一次养宠物的名字是什么？</option>
                <option value="你母亲的生日是哪一天？">你母亲的生日是哪一天？</option>
                <option value="你父亲的职业是什么？">你父亲的职业是什么？</option>
                <option value="你最喜欢的电影是什么？">你最喜欢的电影是什么？</option>
                <option value="你出生的城市是哪里？">你出生的城市是哪里？</option>
                <option value="你最喜欢的食物是什么？">你最喜欢的食物是什么？</option>
              </select>
              <input
                type="text"
                value={formData.answer2}
                onChange={(e) => setFormData({ ...formData, answer2: e.target.value })}
                className="w-full mt-2 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
                placeholder="请输入答案"
                disabled={loading}
                required
              />
            </div>

            {/* 问题3 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                问题 3
              </label>
              <select
                value={formData.question3}
                onChange={(e) => setFormData({ ...formData, question3: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
                disabled={loading}
                required
              >
                <option value="">请选择安全问题</option>
                <option value="你最喜欢的颜色是什么？">你最喜欢的颜色是什么？</option>
                <option value="你小学学校的名字是什么？">你小学学校的名字是什么？</option>
                <option value="你第一次养宠物的名字是什么？">你第一次养宠物的名字是什么？</option>
                <option value="你母亲的生日是哪一天？">你母亲的生日是哪一天？</option>
                <option value="你父亲的职业是什么？">你父亲的职业是什么？</option>
                <option value="你最喜欢的电影是什么？">你最喜欢的电影是什么？</option>
                <option value="你出生的城市是哪里？">你出生的城市是哪里？</option>
                <option value="你最喜欢的食物是什么？">你最喜欢的食物是什么？</option>
              </select>
              <input
                type="text"
                value={formData.answer3}
                onChange={(e) => setFormData({ ...formData, answer3: e.target.value })}
                className="w-full mt-2 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors text-base"
                placeholder="请输入答案"
                disabled={loading}
                required
              />
            </div>
          </div>

          {/* 错误提示 */}
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}

          {/* 提交按钮 */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 text-white py-3 sm:py-3 px-6 rounded-lg font-medium hover:from-blue-600 hover:to-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-base sm:text-lg touch-manipulation"
          >
            {loading ? "注册中..." : "立即注册"}
          </button>
        </form>

        <div className="mt-5 sm:mt-6 text-center space-y-2">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            已有账号？
            <a
              href="/login"
              className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
            >
              立即登录
            </a>
          </p>
          <a
            href="/"
            className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          >
            返回首页
          </a>
        </div>
      </div>
    </div>
  );
}
