"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";

type User = {
  id: string;
  username: string;
  email?: string;
  avatar?: string;
  nickname?: string;
  phone?: string;
};

export default function SettingsPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [nickname, setNickname] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [emailCode, setEmailCode] = useState("");

  const [sendingCode, setSendingCode] = useState(false);
  const [countdown, setCountdown] = useState(0);

  const [emailExists, setEmailExists] = useState(false);
  const [nicknameExists, setNicknameExists] = useState(false);
  const [phoneExists, setPhoneExists] = useState(false);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      const parsedUser = JSON.parse(userData);
      setUser(parsedUser);
      setNickname(parsedUser.nickname || "");
      setPhone(parsedUser.phone || "");
      setEmail(parsedUser.email || "");
      setAvatarPreview(parsedUser.avatar || null);
    } else {
      router.push("/login");
    }
  }, [router]);

  // 发送邮箱验证码
  const handleSendCode = async () => {
    if (!email.trim()) {
      setError("请先输入邮箱");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError("邮箱格式不正确");
      return;
    }

    if (emailExists) {
      setError("该邮箱已注册");
      return;
    }

    // 如果邮箱没有改变，不需要发送验证码
    if (user && email.trim().toLowerCase() === user.email?.toLowerCase()) {
      setError("邮箱未改变");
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
          email: email.trim(),
          type: "change_email",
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

    // 如果邮箱没有改变，不需要检查
    if (user && email.trim().toLowerCase() === user.email?.toLowerCase()) {
      setEmailExists(false);
      return;
    }

    try {
      const response = await fetch(`/api/check-email?email=${encodeURIComponent(email)}`);
      const data = await response.json();
      setEmailExists(data.exists || false);
    } catch (error) {
      console.error("检查邮箱失败:", error);
      setEmailExists(false);
    }
  };

  // 检查昵称是否已被使用
  const checkNicknameExists = async (nickname: string) => {
    if (!nickname || nickname.trim().length === 0) {
      setNicknameExists(false);
      return;
    }

    // 如果昵称没有改变，不需要检查
    if (user && nickname.trim() === user.nickname) {
      setNicknameExists(false);
      return;
    }

    try {
      const response = await fetch(`/api/check-nickname?nickname=${encodeURIComponent(nickname)}`);
      const data = await response.json();
      setNicknameExists(data.exists);
    } catch (error) {
      console.error("检查昵称失败:", error);
      setNicknameExists(false);
    }
  };

  // 检查手机号是否已注册
  const checkPhoneExists = async (phone: string) => {
    if (!phone || phone.trim().length === 0) {
      setPhoneExists(false);
      return;
    }

    const phoneRegex = /^1[3-9]\d{9}$/;
    if (!phoneRegex.test(phone.trim())) {
      setPhoneExists(false);
      return;
    }

    // 如果手机号没有改变，不需要检查
    if (user && phone.trim() === user.phone) {
      setPhoneExists(false);
      return;
    }

    try {
      const response = await fetch(`/api/check-phone?phone=${encodeURIComponent(phone)}`);
      const data = await response.json();
      setPhoneExists(data.exists);
    } catch (error) {
      console.error("检查手机号失败:", error);
      setPhoneExists(false);
    }
  };

  // 处理头像上传
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 验证文件类型
    if (!file.type.startsWith('image/')) {
      setError("请上传图片文件");
      return;
    }

    // 验证文件大小（2MB）
    if (file.size > 2 * 1024 * 1024) {
      setError("图片大小不能超过2MB");
      return;
    }

    setUploadingAvatar(true);
    setError("");

    try {
      // 转换为base64
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64 = event.target?.result as string;

        const response = await fetch("/api/user/avatar", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            userId: user?.id,
            avatar: base64,
          }),
        });

        const data = await response.json();

        if (data.success) {
          localStorage.setItem("user", JSON.stringify(data.user));
          setUser(data.user);
          setAvatarPreview(data.user.avatar);
          setSuccess("头像更新成功！");
          setTimeout(() => setSuccess(""), 3000);
        } else {
          setError(data.error || "上传失败");
          setUploadingAvatar(false);
        }
      };

      reader.onerror = () => {
        setError("读取文件失败");
        setUploadingAvatar(false);
      };

      reader.readAsDataURL(file);
    } catch (error) {
      console.error("上传头像失败:", error);
      setError("上传失败，请稍后重试");
      setUploadingAvatar(false);
    }
  };

  // 保存设置
  const handleSave = async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      // 验证
      if (nickname.trim().length === 0) {
        setError("昵称不能为空");
        setLoading(false);
        return;
      }

      if (nickname.trim().length > 128) {
        setError("昵称不能超过128个字符");
        setLoading(false);
        return;
      }

      // 如果昵称被占用
      if (nicknameExists) {
        setError("该昵称已被使用");
        setLoading(false);
        return;
      }

      // 如果手机号被占用
      if (phoneExists) {
        setError("该手机号已被使用");
        setLoading(false);
        return;
      }

      // 验证手机号格式（如果填写了）
      if (phone && phone.trim()) {
        const phoneRegex = /^1[3-9]\d{9}$/;
        if (!phoneRegex.test(phone.trim())) {
          setError("手机号格式不正确");
          setLoading(false);
          return;
        }
      }

      // 验证邮箱格式
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        setError("邮箱格式不正确");
        setLoading(false);
        return;
      }

      // 如果邮箱改变了，需要验证码
      const emailChanged = user && email.trim().toLowerCase() !== user.email?.toLowerCase();
      if (emailChanged) {
        if (!emailCode.trim()) {
          setError("修改邮箱需要验证码");
          setLoading(false);
          return;
        }

        if (emailExists) {
          setError("该邮箱已注册");
          setLoading(false);
          return;
        }
      }

      const response = await fetch("/api/user/update", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: user?.id,
          nickname: nickname.trim(),
          phone: phone.trim() || null,
          email: email.trim(),
          emailCode: emailChanged ? emailCode.trim() : null,
        }),
      });

      const data = await response.json();

      if (data.success) {
        localStorage.setItem("user", JSON.stringify(data.user));
        setUser(data.user);
        setSuccess("保存成功！");
        setTimeout(() => {
          router.push("/");
        }, 1000);
      } else {
        setError(data.error || "保存失败");
      }
    } catch (error) {
      console.error("保存设置失败:", error);
      setError("保存失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    router.push("/");
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center gap-4">
            <button
              onClick={handleBack}
              className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">设置</h1>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg overflow-hidden">
          {/* 头像设置 */}
          <div className="p-6 border-b border-gray-200 dark:border-gray-700">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">头像设置</h2>
            <div className="flex items-center gap-6">
              <div className="relative group">
                <div className="w-24 h-24 rounded-lg overflow-hidden bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="头像" className="w-full h-full object-cover" />
                  ) : (
                    <img src="/favicon-icon.jpg" alt="默认头像" className="w-full h-full object-cover" />
                  )}
                </div>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-lg"
                >
                  <div className="text-white text-center">
                    <svg className="w-6 h-6 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span className="text-xs mt-1 block">更换头像</span>
                  </div>
                </button>
              </div>
              <div className="flex-1">
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                  点击头像上传新图片
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-500">
                  支持 JPG、PNG 格式，大小不超过 2MB
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </div>
            </div>
          </div>

          {/* 基本信息 */}
          <div className="p-6 border-b border-gray-200 dark:border-gray-700">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">基本信息</h2>
            <div className="space-y-4">
              {/* 昵称 */}
              <div>
                <label htmlFor="nickname" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  昵称 <span className="text-red-500">*</span>
                </label>
                <input
                  id="nickname"
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  onBlur={() => checkNicknameExists(nickname)}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white ${
                    nicknameExists ? "border-red-500" : "border-gray-300 dark:border-gray-600"
                  }`}
                  placeholder="请输入昵称"
                  maxLength={128}
                />
                {nicknameExists && (
                  <p className="text-sm text-red-600 dark:text-red-400 mt-1">该昵称已被使用</p>
                )}
              </div>

              {/* 手机号 */}
              <div>
                <label htmlFor="phone" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  手机号 <span className="text-gray-400 text-xs">(选填)</span>
                </label>
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  onBlur={() => checkPhoneExists(phone)}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white ${
                    phoneExists ? "border-red-500" : "border-gray-300 dark:border-gray-600"
                  }`}
                  placeholder="请输入手机号"
                  maxLength={11}
                />
                {phoneExists && (
                  <p className="text-sm text-red-600 dark:text-red-400 mt-1">该手机号已被使用</p>
                )}
              </div>

              {/* 邮箱 */}
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  邮箱 <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-2">
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={() => checkEmailExists(email)}
                    className={`flex-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white ${
                      emailExists ? "border-red-500" : "border-gray-300 dark:border-gray-600"
                    }`}
                    placeholder="请输入邮箱"
                  />
                  {email !== user.email && (
                    <button
                      type="button"
                      onClick={handleSendCode}
                      disabled={sendingCode || countdown > 0}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      {countdown > 0 ? `${countdown}秒` : sendingCode ? "发送中..." : "发送验证码"}
                    </button>
                  )}
                </div>
                {emailExists && (
                  <p className="text-sm text-red-600 dark:text-red-400 mt-1">该邮箱已被使用</p>
                )}
              </div>

              {/* 验证码 */}
              {email !== user.email && (
                <div>
                  <label htmlFor="emailCode" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    邮箱验证码
                  </label>
                  <input
                    id="emailCode"
                    type="text"
                    value={emailCode}
                    onChange={(e) => setEmailCode(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    placeholder="请输入验证码"
                    maxLength={6}
                  />
                </div>
              )}
            </div>
          </div>

          {/* 操作按钮 */}
          <div className="p-6">
            <div className="flex gap-3">
              <button
                onClick={handleBack}
                className="flex-1 px-6 py-2.5 bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleSave}
                disabled={loading || nicknameExists || phoneExists || emailExists}
                className="flex-1 px-6 py-2.5 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg hover:from-blue-600 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {loading ? "保存中..." : "保存"}
              </button>
            </div>
          </div>
        </div>

        {/* 错误提示 */}
        {error && (
          <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          </div>
        )}

        {/* 成功提示 */}
        {success && (
          <div className="mt-4 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
            <p className="text-sm text-green-600 dark:text-green-400">{success}</p>
          </div>
        )}
      </div>
    </div>
  );
}
