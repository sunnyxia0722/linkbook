"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

// 导入拆分的组件和类型
import {
  User,
  Group,
  Tag,
  Bookmark,
  DeleteRecord,
  AISuggestion,
  MessageData,
  SortBy,
} from './components/home';
import { Header } from './components/home/Header';
import { FilterBar } from './components/home/FilterBar';
import { Pagination } from './components/home/Pagination';
import { GroupSelector } from './components/home/GroupSelector';
import { TagSelector } from './components/home/TagSelector';
import { SmartRecommendationModal } from './components/home/SmartRecommendationModal';
import { NotificationPanel } from './components/home/NotificationPanel';
import { useActiveTask } from './components/home/hooks/useActiveTask';

export default function HomePage() {
  const router = useRouter();
  const activeTask = useActiveTask();
  const [user, setUser] = useState<User | null>(null);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingBookmark, setEditingBookmark] = useState<Bookmark | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<'serialNumber' | 'createdAt'>('serialNumber'); // 排序方式：序号或时间
  const [showAISearch, setShowAISearch] = useState(false);
  const [aiQuery, setAiQuery] = useState("");
  const [aiSearching, setAiSearching] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<any[]>([]);
  const [showTagModal, setShowTagModal] = useState(false);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [existingBookmarkForUrl, setExistingBookmarkForUrl] = useState<Bookmark | null>(null);

  // 删除同时删除网址的选项
  const [deleteGroupWithBookmarks, setDeleteGroupWithBookmarks] = useState(false);
  const [deleteTagWithBookmarks, setDeleteTagWithBookmarks] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const isDeletingRef = useRef(false);

  // 批量删除警示确认
  const [showBatchDeleteWarning, setShowBatchDeleteWarning] = useState(false);
  const [pendingBatchDelete, setPendingBatchDelete] = useState<{
    type: 'group' | 'tag';
    id: string;
    name: string;
  } | null>(null);

  // 删除记录和恢复状态
  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const [deleteRecords, setDeleteRecords] = useState<Array<{
    id: string;
    userId: string;
    deletionType: 'bookmark' | 'group' | 'tag';
    sourceName: string | null;
    bookmarks: Array<{
      id: string;
      url: string;
      title?: string;
      subtitle?: string;
      note?: string;
      groupId?: string | null;
      tags: Array<{ id: string; userId: string; name: string; color?: string | null }>;
      serialNumber?: string;
      groupName?: string | null;
    }>;
    deletedAt: string;
    createdAt: string;
  }>>([]);
  const [isRestoring, setIsRestoring] = useState(false);

  // 项目级消息提示弹窗（替代 alert()）
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [messageData, setMessageData] = useState<{
    title: string;
    message: string;
    type: 'success' | 'error' | 'info';
  }>({
    title: '',
    message: '',
    type: 'info',
  });
  const [countdown, setCountdown] = useState<number | null>(null); // 倒计时秒数

  // 隐藏标签弹窗状态
  const [showHiddenTagsModal, setShowHiddenTagsModal] = useState(false);
  const [currentHiddenTags, setCurrentHiddenTags] = useState<Tag[]>([]);

  // 使用 ref 跟踪是否是首次加载，避免重复调用 loadBookmarks
  const isFirstLoad = useRef(true);

  // 表单状态
  const [formData, setFormData] = useState({
    url: "",
    title: "",
    subtitle: "",
    note: "",
    groupId: "",
    tags: [] as string[],
  });

  // 保存状态
  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // 抓取状态
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractingStep, setExtractingStep] = useState(0); // 0=未开始, 1=第一步, 2=第二步, 3=第三步
  const [extractingMessage, setExtractingMessage] = useState("");

  // 模态框内创建分组/标签状态
  const [showAddGroupInModal, setShowAddGroupInModal] = useState(false);
  const [showAddTagInModal, setShowAddTagInModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupColor, setNewGroupColor] = useState("#3b82f6");
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState("#3b82f6");

  const [groupFormData, setGroupFormData] = useState({
    name: "",
  });

  const [tagFormData, setTagFormData] = useState({
    name: "",
  });

  // 全部标签模态框状态
  const [showAllTagsModal, setShowAllTagsModal] = useState(false);
  const [tagSearchQuery, setTagSearchQuery] = useState("");

  // 智能推荐状态
  const [showRecommendationModal, setShowRecommendationModal] = useState(false);
  const [recommendationTaskId, setRecommendationTaskId] = useState<string | null>(null);
  const [recommendationBookmarkId, setRecommendationBookmarkId] = useState<string | null>(null);

  // 昵称设置模态框状态（已废弃，使用设置页面）
  // const [showNicknameModal, setShowNicknameModal] = useState(false);
  // const [newNickname, setNewNickname] = useState("");
  // const [isUpdatingNickname, setIsUpdatingNickname] = useState(false);

  // 分页状态
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(6); // 固定每页显示6个（2行×3列）
  const [jumpToPage, setJumpToPage] = useState(""); // 手动跳转页码

  // 新添加网址高亮状态
  const [newlyAddedId, setNewlyAddedId] = useState<string | null>(null);

  // 编辑时的页码状态
  const [editingBookmarkPage, setEditingBookmarkPage] = useState<number | null>(null);

  // 标记是否需要刷新（用于编辑保存后强制刷新）
  const [needRefresh, setNeedRefresh] = useState(false);

  // 实时添加时间状态
  const [addCurrentTime, setAddCurrentTime] = useState<Date>(new Date());

  // 即将添加的序号
  const [nextSerialNumber, setNextSerialNumber] = useState<string | null>(null);

  // 添加时保存的序号（用于跳转计算）
  const [savedNextSerialNumber, setSavedNextSerialNumber] = useState<string | null>(null);

  // 网址验证状态
  const [urlValidationResult, setUrlValidationResult] = useState<{
    isValid: boolean;
    isAccessible: boolean;
    errorMessage: string;
  }>({
    isValid: false,
    isAccessible: false,
    errorMessage: ""
  });

  // 邮箱图标引用（用于NotificationPanel动画）
  const inboxIconRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      setUser(JSON.parse(userData));
      loadGroups();
      loadTags();
      loadBookmarks();

      // 加载删除记录（从后端）
      loadDeleteRecords();
    } else {
      // 跳转到登录页面
      router.push("/login");
    }
  }, [router]);

  const loadGroups = async () => {
    try {
      const userData = localStorage.getItem("user");
      if (!userData) return;
      const user = JSON.parse(userData);
      const response = await fetch(`/api/groups?userId=${user.id}`);
      const data = await response.json();
      if (data.success) {
        setGroups(data.groups);
      }
    } catch (error) {
      console.error("加载分组失败:", error);
    }
  };

  const loadTags = async () => {
    try {
      const userData = localStorage.getItem("user");
      if (!userData) return;
      const user = JSON.parse(userData);
      const response = await fetch(`/api/tags?userId=${user.id}`);
      const data = await response.json();
      if (data.success) {
        setTags(data.tags);
      }
    } catch (error) {
      console.error("加载标签失败:", error);
    }
  };

  // 计算能显示的标签数量（基于容器宽度和标签长度）
  const calculateVisibleTags = (tags: Tag[], containerWidth: number): { visible: Tag[]; hidden: Tag[] } => {
    if (tags.length === 0) {
      return { visible: [], hidden: [] };
    }

    const TAG_PADDING = 6; // px-1.5 = 6px
    const TAG_GAP = 2; // gap-0.5 = 2px
    const PLUS_BTN_WIDTH = 44; // "+N"按钮的预估宽度（16px字体下更大）
    // 可用宽度 = 传入的标签区域宽度 - 安全边距
    // 传入的containerWidth已经是标签区域的实际可用宽度了（减去了前缀、padding、border等）
    const availableWidth = containerWidth - 10; // 增加安全边距到10px

    let totalWidth = 0;
    let visibleCount = 0;

    for (let i = 0; i < tags.length; i++) {
      // 计算单个标签的宽度（不设最大宽度限制，允许标签完整显示）
      const tagTextWidth = tags[i].name.length * 16 + 10; // 16px字体，每个字符约16px宽
      const tagWidth = tagTextWidth + TAG_PADDING * 2 + TAG_GAP;

      // 计算剩余的标签数量
      const remainingTags = tags.length - i - 1;
      const needPlusBtn = remainingTags > 0;
      const plusBtnWidth = needPlusBtn ? PLUS_BTN_WIDTH + TAG_GAP : 0;

      // 检查当前标签和"+剩余数量"按钮是否还能放下
      if (totalWidth + tagWidth + plusBtnWidth <= availableWidth) {
        totalWidth += tagWidth;
        visibleCount++;
      } else {
        // 如果放不下，但至少要显示一个标签（如果空间足够）
        if (visibleCount === 0 && totalWidth + tagWidth <= availableWidth) {
          totalWidth += tagWidth;
          visibleCount++;
        }
        break;
      }
    }

    return {
      visible: tags.slice(0, visibleCount),
      hidden: tags.slice(visibleCount),
    };
  };

  const loadDeleteRecords = async () => {
    try {
      const userData = localStorage.getItem("user");
      if (!userData) return;
      const user = JSON.parse(userData);

      const response = await fetch(`/api/deletion-history?userId=${user.id}`);
      const data = await response.json();
      if (data.success) {
        setDeleteRecords(data.history);
      }
    } catch (error) {
      console.error("加载删除记录失败:", error);
    }
  };

  const loadBookmarks = async () => {
    setLoading(true);
    try {
      const userData = localStorage.getItem("user");
      if (!userData) return;
      const user = JSON.parse(userData);

      let url = `/api/bookmarks?userId=${user.id}`;
      if (selectedGroup) url += `&groupId=${selectedGroup}`;
      if (selectedTags.length > 0) url += `&tagId=${selectedTags[0]}`;
      if (searchQuery) url += `&query=${encodeURIComponent(searchQuery)}`;
      url += `&sortBy=${sortBy}`;

      const response = await fetch(url);
      const data = await response.json();
      if (data.success) {
        setBookmarks(data.bookmarks);

        // 检查是否有新添加的网址ID
        const newId = localStorage.getItem('newlyAddedBookmarkId');
        if (newId) {
          setNewlyAddedId(newId);
          console.log("检测到新添加的网址ID:", newId);
          
          // 1.5秒后清除高亮
          setTimeout(() => {
            setNewlyAddedId(null);
            localStorage.removeItem('newlyAddedBookmarkId');
            console.log("清除新添加网址高亮");
          }, 1500);
        }
      }
    } catch (error) {
      console.error("加载网址失败:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadBookmarks();
      setCurrentPage(1); // 筛选条件改变时重置到第一页
    }
  }, [user, selectedGroup, selectedTags, searchQuery, sortBy]);

  // 监听页面变化，自动刷新网址列表（确保每次跳转都会刷新）
  useEffect(() => {
    if (user && currentPage > 0) {
      if (!isFirstLoad.current) {
        loadBookmarks();
      } else {
        isFirstLoad.current = false;
      }
    }
  }, [currentPage]);

  // 倒计时自动关闭消息弹窗（仅对成功消息）
  const [isMounted, setIsMounted] = useState(false); // 客户端是否已挂载

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (showMessageModal && messageData.type === 'success') {
      setCountdown(2); // 2秒倒计时

      const timer = setInterval(() => {
        setCountdown(prev => {
          if (prev === null || prev <= 1) {
            clearInterval(timer);
            setShowMessageModal(false);
            setCountdown(null);
            return null;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [showMessageModal, messageData.type]);

  // 监听需要刷新标记，强制刷新（用于编辑保存后）
  useEffect(() => {
    if (user && needRefresh) {
      console.log("检测到需要刷新标记，调用 loadBookmarks");
      loadBookmarks();
      setNeedRefresh(false);
    }
  }, [needRefresh, user]);

  // 实时更新添加时间（每分钟更新一次）
  useEffect(() => {
    // 打开添加弹窗时，开始实时更新时间
    if (showAddModal) {
      // 立即更新一次
      setAddCurrentTime(new Date());

      // 保存即将添加的序号，用于跳转计算
      setSavedNextSerialNumber(nextSerialNumber);

      // 设置定时器，每分钟更新一次
      const interval = setInterval(() => {
        setAddCurrentTime(new Date());
      }, 60000); // 60000ms = 1分钟

      return () => {
        clearInterval(interval);
      };
    }
  }, [showAddModal, nextSerialNumber]);

  // 计算即将添加的序号（优先使用空缺序号）
  useEffect(() => {
    if (showAddModal && bookmarks.length > 0) {
      // 提取所有序号数字
      const serialNumbers = bookmarks
        .map(b => extractSerialNumber(b.serialNumber))
        .filter(n => n > 0)
        .sort((a, b) => a - b);

      if (serialNumbers.length === 0) {
        // 没有序号，从1开始
        setNextSerialNumber("a001");
        return;
      }

      // 查找空缺序号
      let missingNumber = null;
      for (let i = 0; i < serialNumbers.length; i++) {
        const expected = i + 1;
        if (serialNumbers[i] !== expected) {
          missingNumber = expected;
          break;
        }
      }

      // 如果有空缺，使用最小的空缺序号
      // 如果没有空缺，使用最大序号+1
      const nextNumber = missingNumber || serialNumbers[serialNumbers.length - 1] + 1;
      setNextSerialNumber(`a${String(nextNumber).padStart(3, '0')}`);
    } else if (showAddModal) {
      // 打开弹窗但没有书签，从1开始
      setNextSerialNumber("a001");
    }
  }, [showAddModal, bookmarks]);

  const handleAddBookmark = async () => {
    // 防止重复提交
    if (isSaving) return;

    // 表单验证
    if (!formData.url.trim()) {
      alert("请输入网址");
      return;
    }

    if (!formData.note.trim()) {
      alert("请输入备注");
      return;
    }

    if (!formData.groupId && formData.tags.length === 0) {
      alert("分组或标签至少需要填写1个");
      return;
    }

    setIsSaving(true);

    try {
      // 自动添加 https:// 前缀
      let finalUrl = formData.url.trim();
      if (!finalUrl.startsWith('http://') && !finalUrl.startsWith('https://')) {
        finalUrl = 'https://' + finalUrl;
        console.log("自动添加 https:// 前缀:", finalUrl);
      }

      // 优先验证URL格式和可访问性
      console.log("【保存流程】开始验证URL:", finalUrl);
      const validateResponse = await fetch("/api/validate-url", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url: finalUrl }),
      });

      const validateData = await validateResponse.json();
      if (!validateData.valid && !validateData.success) {
        // URL验证失败，直接提示用户，不执行后续爬虫工作
        alert(validateData.error || "网址验证失败");
        setIsSaving(false);
        return;
      }

      console.log("【保存流程】URL验证通过");

      const userData = localStorage.getItem("user");
      if (!userData) return;
      const user = JSON.parse(userData);

      // 记录旧网址的serialNumber（用于保持序号不变）
      let existingSerialNumber = "";
      if (existingBookmarkForUrl && existingBookmarkForUrl.serialNumber) {
        // 使用实时检测到的序号
        existingSerialNumber = existingBookmarkForUrl.serialNumber;
        console.log("【跳转逻辑】使用实时检测的旧序号:", existingSerialNumber);
      } else {
        // 保存时从后端查询（兜底方案）
        try {
          const response = await fetch(`/api/bookmarks/by-url?userId=${user.id}&url=${encodeURIComponent(finalUrl)}`);
          const data = await response.json();
          if (data.success && data.bookmarks.length > 0) {
            existingSerialNumber = data.bookmarks[0].serialNumber || "";
            console.log("【跳转逻辑】保存时从后端查询到重复网址，旧序号:", existingSerialNumber);
          }
        } catch (error) {
          console.error("查询重复网址失败:", error);
        }
      }

      // 删除所有相同网址的历史记录（从后端查询并删除）
      if (existingSerialNumber) {
        try {
          const response = await fetch(`/api/bookmarks/by-url?userId=${user.id}&url=${encodeURIComponent(finalUrl)}`);
          const data = await response.json();
          if (data.success && data.bookmarks.length > 0) {
            await Promise.all(
              data.bookmarks.map((bookmark: Bookmark) =>
                fetch(`/api/bookmarks/${bookmark.id}`, {
                  method: "DELETE",
                })
              )
            );
          }
        } catch (error) {
          console.error("删除重复网址失败:", error);
        }
      }

      // 更新 formData.url 为最终URL（包含 https:// 前缀）
      setFormData({ ...formData, url: finalUrl });

      // 添加新记录（传入旧序号，保持序号不变）
      await executeAddBookmark(user.id, existingSerialNumber);

      // 清除重复提示
      setExistingBookmarkForUrl(null);
    } catch (error) {
      console.error("添加网址失败:", error);
      alert("添加网址失败，请稍后重试");
    } finally {
      setIsSaving(false);
    }
  };

  // 检测文本是否为有效自然语言（前端版本）
  function isValidNaturalLanguage(text: string): boolean {
    if (!text) return false;

    // 检测是否包含URL
    if (text.includes("http://") || text.includes("https://") ||
        text.includes("www.") || text.includes(".com/") ||
        text.includes(".cn/") || text.includes(".org/") ||
        text.includes(".net/") || text.includes(".edu/")) {
      return false;
    }

    // 检测是否是纯数字或特殊符号
    const cleanText = text.replace(/[\s\d\-_\.\/\\]/g, '');
    if (cleanText.length < 2) return false;

    // 检测是否包含过多特殊字符（可能是代码）
    const specialChars = text.match(/[<>{}[\]()|\\]/g);
    if (specialChars && specialChars.length > 5) return false;

    // 检测中文字符比例（至少应该有一些中文或英文）
    const chineseChars = text.match(/[\u4e00-\u9fa5]/g);
    const englishChars = text.match(/[a-zA-Z]/g);
    if ((!chineseChars || chineseChars.length < 2) &&
        (!englishChars || englishChars.length < 2)) {
      return false;
    }

    return true;
  }

  // 智能抓取信息（支持流式响应）
  const extractUrlInfo = async (url: string) => {
    setIsExtracting(true);
    setExtractingStep(1);
    setExtractingMessage("方法1：地址栏标题 - 正在获取地址栏标题...");

    try {
      // 获取当前页面标题（作为保底方案）
      const pageTitle = document.title;

      const response = await fetch("/api/extract-url-info", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url, pageTitle }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error("无法读取响应流");
      }

      let buffer = '';
      let currentEvent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          // 解析事件类型
          if (line.startsWith('event: ')) {
            currentEvent = line.substring(7).trim();
          }
          // 解析数据
          else if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.substring(6));

              if (currentEvent === 'progress') {
                setExtractingStep(data.step);

                // 根据resultType显示不同的图标和样式
                const icon = data.resultType === 'success' ? '✓' :
                             data.resultType === 'fail' ? '✗' : '⏳';

                // 如果有error信息，显示在detail后面
                const errorInfo = data.error ? ` [${data.error}]` : '';

                // 显示详细的进度信息
                setExtractingMessage(`${icon} ${data.method} - ${data.message}（${data.detail}${errorInfo}）`);
              } else if (currentEvent === 'success') {
                setFormData(prev => ({
                  ...prev,
                  title: data.title,
                  subtitle: data.subtitle || "",
                }));
                setExtractingStep(0);
                setExtractingMessage("");
                setIsExtracting(false);
                return;
              } else if (currentEvent === 'error') {
                console.error("抓取失败:", data.message, data.detail);
                alert(data.detail || data.message || "抓取失败，请手动填写标题和副标题");
                setExtractingStep(0);
                setExtractingMessage("");
                setIsExtracting(false);
                return;
              }
            } catch (e) {
              console.error("解析响应失败:", e);
            }
          }
        }
      }
    } catch (error) {
      console.error("抓取信息失败:", error);
      alert("抓取信息失败，请手动填写标题和副标题");
      setExtractingStep(0);
      setExtractingMessage("");
    } finally {
      setIsExtracting(false);
    }
  };

  // 从serialNumber中提取序号数字（格式如 a016 -> 16）
  const extractSerialNumber = (serialNumber?: string | null): number => {
    if (!serialNumber) return 0;
    return parseInt(serialNumber.replace('a', ''), 10) || 0;
  };

  const executeAddBookmark = async (userId: string, existingSerialNumber: string = "") => {
    try {
      let iconUrl = null;
      let favicon = null;

      try {
        const iconResponse = await fetch(`/api/icon?url=${encodeURIComponent(formData.url)}`);
        const iconData = await iconResponse.json();
        if (iconData.success && iconData.faviconUrl) {
          favicon = iconData.faviconUrl;
        }
      } catch (error) {
        console.log("获取图标失败:", error);
      }

      const response = await fetch("/api/bookmarks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: userId,
          url: formData.url,
          title: formData.title,
          subtitle: formData.subtitle,
          note: formData.note,
          groupId: formData.groupId || null,
          tags: formData.tags,
          favicon,
          serialNumber: existingSerialNumber, // 传入旧序号，保持序号不变
        }),
      });

      const data = await response.json();
      if (data.success) {
        // 记录新添加的网址ID，用于添加后高亮显示
        const newBookmarkId = data.bookmark?.id || data.bookmark;

        if (newBookmarkId) {
          localStorage.setItem('newlyAddedBookmarkId', newBookmarkId);
          console.log("记录新添加的网址ID:", newBookmarkId);

          // 【新增】触发后台深度抓取（不等待结果）
          fetch("/api/extract-and-update", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ bookmarkId: newBookmarkId }),
          }).catch(error => {
            console.error("后台深度抓取启动失败:", error);
          });

          console.log("后台深度抓取已启动，将异步更新标题和副标题");

          // 使用保存的序号（页面上显示的即将添加的序号）来计算目标页码
          const sortOrder = extractSerialNumber(savedNextSerialNumber);

          if (sortOrder > 0) {
            // 计算总页数（基于最大序号）
            // 如果使用了空缺序号，最大序号是当前书签的最大序号；如果没有空缺，最大序号就是即将添加的序号
            const serialNumbers = bookmarks
              .map(b => extractSerialNumber(b.serialNumber))
              .filter(n => n > 0)
              .sort((a, b) => b - a);

            const maxSerialNumber = serialNumbers.length > 0 ? Math.max(serialNumbers[0], sortOrder) : sortOrder;
            const totalPages = Math.ceil(maxSerialNumber / pageSize);

            // 根据排序方式计算目标页码
            let targetPage: number;
            if (sortBy === 'serialNumber') {
              // 倒序：序号大的在第一页，小的在后面
              // 例如：a016, a015, a014 在第1页，a013, a012, a011 在第2页
              // 公式：目标页码 = 总页数 - Math.ceil(序号/每页数量) + 1
              targetPage = totalPages - Math.ceil(sortOrder / pageSize) + 1;
            } else {
              // 按时间排序，直接跳转到最后一页
              targetPage = totalPages;
            }

            console.log(`添加成功，序号=${savedNextSerialNumber}，数值=${sortOrder}，总页数=${totalPages}，目标页码=${targetPage}（排序方式=${sortBy}）`);

            // 关闭弹窗
            setShowAddModal(false);

            // 跳转到目标页码
            setCurrentPage(targetPage);

            // 设置需要刷新标记，触发强制刷新
            setNeedRefresh(true);
          } else {
            // 如果没有序号，直接关闭弹窗并刷新
            console.log("添加成功，没有序号，直接关闭弹窗并刷新");
            setShowAddModal(false);
            setNeedRefresh(true);
          }

          // 如果标题为空或未填写，启动后台智能抓取
          if (!formData.title || formData.title.trim() === "") {
            console.log("【后台抓取】启动后台智能抓取任务");
            // 异步调用后台更新API，不阻塞用户界面
            fetch("/api/extract-and-update", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ bookmarkId: newBookmarkId }),
            }).then(response => response.json())
              .then(result => {
                if (result.success) {
                  console.log("【后台抓取】智能抓取完成:", result);
                  // 更新网址列表显示
                  setNeedRefresh(true);
                } else {
                  console.error("【后台抓取】失败:", result.error);
                }
              })
              .catch(error => {
                console.error("【后台抓取】调用失败:", error);
              });
          }

          // 清理表单数据
          setFormData({
            url: "",
            title: "",
            subtitle: "",
            note: "",
            groupId: "",
            tags: [],
          });

          // 清理保存的序号
          setSavedNextSerialNumber(null);

          // 移除 loadBookmarks() 调用，由 needRefresh 和 currentPage 自动刷新
        }
      } else {
        // 显示后端返回的具体错误信息
        alert(data.error || "添加网址失败，请稍后重试");
      }
    } catch (error) {
      console.error("添加网址失败:", error);
      alert("添加网址失败，请稍后重试");
    }
  };

  const handleEditBookmark = async () => {
    if (!editingBookmark) return;

    // 防止重复提交
    if (isEditing) return;

    // 表单验证
    if (!formData.url.trim()) {
      alert("请输入网址");
      return;
    }

    if (!formData.note.trim()) {
      alert("请输入备注");
      return;
    }

    if (!formData.groupId && formData.tags.length === 0) {
      alert("分组或标签至少需要填写1个");
      return;
    }

    setIsEditing(true);

    try {
      // 自动添加 https:// 前缀
      let finalUrl = formData.url.trim();
      if (!finalUrl.startsWith('http://') && !finalUrl.startsWith('https://')) {
        finalUrl = 'https://' + finalUrl;
        console.log("自动添加 https:// 前缀:", finalUrl);
      }

      // 更新 formData.url 为最终URL
      setFormData({ ...formData, url: finalUrl });

      // 保存用户修改的信息（备注、分组、标签、url）
      // 标题和副标题设置为"正在获取..."，立即保存
      const response = await fetch(`/api/bookmarks/${editingBookmark.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          url: finalUrl,
          title: "正在获取...",
          subtitle: "正在获取...",
          note: formData.note,
          groupId: formData.groupId || null,
          tags: formData.tags,
        }),
      });

      const data = await response.json();
      if (data.success) {
        // 记录修改的网址ID，用于修改后高亮显示
        const updatedBookmarkId = data.bookmark?.id || editingBookmark.id;
        if (updatedBookmarkId) {
          localStorage.setItem('newlyAddedBookmarkId', updatedBookmarkId);
          console.log("记录修改的网址ID:", updatedBookmarkId);
        }

        // 先关闭弹窗，避免页面跳转时弹窗还在显示
        setShowEditModal(false);

        // 强制跳转到编辑页码（编辑时记录的页码）
        if (editingBookmarkPage) {
          console.log(`修改成功，强制跳转到编辑页码=${editingBookmarkPage}（当前页=${currentPage}）`);
          setCurrentPage(editingBookmarkPage);
        }

        // 设置需要刷新标记，触发 useEffect 强制刷新
        setNeedRefresh(true);

        // 清理编辑状态
        setEditingBookmark(null);
        setEditingBookmarkPage(null);
        setFormData({
          url: "",
          title: "",
          subtitle: "",
          note: "",
          groupId: "",
          tags: [],
        });

        // 【新增】触发后台深度抓取（不等待结果），使用20种方法
        console.log(`【后台抓取】启动深度抓取任务，网址ID: ${updatedBookmarkId}`);
        fetch("/api/extract-and-update", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ bookmarkId: updatedBookmarkId }),
        }).then(response => response.json())
          .then(result => {
            if (result.success) {
              console.log("【后台抓取】深度抓取完成:", result);
              // 更新网址列表显示
              setNeedRefresh(true);
            } else {
              console.error("【后台抓取】失败:", result.error);
            }
          })
          .catch(error => {
            console.error("【后台抓取】调用失败:", error);
          });

        console.log("后台深度抓取已启动，将异步更新标题和副标题");
      }
    } catch (error) {
      console.error("更新网址失败:", error);
      alert("更新网址失败，请稍后重试");
    } finally {
      setIsEditing(false);
    }
  };

  const handleDeleteBookmark = async (id: string) => {
    if (!confirm("确定要删除这个网址吗？")) return;

    try {
      const response = await fetch(`/api/bookmarks/${id}`, {
        method: "DELETE",
      });

      const data = await response.json();
      if (data.success) {
        await loadBookmarks();
        setMessageData({
          title: '删除成功',
          message: '网址已删除',
          type: 'success',
        });
        setShowMessageModal(true);
      }
    } catch (error) {
      console.error("删除网址失败:", error);
      setMessageData({
        title: '删除失败',
        message: "删除网址失败，请稍后重试",
        type: 'error',
      });
      setShowMessageModal(true);
    }
  };

  const handleOpenEdit = (bookmark: Bookmark) => {
    setEditingBookmark(bookmark);
    setFormData({
      url: bookmark.url,
      title: bookmark.title || "",
      subtitle: bookmark.subtitle || "",
      note: bookmark.note || "",
      groupId: bookmark.groupId || "",
      tags: bookmark.tags.map((t) => t.id),
    });
    // 重置验证状态，避免显示旧的状态
    setUrlValidationResult({
      isValid: false,
      isAccessible: false,
      errorMessage: ""
    });
    setExistingBookmarkForUrl(null);

    // 记录打开编辑弹窗时用户所在的页码
    console.log(`编辑网址：当前页码=${currentPage}，序号=${extractSerialNumber(bookmark.serialNumber)}`);
    setEditingBookmarkPage(currentPage);

    setShowEditModal(true);
  };

  const handleAISearch = async () => {
    if (!aiQuery.trim()) return;

    setAiSearching(true);
    setAiSuggestions([]);

    try {
      const response = await fetch("/api/ai-search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query: aiQuery }),
      });

      const data = await response.json();
      if (data.success) {
        setAiSuggestions(data.suggestions);
      }
    } catch (error) {
      console.error("AI搜索失败:", error);
      alert("AI搜索失败，请稍后重试");
    } finally {
      setAiSearching(false);
    }
  };

  const handleSaveSuggestion = async (suggestion: any) => {
    try {
      const userData = localStorage.getItem("user");
      if (!userData) return;
      const user = JSON.parse(userData);

      // 处理备注（note）：如果用户输入超过10字，需要AI汇总简化
      let note = aiQuery.trim();
      
      // 如果查询词超过10字，调用AI汇总简化
      if (note.length > 10) {
        try {
          const summaryResponse = await fetch("/api/ai-summarize-query", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ query: note }),
          });

          const summaryData = await summaryResponse.json();
          if (summaryData.success && summaryData.summary) {
            note = summaryData.summary;
          }
        } catch (error) {
          console.error("AI汇总查询词失败:", error);
          // 失败时使用截断的查询词
          note = note.substring(0, 10);
        }
      }

      const response = await fetch("/api/bookmarks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: user.id,
          url: suggestion.url,
          title: suggestion.title,        // 主标题：网站标题
          subtitle: suggestion.description, // 副标题：网站描述
          note: note,                      // 备注：用户输入的查询词（简化后）
        }),
      });

      const data = await response.json();
      if (data.success) {
        setShowAISearch(false);
        setAiSuggestions([]);
        setAiQuery("");
        loadBookmarks();
      }
    } catch (error) {
      console.error("保存网址失败:", error);
      alert("保存网址失败，请稍后重试");
    }
  };

  const handleDeleteGroup = async (groupId: string, deleteBookmarks: boolean = false) => {
    if (isDeletingRef.current) return; // 防止重复点击
    isDeletingRef.current = true;
    setIsDeleting(true);

    try {
      // 如果勾选了同时删除网址，执行批量删除
      if (deleteBookmarks) {
        const bookmarksToDelete = bookmarks.filter(b => b.groupId === groupId);

        if (bookmarksToDelete.length > 0) {
          const group = groups.find(g => g.id === groupId);

          // 并行删除所有网址
          const deletePromises = bookmarksToDelete.map(b =>
            fetch(`/api/bookmarks/${b.id}`, { method: "DELETE" })
          );
          await Promise.all(deletePromises);

          console.log(`删除了 ${bookmarksToDelete.length} 个网址`);
        }
      }

      // 删除分组
      const response = await fetch(`/api/groups/${groupId}`, {
        method: "DELETE",
      });

      const data = await response.json();
      if (data.success) {
        // 清除已删除分组的筛选
        if (selectedGroup === groupId) {
          setSelectedGroup(null);
        }
        await loadGroups();
        await loadBookmarks();
        // 刷新删除记录列表
        await loadDeleteRecords();

        // 关闭所有相关弹窗
        setShowBatchDeleteWarning(false);
        setPendingBatchDelete(null);
        setDeleteGroupWithBookmarks(false);

        setMessageData({
          title: '删除成功',
          message: `已删除分组"${groups.find(g => g.id === groupId)?.name || '未命名'}"。删除记录已保存，可在"恢复数据"中恢复`,
          type: 'success',
        });
        setShowMessageModal(true);
      }
    } catch (error) {
      console.error("删除分组失败:", error);
      setMessageData({
        title: '删除失败',
        message: "删除分组失败，请稍后重试",
        type: 'error',
      });
      setShowMessageModal(true);
    } finally {
      isDeletingRef.current = false;
      setIsDeleting(false);
    }
  };

  const handleDeleteTag = async (tagId: string, deleteBookmarks: boolean = false) => {
    if (isDeletingRef.current) return; // 防止重复点击
    isDeletingRef.current = true;
    setIsDeleting(true);

    try {
      // 如果勾选了同时删除网址，执行批量删除
      if (deleteBookmarks) {
        const bookmarksToDelete = bookmarks.filter(b => b.tags.some(t => t.id === tagId));

        if (bookmarksToDelete.length > 0) {
          const tag = tags.find(t => t.id === tagId);

          // 并行删除所有网址
          const deletePromises = bookmarksToDelete.map(b =>
            fetch(`/api/bookmarks/${b.id}`, { method: "DELETE" })
          );
          await Promise.all(deletePromises);

          console.log(`删除了 ${bookmarksToDelete.length} 个网址`);
        }
      }

      // 删除标签
      const response = await fetch(`/api/tags/${tagId}`, {
        method: "DELETE",
      });

      const data = await response.json();
      if (data.success) {
        // 清除已删除标签的筛选
        if (selectedTags.includes(tagId)) {
          setSelectedTags(selectedTags.filter(id => id !== tagId));
        }
        await loadTags();
        await loadBookmarks();
        // 刷新删除记录列表
        await loadDeleteRecords();

        // 关闭所有相关弹窗
        setShowBatchDeleteWarning(false);
        setPendingBatchDelete(null);
        setDeleteTagWithBookmarks(false);

        setMessageData({
          title: '删除成功',
          message: `已删除标签"${tags.find(t => t.id === tagId)?.name || '未命名'}"。删除记录已保存，可在"恢复数据"中恢复`,
          type: 'success',
        });
        setShowMessageModal(true);
      }
    } catch (error) {
      console.error("删除标签失败:", error);
      setMessageData({
        title: '删除失败',
        message: "删除标签失败，请稍后重试",
        type: 'error',
      });
      setShowMessageModal(true);
    } finally {
      isDeletingRef.current = false;
      setIsDeleting(false);
    }
  };

  // 恢复删除记录
  const handleRestoreRecord = async (recordId: string) => {
    if (!user || isRestoring) return;

    setIsRestoring(true);

    try {
      const response = await fetch(`/api/deletion-history/restore?userId=${user.id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          historyId: recordId,
        }),
      });

      const data = await response.json();
      if (data.success) {
        // 刷新列表
        await loadGroups();
        await loadTags();
        await loadBookmarks();
        await loadDeleteRecords();

        // 显示结果
        const record = deleteRecords.find(r => r.id === recordId);
        const isGroup = record?.deletionType === 'group';
        const name = isGroup ? record?.sourceName : record?.sourceName;
        setMessageData({
          title: '恢复成功',
          message: `已恢复${isGroup ? '分组' : '标签'}"${name}"`,
          type: 'success',
        });
        setShowMessageModal(true);

        // 2秒后自动关闭提示窗口
        setTimeout(() => {
          setShowMessageModal(false);
        }, 2000);
      } else {
        setMessageData({
          title: '恢复失败',
          message: data.error || "恢复失败，请稍后重试",
          type: 'error',
        });
        setShowMessageModal(true);
      }
    } catch (error) {
      console.error("恢复记录失败:", error);
      setMessageData({
        title: '恢复失败',
        message: "恢复失败，请稍后重试",
        type: 'error',
      });
      setShowMessageModal(true);
    } finally {
      setIsRestoring(false);
    }
  };

  // 删除删除记录
  const handleDeleteRecord = async (recordId: string) => {
    if (!confirm("确定要删除这条删除记录吗？删除后无法恢复。")) return;
    if (!user) return;

    try {
      const response = await fetch(`/api/deletion-history/${recordId}?userId=${user.id}`, {
        method: "DELETE",
      });

      const data = await response.json();
      if (data.success) {
        await loadDeleteRecords();
        setMessageData({
          title: '删除成功',
          message: '删除记录已成功删除',
          type: 'success',
        });
        setShowMessageModal(true);
      } else {
        setMessageData({
          title: '删除失败',
          message: data.error || "删除失败，请稍后重试",
          type: 'error',
        });
        setShowMessageModal(true);
      }
    } catch (error) {
      console.error("删除删除记录失败:", error);
      setMessageData({
        title: '删除失败',
        message: "删除失败，请稍后重试",
        type: 'error',
      });
      setShowMessageModal(true);
    }
  };

  // 分组名称重复确认状态
  const [showDuplicateGroupConfirm, setShowDuplicateGroupConfirm] = useState(false);
  // 标签名称重复确认状态
  const [showDuplicateTagConfirm, setShowDuplicateTagConfirm] = useState(false);
  
  // 创建分组（从GroupSelector弹窗中调用）
  const handleCreateGroupFromModal = async (name: string) => {
    if (!user) {
      alert("请先登录");
      return Promise.reject(new Error("请先登录"));
    }
    try {
      const response = await fetch("/api/groups", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: user.id,
          name: name,
          color: "#3b82f6",
        }),
      });
      const data = await response.json();
      if (data.success) {
        await loadGroups();
        // 返回新创建的分组ID和名称
        return Promise.resolve({
          id: data.group.id,
          name: data.group.name
        });
      } else {
        throw new Error(data.error || "创建分组失败");
      }
    } catch (error) {
      console.error("创建分组失败:", error);
      throw error;
    }
  };

  // 创建标签（从TagSelector弹窗中调用）
  const handleCreateTagFromModal = async (name: string) => {
    if (!user) {
      alert("请先登录");
      return Promise.reject(new Error("请先登录"));
    }
    try {
      const response = await fetch("/api/tags", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: user.id,
          name: name,
          color: "#FFB617",
        }),
      });
      const data = await response.json();
      if (data.success) {
        await loadTags();
        // 返回新创建的标签ID和名称
        return Promise.resolve({
          id: data.tag.id,
          name: data.tag.name
        });
      } else {
        throw new Error(data.error || "创建标签失败");
      }
    } catch (error) {
      console.error("创建标签失败:", error);
      throw error;
    }
  };

  // 在模态框内创建分组
  const handleCreateGroupInModal = async () => {
    if (!newGroupName.trim()) {
      alert("分组名称不能为空");
      return;
    }

    // 检查当前分组中是否有同名的（不区分大小写）
    const duplicateGroup = groups.find(
      g => g.name.toLowerCase() === newGroupName.trim().toLowerCase()
    );

    if (duplicateGroup) {
      // 显示重复确认
      setShowDuplicateGroupConfirm(true);
      return;
    }

    // 没有重复，直接创建
    await createNewGroup();
  };

  // 实际创建新分组的函数
  const createNewGroup = async () => {
    try {
      const userData = localStorage.getItem("user");
      if (!userData) return;
      const user = JSON.parse(userData);

      const response = await fetch("/api/groups", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: user.id,
          name: newGroupName,
          color: "#3b82f6", // 强制蓝色
        }),
      });

      const data = await response.json();
      if (data.success) {
        await loadGroups();
        setNewGroupName("");
        setShowAddGroupInModal(false);
        setShowDuplicateGroupConfirm(false);
        // 自动选择新创建的分组
        setFormData({ ...formData, groupId: data.group.id });
      }
    } catch (error) {
      console.error("创建分组失败:", error);
      alert("创建分组失败，请稍后重试");
    }
  };

  // 在模态框内创建标签
  const handleCreateTagInModal = async () => {
    if (!newTagName.trim()) {
      alert("标签名称不能为空");
      return;
    }

    // 检查当前标签中是否有同名的（不区分大小写）
    const duplicateTag = tags.find(
      t => t.name.toLowerCase() === newTagName.trim().toLowerCase()
    );

    if (duplicateTag) {
      // 显示重复确认
      setShowDuplicateTagConfirm(true);
      return;
    }

    // 没有重复，直接创建
    await createNewTag();
  };

  // 实际创建新标签的函数
  const createNewTag = async () => {
    try {
      const userData = localStorage.getItem("user");
      if (!userData) return;
      const user = JSON.parse(userData);

      const response = await fetch("/api/tags", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: user.id,
          name: newTagName,
          color: "#22c55e", // 强制绿色
        }),
      });

      const data = await response.json();
      if (data.success) {
        await loadTags();
        setNewTagName("");
        setShowAddTagInModal(false);
        setShowDuplicateTagConfirm(false);
        // 自动选中新创建的标签
        setFormData({ ...formData, tags: [...formData.tags, data.tag.id] });
      }
    } catch (error) {
      console.error("创建标签失败:", error);
      alert("创建标签失败，请稍后重试");
    }
  };

  const handleLogout = () => {
    if (confirm("确定要退出登录吗？")) {
      // 清除用户信息
      localStorage.removeItem("user");
      // 跳转到登录页面，带 mode=logout 参数，不自动登录
      router.push("/login?mode=logout");
    }
  };

  const handleCopyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    alert("网址已复制到剪贴板");
  };

  // 智能推荐处理函数
  const handleStartRecommendation = async (bookmarkId: string) => {
    try {
      const userData = localStorage.getItem('user');
      if (!userData) {
        alert('请先登录');
        return;
      }
      const user = JSON.parse(userData);

      const response = await fetch('/api/smart-recommendations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          bookmarkId,
          userId: user.id
        }),
      });

      const data = await response.json();

      if (data.success) {
        setRecommendationTaskId(data.taskId);
        setRecommendationBookmarkId(bookmarkId);
        setShowRecommendationModal(true);
      } else {
        if (response.status === 429) {
          // 并发限制
          setMessageData({
            title: '提示',
            message: data.error,
            type: 'info',
          });
          setShowMessageModal(true);
        } else {
          alert(data.error || '启动智能推荐失败');
        }
      }
    } catch (error) {
      console.error('启动智能推荐失败:', error);
      alert('启动智能推荐失败，请稍后重试');
    }
  };

  const handleAddRecommendedBookmark = async (url: string, title: string, description: string) => {
    try {
      const userData = localStorage.getItem('user');
      if (!userData) return;
      const user = JSON.parse(userData);

      const response = await fetch('/api/bookmarks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          url,
          title,
          subtitle: description,
          note: '来自智能推荐',
        }),
      });

      const data = await response.json();
      if (data.success) {
        setMessageData({
          title: '添加成功',
          message: '已添加到收藏',
          type: 'success',
        });
        setShowMessageModal(true);
        loadBookmarks();
      } else {
        alert(data.error || '添加失败');
      }
    } catch (error) {
      console.error('添加推荐网址失败:', error);
      alert('添加失败，请稍后重试');
    }
  };

  const handleMinimizeRecommendation = async () => {
    if (!recommendationTaskId) return;
    try {
      await fetch(`/api/smart-recommendations/${recommendationTaskId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ isMinimized: true }),
      });
      setShowRecommendationModal(false);
    } catch (error) {
      console.error('最小化任务失败:', error);
    }
  };

  const handleCloseRecommendation = async () => {
    if (recommendationTaskId) {
      try {
        await fetch(`/api/smart-recommendations/${recommendationTaskId}`, {
          method: 'DELETE',
        });
      } catch (error) {
        console.error('删除任务失败:', error);
      }
    }
    setRecommendationTaskId(null);
    setRecommendationBookmarkId(null);
    setShowRecommendationModal(false);
  };

  // 获取搜索过滤后的标签
  const getFilteredTags = (): Tag[] => {
    if (!tagSearchQuery.trim()) {
      return tags;
    }
    const query = tagSearchQuery.toLowerCase();
    return tags.filter(tag => tag.name.toLowerCase().includes(query));
  };

  // 格式化收藏时间
  const formatCollectionTime = (date: Date | string): string => {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const hour = d.getHours();
    const minute = d.getMinutes();
    return `${year}/${month}/${day} ${hour}:${minute.toString().padStart(2, '0')}`;
  };

  // 切换标签选择状态
  const toggleTag = (tagId: string) => {
    if (formData.tags.includes(tagId)) {
      setFormData({
        ...formData,
        tags: formData.tags.filter(id => id !== tagId),
      });
    } else {
      setFormData({
        ...formData,
        tags: [...formData.tags, tagId],
      });
    }
  };

  // handleUpdateNickname函数已废弃，使用设置页面

  const getIcon = (bookmark: Bookmark) => {
    if (bookmark.iconBase64) return bookmark.iconBase64;
    if (bookmark.favicon) return bookmark.favicon;
    return null;
  };

  // 导出CSV
  const handleExport = async () => {
    if (!user) {
      alert("请先登录");
      return;
    }

    if (!user.id) {
      alert("用户ID不存在，请重新登录");
      console.error("user.id为空，user对象:", user);
      return;
    }

    try {
      console.log("开始导出，用户ID:", user.id, "用户信息:", user);
      const response = await fetch(`/api/export?userId=${user.id}`, {
        method: "GET",
      });

      console.log("导出响应状态:", response.status, response.statusText);
      console.log("导出响应OK:", response.ok);
      console.log("导出响应头:", Object.fromEntries(response.headers.entries()));

      if (response.ok) {
        // 使用arrayBuffer而不是blob
        const buffer = await response.arrayBuffer();
        console.log("导出成功，文件大小:", buffer.byteLength);

        // 从响应头获取文件名
        const contentDisposition = response.headers.get("content-disposition") || "";
        const filenameMatch = contentDisposition.match(/filename="([^"]+)"/);
        const filename = filenameMatch ? filenameMatch[1] : `bookmarks_${new Date().toISOString().slice(0, 10)}.csv`;

        // 创建Blob
        const blob = new Blob([buffer], { type: "text/csv;charset=utf-8" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } else {
        const errorText = await response.text();
        console.error("导出失败，响应内容:", errorText);
        alert(`导出失败: ${errorText}`);
      }
    } catch (error) {
      console.error("导出失败:", error);
      alert(`导出失败: ${error}`);
    }
  };

  // 删除分组（从FilterBar调用）
  const handleDeleteGroupFromFilter = async (groupId: string) => {
    if (!user) {
      alert("请先登录");
      return;
    }

    try {
      const response = await fetch(`/api/groups/${groupId}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (data.success) {
        // 刷新分组列表
        loadGroups();
        // 如果删除的是当前选中的分组，清除选择
        if (selectedGroup === groupId) {
          setSelectedGroup(null);
        }
        // 刷新网址列表
        loadBookmarks();
        // 刷新删除记录列表
        await loadDeleteRecords();
        alert("删除分组成功，删除记录已保存到恢复数据中");
      } else {
        alert(data.error || "删除分组失败");
      }
    } catch (error) {
      console.error("删除分组失败:", error);
      alert("删除分组失败，请稍后重试");
    }
  };

  // 删除标签（从FilterBar调用）
  const handleDeleteTagFromFilter = async (tagId: string) => {
    if (!user) {
      alert("请先登录");
      return;
    }

    try {
      const response = await fetch(`/api/tags/${tagId}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (data.success) {
        // 刷新标签列表
        loadTags();
        // 如果删除的是当前选中的标签，清除选择
        if (selectedTags.includes(tagId)) {
          setSelectedTags(selectedTags.filter(id => id !== tagId));
        }
        // 刷新网址列表
        loadBookmarks();
        // 刷新删除记录列表
        await loadDeleteRecords();
        alert("删除标签成功，删除记录已保存到恢复数据中");
      } else {
        alert(data.error || "删除标签失败");
      }
    } catch (error) {
      console.error("删除标签失败:", error);
      alert("删除标签失败，请稍后重试");
    }
  };

  // 创建分组（从FilterBar调用）
  const handleCreateGroupFromFilter = async (name: string) => {
    if (!user) {
      alert("请先登录");
      return Promise.reject(new Error("请先登录"));
    }

    try {
      const response = await fetch("/api/groups", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: user.id,
          name: name,
          color: "#3b82f6",
        }),
      });

      const data = await response.json();
      if (data.success) {
        await loadGroups();
        // 返回新创建的分组ID和名称
        return Promise.resolve({
          id: data.group.id,
          name: data.group.name
        });
      } else {
        throw new Error(data.error || "创建分组失败");
      }
    } catch (error) {
      console.error("创建分组失败:", error);
      throw error;
    }
  };

  // 创建标签（从FilterBar调用）
  const handleCreateTagFromFilter = async (name: string) => {
    if (!user) {
      alert("请先登录");
      return Promise.reject(new Error("请先登录"));
    }

    try {
      const response = await fetch("/api/tags", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: user.id,
          name: name,
          color: "#FFB617",
        }),
      });

      const data = await response.json();
      if (data.success) {
        await loadTags();
        return Promise.resolve();
      } else {
        throw new Error(data.error || "创建标签失败");
      }
    } catch (error) {
      console.error("创建标签失败:", error);
      throw error;
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pb-20 sm:pb-0">
      {/* Header */}
      <Header
        user={user}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onAISearchClick={() => setShowAISearch(true)}
        onSettingsClick={() => router.push("/settings")}
        onLogout={handleLogout}
        hasActiveTask={!!activeTask}
        onInboxClick={() => router.push("/inbox")}
        onRestoreTask={(taskId) => {
          setRecommendationTaskId(taskId);
          setShowRecommendationModal(true);
        }}
        inboxIconRef={inboxIconRef}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        {/* Filters */}
        <FilterBar
          groups={groups}
          tags={tags}
          selectedGroup={selectedGroup}
          selectedTags={selectedTags}
          sortBy={sortBy}
          onAddClick={() => {
            setShowAddModal(true);
            setExistingBookmarkForUrl(null);
            setUrlValidationResult({
              isValid: false,
              isAccessible: false,
              errorMessage: ""
            });
            setFormData({
              url: "",
              title: "",
              subtitle: "",
              note: "",
              groupId: "",
              tags: [],
            });
          }}
          onExportClick={handleExport}
          onGroupSelect={(groupId) => setSelectedGroup(groupId)}
          onTagsSelect={(tagIds) => setSelectedTags(tagIds)}
          onSortByChange={setSortBy}
          onDeleteGroupClick={() => setShowGroupModal(true)}
          onDeleteTagClick={() => setShowTagModal(true)}
          onDeleteGroup={handleDeleteGroupFromFilter}
          onDeleteTag={handleDeleteTagFromFilter}
          onCreateGroup={handleCreateGroupFromFilter}
          onCreateTag={handleCreateTagFromFilter}
          onRestoreClick={() => setShowRestoreModal(true)}
          deleteRecordsCount={deleteRecords.length}
        />

      {/* Bookmarks Grid */}
        {loading ? (
          <div className="text-center py-12 text-gray-500 dark:text-gray-400">
            <img src="/assets/penguin.gif" alt="加载中" className="w-16 h-16 mx-auto mb-4" />
            <p>加载中...</p>
          </div>
        ) : bookmarks.length === 0 ? (
          <div className="text-center py-12">
            <img src="/assets/penguin.gif" alt="暂无网址" className="w-24 h-24 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">暂无网址</h3>
            <p className="text-gray-600 dark:text-gray-400">
              {searchQuery || selectedGroup || selectedTags.length > 0
                ? "没有找到匹配的网址"
                : '点击"添加网址"按钮开始添加您的第一个网址'}
            </p>
          </div>
        ) : (
          <>
            {/* 分页计算 */}
            {(() => {
              const totalPages = Math.ceil(bookmarks.length / pageSize);
              const startIndex = (currentPage - 1) * pageSize;
              const endIndex = startIndex + pageSize;
              const currentPageBookmarks = bookmarks.slice(startIndex, endIndex);

              return (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                    {currentPageBookmarks.map((bookmark) => {
              const icon = getIcon(bookmark);
              const group = groups.find((g) => g.id === bookmark.groupId);

              return (
                <div
                  key={bookmark.id}
                  style={{
                    borderColor: newlyAddedId === bookmark.id
                      ? 'rgba(96, 165, 250, 0.8)'
                      : undefined,
                    borderWidth: newlyAddedId === bookmark.id ? '4px' : undefined,
                    boxShadow: newlyAddedId === bookmark.id
                      ? '0 0 25px rgba(96, 165, 250, 0.5), 0 0 50px rgba(96, 165, 250, 0.3)'
                      : undefined
                  }}
                  className={`bg-white dark:bg-gray-800 rounded-2xl shadow-sm hover:shadow-lg overflow-hidden group flex flex-col border border-gray-100 dark:border-gray-700 transition-all duration-700 ease-in-out sm:min-h-[280px]`}
                >
                  <div className="p-3 sm:p-4 flex flex-col h-full">
                    {/* 第一行：网址（单独一行，truncate） */}
                    <div className="mb-3">
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate break-all font-medium">
                        {bookmark.url}
                      </p>
                    </div>

                    {/* 第二行：网址图标 + 备注 */}
                    <div className="flex items-center gap-2.5 mb-3">
                      {/* 网址图标 - 使用圆形设计 */}
                      {icon ? (
                        <div className="w-9 h-9 flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-gray-700 dark:to-gray-600 rounded-full flex-shrink-0 overflow-hidden shadow-sm">
                          <img
                            src={icon}
                            alt=""
                            className="w-7 h-7 object-cover"
                          />
                        </div>
                      ) : (
                        <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center flex-shrink-0 shadow-md">
                          <svg className="w-4.5 h-4.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m-9 9a9 9 0 019-9" />
                          </svg>
                        </div>
                      )}

                      {/* 备注 - 优化字体大小 */}
                      {bookmark.note ? (
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-900 dark:text-white font-semibold overflow-hidden line-clamp-2 leading-snug">
                            {`备注： ${bookmark.note.length > 16 ? bookmark.note.substring(0, 16) + '...' : bookmark.note}`}
                          </p>
                        </div>
                      ) : null}
                    </div>

                    {/* 第三行：分组 */}
                    <div className="flex items-center gap-2.5 mb-3">
                      {/* 分组图标 - 使用圆形设计 */}
                      <div className="w-9 h-9 flex items-center justify-center flex-shrink-0 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-600 rounded-full shadow-sm">
                        <img src="/assets/fz.png" alt="" className="w-6 h-6 object-contain" />
                      </div>

                      {/* 分组内容 - 优化字体大小 */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-sm text-gray-700 dark:text-gray-300 font-semibold">分组： </span>
                          {group ? (
                            <span className="text-sm truncate flex-1 text-gray-900 dark:text-white font-medium">
                              {group.name}
                            </span>
                          ) : (
                            <span className="text-sm text-gray-500 dark:text-gray-400 flex-1">
                              暂无分组
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 第四行：标签 */}
                    <div className="flex items-center gap-2.5 mb-3">
                      {/* 标签图标 - 使用圆形设计 */}
                      <div className="w-9 h-9 flex items-center justify-center flex-shrink-0 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-gray-700 dark:to-gray-600 rounded-full shadow-sm">
                        <img src="/assets/bq9a0.jpg" alt="" className="w-6 h-6 object-contain" />
                      </div>

                      {/* 标签内容 - 统一使用TagSelector的显示算法和风格 */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1 w-full">
                          <span className="text-sm text-[#FFB617] font-semibold flex-shrink-0">标签： </span>
                              {(() => {
                                // 黄色框的可用宽度（根据屏幕宽度自适应）
                                // 手机竖屏（< 640px）：可用宽度更大，约300-400px
                                // 电脑横屏（>= 640px）：可用宽度较小，约220-240px
                                const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
                                const AVAILABLE_WIDTH = isMobile ? 350 : 240; // 自适应调整
                                const PLUS_TEXT_WIDTH = 24; // +N的宽度（约24px）
                                const SEPARATOR_WIDTH = 8; // "、"的宽度（约8px）
                                const YELLOW_PADDING = 24; // 黄色框的左右padding（px-3=12px×2=24px）

                                const tagNames: string[] = bookmark.tags
                                  .map(tag => tag.name)
                                  .filter((name): name is string => Boolean(name));

                                if (tagNames.length === 0) {
                                  return (
                                    <div
                                      className="flex-1 px-3 py-1.5 rounded-lg"
                                      style={{
                                        backgroundColor: "#FFB617",
                                      }}
                                    >
                                      <span className="text-sm text-white truncate">
                                        暂无标签
                                      </span>
                                    </div>
                                  );
                                }

                                // 计算单个标签的宽度（估算）
                                const calculateTagWidth = (text: string) => {
                                  let width = 0;
                                  for (let i = 0; i < text.length; i++) {
                                    const char = text[i];
                                    if (/[\u4e00-\u9fa5]/.test(char)) {
                                      width += 14; // 中文字符约14px
                                    } else {
                                      width += 8; // 英文字符约8px
                                    }
                                  }
                                  return width;
                                };

                                // 如果所有标签都能放下，直接显示
                                let totalWidth = 0;
                                for (let i = 0; i < tagNames.length; i++) {
                                  const tagWidth = calculateTagWidth(tagNames[i]);
                                  const separatorWidth = i > 0 ? SEPARATOR_WIDTH : 0;
                                  totalWidth += tagWidth + separatorWidth;
                                }

                                if (totalWidth <= AVAILABLE_WIDTH - YELLOW_PADDING) {
                                  return (
                                    <div
                                      className="flex-1 px-3 py-1.5 rounded-lg"
                                      style={{
                                        backgroundColor: "#FFB617",
                                      }}
                                    >
                                      <span className="text-sm text-white truncate">
                                        {tagNames.join('、')}
                                      </span>
                                    </div>
                                  );
                                }

                                // 简化算法：按原始顺序添加标签，尽可能多地显示
                                const selectedIndices: number[] = [];
                                let currentWidth = 0;

                                for (let i = 0; i < tagNames.length; i++) {
                                  const tagWidth = calculateTagWidth(tagNames[i]);
                                  const separatorWidth = selectedIndices.length > 0 ? SEPARATOR_WIDTH : 0;

                                  // 计算添加当前标签后的总宽度（预留+N空间）
                                  const remainingAfter = tagNames.length - i - 1;
                                  const needPlus = remainingAfter > 0;
                                  const plusWidth = needPlus ? PLUS_TEXT_WIDTH + SEPARATOR_WIDTH : 0;
                                  const newWidth = currentWidth + tagWidth + separatorWidth + plusWidth;

                                  // 判断是否能完整放下
                                  if (newWidth <= AVAILABLE_WIDTH - YELLOW_PADDING) {
                                    selectedIndices.push(i);
                                    currentWidth += tagWidth + separatorWidth;
                                  } else {
                                    // 放不下就停止
                                    break;
                                  }
                                }

                                // 计算剩余标签
                                const finalRemainingCount = tagNames.length - selectedIndices.length;
                                const hiddenTags = bookmark.tags.filter((tag, index) => !selectedIndices.includes(index));

                                if (finalRemainingCount === 0) {
                                  // 所有标签都能显示
                                  return (
                                    <div
                                      className="flex-1 px-3 py-1.5 rounded-lg"
                                      style={{
                                        backgroundColor: "#FFB617",
                                      }}
                                    >
                                      <span className="text-sm text-white truncate">
                                        {selectedIndices.map(i => tagNames[i]).join('、')}
                                      </span>
                                    </div>
                                  );
                                } else {
                                  // 显示选中的标签+、+N
                                  const visibleTags = selectedIndices.map(i => tagNames[i]);
                                  return (
                                    <div
                                      className="flex-1 inline-flex items-center px-3 py-1.5 rounded-lg"
                                      style={{
                                        backgroundColor: "#FFB617",
                                      }}
                                    >
                                      <span className="text-sm text-white truncate">
                                        {visibleTags.join('、')}、
                                      </span>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setCurrentHiddenTags(hiddenTags);
                                          setShowHiddenTagsModal(true);
                                        }}
                                        className="text-sm text-red-600 font-bold hover:opacity-80 cursor-pointer ml-0.5 flex-shrink-0"
                                      >
                                        +{finalRemainingCount}
                                      </button>
                                    </div>
                                  );
                                }
                              })()}
                        </div>
                      </div>
                    </div>

                    {/* 中间区域：标题、副标题 - 两行独立显示 */}
                    <div className="flex-1 min-w-0 mb-3">
                      {/* 第一行：标题 - 最多16字，1行 */}
                      {bookmark.title && (
                        <p className="text-xs text-gray-600 dark:text-gray-400 truncate leading-relaxed mb-1">
                          {`标题： ${bookmark.title.length > 16 ? bookmark.title.substring(0, 16) + '...' : bookmark.title}`}
                        </p>
                      )}
                      {/* 第二行：副标题 - 最多32字，1行 */}
                      {bookmark.subtitle && (
                        <p className="text-xs text-gray-600 dark:text-gray-400 truncate leading-relaxed">
                          {`副标题： ${bookmark.subtitle.length > 32 ? bookmark.subtitle.substring(0, 32) + '...' : bookmark.subtitle}`}
                        </p>
                      )}
                    </div>

                    {/* 底部区域：操作按钮 + 添加时间 + 序号 */}
                    <div className="mt-auto pt-3 border-t border-gray-100 dark:border-gray-700/50">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-1.5 flex-1">
                          <button
                            onClick={() => window.open(bookmark.url, "_blank")}
                            className="flex-1 px-2.5 py-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-all"
                          >
                            打开
                          </button>
                          <button
                            onClick={() => handleStartRecommendation(bookmark.id)}
                            className="flex-1 px-2.5 py-2 text-xs font-semibold text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded-lg transition-all"
                          >
                            智能推荐
                          </button>
                          <button
                            onClick={() => handleCopyUrl(bookmark.url)}
                            className="flex-1 px-2.5 py-2 text-xs font-semibold text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-all"
                          >
                            复制
                          </button>
                          <button
                            onClick={() => handleOpenEdit(bookmark)}
                            className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-all"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                          <button
                            onClick={() => handleDeleteBookmark(bookmark.id)}
                            className="p-2 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-all"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                        {/* 添加时间：格式 2023-10-05 14:30 */}
                        <div className="flex flex-col items-end gap-1 flex-shrink-0">
                          <span className="text-[10px] text-gray-400 dark:text-gray-500 whitespace-nowrap font-medium">
                            {(() => {
                              const date = new Date(bookmark.createdAt);
                              const year = date.getFullYear();
                              const month = String(date.getMonth() + 1).padStart(2, '0');
                              const day = String(date.getDate()).padStart(2, '0');
                              const hour = String(date.getHours()).padStart(2, '0');
                              const minute = String(date.getMinutes()).padStart(2, '0');
                              return `${year}-${month}-${day} ${hour}:${minute}`;
                            })()}
                          </span>
                          {/* 序号：放在日期下方，使用与日期相同的字体样式 */}
                          {bookmark.serialNumber && (
                            <span className="text-[10px] text-gray-400 dark:text-gray-500 whitespace-nowrap font-medium">
                              {`序号${bookmark.serialNumber.replace(/^a/i, '')}`}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 分页控件 - 始终显示 */}
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            jumpToPage={jumpToPage}
            onPageChange={setCurrentPage}
            onJumpToPageChange={setJumpToPage}
            onJump={() => {
              const page = parseInt(jumpToPage);
              if (page >= 1 && page <= totalPages) {
                setCurrentPage(page);
                setJumpToPage('');
              }
            }}
          />
        </>
              );
            })()}
          </>
        )}
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-md w-full max-h-[90vh] flex flex-col">
            {/* 固定顶部：标题 + 关闭按钮 */}
            <div className="flex-shrink-0 p-6 pb-2">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">添加网址</h2>
                <button
                  onClick={() => {
                    setIsSaving(false);
                    setShowAddModal(false);
                    setExistingBookmarkForUrl(null);
                    setUrlValidationResult({
                      isValid: false,
                      isAccessible: false,
                      errorMessage: ""
                    });
                    setShowAddGroupInModal(false);
                    setShowAddTagInModal(false);
                    setShowDuplicateGroupConfirm(false);
                    setShowDuplicateTagConfirm(false);
                    setNewGroupName("");
                    setNewGroupColor("#3b82f6");
                    setNewTagName("");
                    setNewTagColor("#3b82f6");
                    setFormData({
                      url: "",
                      title: "",
                      subtitle: "",
                      note: "",
                      groupId: "",
                      tags: [],
                    });
                  }}
                  className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                >
                  <svg className="w-6 h-6 text-gray-500 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* 可滚动中间区域 */}
            <div className="flex-1 overflow-y-auto px-6 pb-6">

            {/* 添加时间和即将添加序号显示 */}
            <div className="mb-4 px-4 py-2 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg">
              <p className="text-sm text-purple-700 dark:text-purple-400">
                添加时间：{formatCollectionTime(addCurrentTime)}
              </p>
              {nextSerialNumber && (
                <p className="text-sm text-purple-700 dark:text-purple-400 mt-1">
                  即将添加：序号{nextSerialNumber.replace(/^a/i, '')}
                </p>
              )}
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  网址 *
                </label>
                <input
                  type="url"
                  value={formData.url}
                  onChange={async (e) => {
                    const newUrl = e.target.value;
                    setFormData({ ...formData, url: newUrl });

                    // 清空之前的验证结果
                    setUrlValidationResult({
                      isValid: false,
                      isAccessible: false,
                      errorMessage: ""
                    });
                    setExistingBookmarkForUrl(null);

                    if (newUrl.trim()) {
                      try {
                        const userData = localStorage.getItem("user");
                        if (userData) {
                          const user = JSON.parse(userData);

                          // 并行执行两个验证：网址格式验证 + 重复网址查询
                          const [validateResponse, duplicateResponse] = await Promise.all([
                            fetch("/api/validate-url", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ url: newUrl.trim() }),
                            }),
                            fetch(`/api/bookmarks/by-url?userId=${user.id}&url=${encodeURIComponent(newUrl.trim())}`),
                          ]);

                          const validateData = await validateResponse.json();

                          // 设置网址验证结果
                          if (validateData.valid && validateData.success) {
                            setUrlValidationResult({
                              isValid: true,
                              isAccessible: validateData.accessible || false,
                              errorMessage: ""
                            });
                          } else {
                            setUrlValidationResult({
                              isValid: false,
                              isAccessible: false,
                              errorMessage: validateData.error || "网址格式无效"
                            });
                          }

                          // 设置重复网址检测
                          const duplicateData = await duplicateResponse.json();
                          if (duplicateData.success && duplicateData.bookmarks.length > 0) {
                            setExistingBookmarkForUrl(duplicateData.bookmarks[0]);
                          }
                        }
                      } catch (error) {
                        console.error("检测网址失败:", error);
                        setUrlValidationResult({
                          isValid: false,
                          isAccessible: false,
                          errorMessage: "检测失败，请检查网络"
                        });
                      }
                    }
                  }}
                  placeholder="https://example.com"
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
                {/* 网址验证提示 - 优先级：红色 > 黄色 > 绿色 */}
                {formData.url.trim() && (
                  <div className="mt-2 space-y-2">
                    {/* 优先级1：无效网址提示（红色） */}
                    {!urlValidationResult.isValid && urlValidationResult.errorMessage && (
                      <span className="text-xs text-red-600 dark:text-red-400">
                        {urlValidationResult.errorMessage}
                      </span>
                    )}
                    {/* 优先级2：重复网址提示（金黄色）- 只有在网址有效时才显示 */}
                    {urlValidationResult.isValid && existingBookmarkForUrl && (() => {
                      // 从serialNumber中提取序号（格式如 a016 -> 16）
                      const serialNumber = existingBookmarkForUrl.serialNumber;
                      const sortOrderNumber = serialNumber ? parseInt(serialNumber.replace('a', ''), 10) : 0;
                      return (
                        <div className="flex items-center justify-between gap-2 p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                          <div className="flex-1">
                            <span className="text-sm font-semibold text-yellow-600 dark:text-yellow-400">
                              该网址已存在（序号00{sortOrderNumber}）
                            </span>
                            <p className="text-xs text-yellow-600/80 dark:text-yellow-400/80 mt-1">
                              点击按钮跳转到编辑页面，修改标题、备注等信息
                            </p>
                          </div>
                          <button
                            onClick={() => {
                              setShowAddModal(false);
                              setExistingBookmarkForUrl(null);
                              handleOpenEdit(existingBookmarkForUrl);
                            }}
                            className="px-4 py-2 text-sm font-medium text-white bg-yellow-500 hover:bg-yellow-600 dark:bg-yellow-600 dark:hover:bg-yellow-700 rounded-lg transition-colors"
                          >
                            跳转编辑
                          </button>
                        </div>
                      );
                    })()}
                    {/* 优先级3：有效网址提示（绿色）- 只有在网址有效且不重复时才显示 */}
                    {urlValidationResult.isValid && !existingBookmarkForUrl && (
                      <span className="text-xs text-green-600 dark:text-green-400">
                        ✓ 网址格式正确{urlValidationResult.isAccessible ? '且可访问' : '（无法访问，但允许添加）'}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  备注 *
                </label>
                <textarea
                  value={formData.note}
                  onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                  placeholder="添加备注..."
                  rows={3}
                  maxLength={20}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white resize-none"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">最多20个字</p>
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 flex items-center justify-center flex-shrink-0 border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800">
                    <img src="/assets/fz.png" alt="" className="w-7 h-7 object-contain" />
                  </div>
                  <GroupSelector
                    groups={groups}
                    selectedGroup={formData.groupId}
                    onGroupSelect={(groupId) => setFormData({ ...formData, groupId: groupId || '' })}
                    onCreateGroup={handleCreateGroupFromModal}
                    mode="select"
                  />
                </div>
              </div>

              <div>

                {/* 标签选择器 */}
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 flex items-center justify-center flex-shrink-0 border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800">
                    <img src="/assets/bq9a0.jpg" alt="" className="w-7 h-7 object-contain" />
                  </div>
                  <TagSelector
                    tags={tags}
                    selectedTags={formData.tags}
                    onTagsSelect={(tagIds) => setFormData({ ...formData, tags: tagIds })}
                    onCreateTag={handleCreateTagFromModal}
                    mode="select"
                  />
                </div>


              </div>
            </div>

            {/* 固定底部：按钮区域 */}
            <div className="flex-shrink-0 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
              <div className="flex flex-col gap-3">
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setIsSaving(false);
                    setShowAddModal(false);
                    // 重置所有验证状态
                    setExistingBookmarkForUrl(null);
                    setUrlValidationResult({
                      isValid: false,
                      isAccessible: false,
                      errorMessage: ""
                    });
                    setShowAddGroupInModal(false);
                    setShowAddTagInModal(false);
                    setShowDuplicateGroupConfirm(false);
                    setShowDuplicateTagConfirm(false);
                    setNewGroupName("");
                    setNewGroupColor("#3b82f6");
                    setNewTagName("");
                    setNewTagColor("#3b82f6");
                    setFormData({
                      url: "",
                      title: "",
                      subtitle: "",
                      note: "",
                      groupId: "",
                      tags: [],
                    });
                  }}
                  className="flex-1 h-8 px-4 bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleAddBookmark}
                  disabled={isSaving || !formData.url.trim() || !!existingBookmarkForUrl}
                  className="flex-1 h-8 px-4 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg hover:from-blue-600 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {isSaving ? "保存中..." : "添加"}
                </button>
              </div>
              {/* 抓取状态提示 */}
              {isExtracting && (
                <div className="space-y-2 py-2">
                  {/* 抓取状态行 */}
                  <div className={`flex items-center gap-2 text-sm py-2 px-3 rounded-lg ${
                    extractingMessage.includes('✓') ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300' :
                    extractingMessage.includes('✗') ? 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300' :
                    'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                  }`}>
                    {extractingMessage.includes('✓') ? (
                      <div className="w-4 h-4 rounded-full bg-green-500 flex items-center justify-center">
                        <span className="text-white text-xs">✓</span>
                      </div>
                    ) : extractingMessage.includes('✗') ? (
                      <div className="w-4 h-4 rounded-full bg-red-500 flex items-center justify-center">
                        <span className="text-white text-xs">✗</span>
                      </div>
                    ) : (
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-500 border-t-transparent"></div>
                    )}
                    <span className="flex-1 break-words">{extractingMessage}</span>
                  </div>

                  {/* 步骤进度条 */}
                  <div className="flex gap-1 mt-2">
                    <div className={`flex-1 h-1.5 rounded-full transition-colors duration-300 ${extractingStep >= 1 ? 'bg-blue-500' : 'bg-gray-200 dark:bg-gray-700'}`}></div>
                    <div className={`flex-1 h-1.5 rounded-full transition-colors duration-300 ${extractingStep >= 2 ? 'bg-blue-500' : 'bg-gray-200 dark:bg-gray-700'}`}></div>
                    <div className={`flex-1 h-1.5 rounded-full transition-colors duration-300 ${extractingStep >= 2.5 ? 'bg-blue-500' : 'bg-gray-200 dark:bg-gray-700'}`}></div>
                    <div className={`flex-1 h-1.5 rounded-full transition-colors duration-300 ${extractingStep >= 3 ? 'bg-blue-500' : 'bg-gray-200 dark:bg-gray-700'}`}></div>
                    <div className={`flex-1 h-1.5 rounded-full transition-colors duration-300 ${extractingStep >= 4 ? 'bg-blue-500' : 'bg-gray-200 dark:bg-gray-700'}`}></div>
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 text-center">
                    步骤: 1-地址栏标题 2-HTML爬取 2.5-Playwright 3-搜索引擎 4-AI判断
                  </div>
                </div>
              )}
              </div>
            </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && editingBookmark && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-md w-full max-h-[90vh] flex flex-col">
            {/* 固定顶部：标题 + 关闭按钮 */}
            <div className="flex-shrink-0 p-6 pb-2">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">编辑网址</h2>
                <button
                  onClick={() => {
                    setShowEditModal(false);
                    setEditingBookmark(null);
                    setShowAddGroupInModal(false);
                    setShowAddTagInModal(false);
                    setShowDuplicateGroupConfirm(false);
                    setShowDuplicateTagConfirm(false);
                    setNewGroupName("");
                    setNewGroupColor("#3b82f6");
                    setNewTagName("");
                    setNewTagColor("#3b82f6");
                  }}
                  className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                >
                  <svg className="w-6 h-6 text-gray-500 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* 可滚动中间区域 */}
            <div className="flex-1 overflow-y-auto px-6 pb-6">

            {/* 收藏时间和序号显示 */}
            <div className="mb-4 px-4 py-2 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg">
              {editingBookmark.createdAt && (
                <p className="text-sm text-purple-700 dark:text-purple-400">
                  收藏时间：{formatCollectionTime(editingBookmark.createdAt)}
                </p>
              )}
              <div className="flex items-center gap-4 mt-1">
                {editingBookmark.serialNumber && (
                  <p className="text-sm text-purple-700 dark:text-purple-400">
                    序号：序号{editingBookmark.serialNumber.replace(/^a/i, '')}
                  </p>
                )}
                {editingBookmarkPage && (
                  <p className="text-sm text-purple-700 dark:text-purple-400">
                    编辑页码：第{editingBookmarkPage}页
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  网址（只读）
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={formData.url}
                    readOnly
                    placeholder="https://example.com"
                    className="flex-1 h-8 px-4 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-600 text-gray-700 dark:text-gray-300 cursor-not-allowed"
                  />
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(formData.url);
                      alert("网址已复制到剪贴板");
                    }}
                    className="h-8 px-4 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors text-sm font-medium whitespace-nowrap"
                  >
                    复制
                  </button>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  网址不可修改，如需修改请删除后重新添加
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  主标题（网站名称）
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="如：哔哩哔哩、知乎、GitHub"
                  maxLength={10}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">留空则使用AI自动提取 · 最多10个字</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  副标题（具体内容）
                </label>
                <input
                  type="text"
                  value={formData.subtitle}
                  onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                  placeholder="如：视频标题、文章标题、产品名称"
                  maxLength={20}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">留空则使用AI自动提取 · 最多20个字</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  备注 *
                </label>
                <textarea
                  value={formData.note}
                  onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                  rows={3}
                  maxLength={20}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white resize-none"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">最多20个字</p>
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 flex items-center justify-center flex-shrink-0 border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800">
                    <img src="/assets/fz.png" alt="" className="w-7 h-7 object-contain" />
                  </div>
                  <GroupSelector
                    groups={groups}
                    selectedGroup={formData.groupId}
                    onGroupSelect={(groupId) => setFormData({ ...formData, groupId: groupId || '' })}
                    onCreateGroup={handleCreateGroupFromModal}
                    mode="select"
                  />
                </div>

              </div>

              <div>

                {/* 标签选择器 */}
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 flex items-center justify-center flex-shrink-0 border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800">
                    <img src="/assets/bq9a0.jpg" alt="" className="w-7 h-7 object-contain" />
                  </div>
                  <TagSelector
                    tags={tags}
                    selectedTags={formData.tags}
                    onTagsSelect={(tagIds) => setFormData({ ...formData, tags: tagIds })}
                    onCreateTag={handleCreateTagFromModal}
                    mode="select"
                  />
                </div>


              </div>
            </div>

            {/* 固定底部：按钮区域 */}
            <div className="flex-shrink-0 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
              <div className="flex gap-3">
              <button
                onClick={() => {
                  setIsEditing(false);
                  setShowEditModal(false);
                  // 重置所有验证状态
                  setExistingBookmarkForUrl(null);
                  setUrlValidationResult({
                    isValid: false,
                    isAccessible: false,
                    errorMessage: ""
                  });
                  setShowAddGroupInModal(false);
                  setShowAddTagInModal(false);
                  setShowDuplicateGroupConfirm(false);
                  setShowDuplicateTagConfirm(false);
                  setNewGroupName("");
                  setNewGroupColor("#3b82f6");
                  setNewTagName("");
                  setNewTagColor("#3b82f6");
                  setEditingBookmark(null);
                  setEditingBookmarkPage(null);
                  setFormData({
                    url: "",
                    title: "",
                    subtitle: "",
                    note: "",
                    groupId: "",
                    tags: [],
                  });
                }}
                className="flex-1 h-8 px-4 bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleEditBookmark}
                disabled={isEditing}
                className="flex-1 h-10 px-4 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg hover:from-blue-600 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {isEditing ? "保存中..." : "保存"}
              </button>
            </div>
            </div>
            </div>
          </div>
        </div>
      )}

      {/* 昵称设置 Modal - 已废弃，使用设置页面 */}

      {/* AI Search Modal */}
      {showAISearch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">AI 智能搜索</h2>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                描述你想要的网站
              </label>
              <textarea
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                placeholder="例如：我想要一个可以在线翻译网站的网站..."
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white resize-none"
              />
            </div>

            <button
              onClick={handleAISearch}
              disabled={aiSearching || !aiQuery.trim()}
              className="w-full h-8 px-4 bg-gradient-to-r from-purple-500 to-pink-600 text-white rounded-lg font-medium hover:from-purple-600 hover:to-pink-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all mb-4"
            >
              {aiSearching ? "搜索中..." : "搜索"}
            </button>

            {aiSuggestions.length > 0 && (
              <div className="space-y-3">
                <h3 className="font-medium text-gray-900 dark:text-white mb-2">推荐网站</h3>
                {aiSuggestions.map((suggestion, index) => (
                  <div
                    key={index}
                    className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg"
                  >
                    <h4 className="font-medium text-gray-900 dark:text-white mb-1">
                      {suggestion.title}
                    </h4>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                      {suggestion.description}
                    </p>
                    <div className="flex gap-2">
                      <a
                        href={suggestion.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 px-3 text-sm text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded transition-colors"
                      >
                        预览
                      </a>
                      <button
                        onClick={() => handleSaveSuggestion(suggestion)}
                        className="h-8 px-3 text-sm bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded hover:from-blue-600 hover:to-indigo-700 transition-all"
                      >
                        收藏
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={() => {
                setShowAISearch(false);
                setAiSuggestions([]);
                setAiQuery("");
              }}
              className="mt-4 w-full h-8 px-4 bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
            >
              关闭
            </button>
          </div>
        </div>
      )}

      {/* Delete Group Modal */}
      {showGroupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-md w-full p-6">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">删除分组</h2>

            <div className="space-y-2 max-h-[60vh] overflow-y-auto">
              {groups.length === 0 ? (
                <p className="text-gray-500 dark:text-gray-400 text-center py-4">
                  暂无分组
                </p>
              ) : (
                groups.map((group) => {
                  const bookmarkCount = bookmarks.filter(b => b.groupId === group.id).length;
                  return (
                    <div
                      key={group.id}
                      className="flex items-center justify-between p-3 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: group.color || "#3b82f6" }}
                        />
                        <span className="text-gray-900 dark:text-white">
                          {group.name}
                        </span>
                        {bookmarkCount > 0 && (
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            ({bookmarkCount}个网址)
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => {
                          if (showBatchDeleteWarning) return; // 防止重复点击
                          setDeleteGroupWithBookmarks(bookmarkCount > 0);
                          setPendingBatchDelete({
                            type: 'group',
                            id: group.id,
                            name: group.name
                          });
                          setShowBatchDeleteWarning(true);
                        }}
                        className="px-3 py-1.5 text-sm bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded hover:bg-red-200 dark:hover:bg-red-900/40 transition-colors"
                      >
                        删除
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowGroupModal(false)}
                className="flex-1 h-8 px-4 bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Tag Modal */}
      {showTagModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-md w-full p-6">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">删除标签</h2>

            <div className="space-y-2 max-h-[60vh] overflow-y-auto">
              {tags.length === 0 ? (
                <p className="text-gray-500 dark:text-gray-400 text-center py-4">
                  暂无标签
                </p>
              ) : (
                tags.map((tag) => {
                  const bookmarkCount = bookmarks.filter(b => b.tags.some(t => t.id === tag.id)).length;
                  return (
                    <div
                      key={tag.id}
                      className="flex items-center justify-between p-3 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: tag.color || "#22c55e" }}
                        />
                        <span className="text-gray-900 dark:text-white">
                          {tag.name}
                        </span>
                        {bookmarkCount > 0 && (
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            ({bookmarkCount}个网址)
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => {
                          if (showBatchDeleteWarning) return; // 防止重复点击
                          setDeleteTagWithBookmarks(bookmarkCount > 0);
                          setPendingBatchDelete({
                            type: 'tag',
                            id: tag.id,
                            name: tag.name
                          });
                          setShowBatchDeleteWarning(true);
                        }}
                        className="px-3 py-1.5 text-sm bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded hover:bg-red-200 dark:hover:bg-red-900/40 transition-colors"
                      >
                        删除
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowTagModal(false)}
                className="flex-1 h-8 px-4 bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      {/* All Tags Modal */}
      {showAllTagsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden flex flex-col">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">全部标签</h2>
                <button
                  onClick={() => setShowAllTagsModal(false)}
                  className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* 搜索框 */}
              <div className="relative">
                <input
                  type="text"
                  value={tagSearchQuery}
                  onChange={(e) => setTagSearchQuery(e.target.value)}
                  placeholder="搜索标签名称..."
                  className="w-full px-4 py-2 pl-10 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
                <svg
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>

            {/* 标签列表 */}
            <div className="flex-1 overflow-y-auto p-6">
              {getFilteredTags().length === 0 ? (
                <p className="text-gray-500 dark:text-gray-400 text-center py-8">
                  {tagSearchQuery ? "未找到匹配的标签" : "暂无标签"}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {getFilteredTags().map(tag => {
                    const isSelected = formData.tags.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        onClick={() => toggleTag(tag.id)}
                        className={`flex items-center gap-2 px-1.5 py-0.5 rounded text-base transition-colors ${
                          isSelected
                            ? 'text-white hover:opacity-80'
                            : 'bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                        style={isSelected ? {
                          backgroundColor: "#FFB617",
                          boxShadow: "1px 1px 2px rgba(0, 0, 0, 0.2)",
                        } : undefined}
                      >
                        {tag.name}
                        {isSelected && (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 底部按钮 */}
            <div className="p-6 border-t border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between text-sm text-gray-500 dark:text-gray-400 mb-4">
                <span>已选 {formData.tags.length} 个标签</span>
                <span>共 {getFilteredTags().length} 个标签</span>
              </div>
              <button
                onClick={() => setShowAllTagsModal(false)}
                className="w-full h-8 px-4 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg font-medium hover:from-blue-600 hover:to-indigo-700 transition-all"
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Delete Warning Modal */}
      {showBatchDeleteWarning && pendingBatchDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center">
                <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                {pendingBatchDelete.type === 'group' ? '删除分组确认' : '删除标签确认'}
              </h2>
            </div>

            <div className="mb-4">
              {pendingBatchDelete.type === 'group' ? (
                <div className="flex items-center gap-2 px-4 py-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                  <img src="/assets/fz.png" alt="" className="w-6 h-6 object-contain" />
                  <span className="font-medium text-blue-700 dark:text-blue-400">
                    {pendingBatchDelete.name}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 px-4 py-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                  <img src="/assets/bq9a0.jpg" alt="" className="w-6 h-6 object-contain" />
                  <span className="font-medium text-green-700 dark:text-green-400">
                    {pendingBatchDelete.name}
                  </span>
                </div>
              )}
            </div>

            <div className="mb-4">
              {pendingBatchDelete.type === 'group' ? (
                <>
                  <label className="flex items-start gap-3 p-3 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={deleteGroupWithBookmarks}
                      onChange={(e) => setDeleteGroupWithBookmarks(e.target.checked)}
                      className="mt-0.5 w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <div className="flex-1">
                      <div className="font-medium text-gray-900 dark:text-white">
                        同时删除该分组下的所有网址
                      </div>
                      <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        共 {bookmarks.filter(b => b.groupId === pendingBatchDelete.id).length} 个网址
                      </div>
                    </div>
                  </label>
                  {deleteGroupWithBookmarks && (
                    <div className="mt-3 p-3 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg">
                      <p className="text-sm text-orange-700 dark:text-orange-400 font-medium flex items-center gap-2">
                        <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        请谨慎使用此操作！
                      </p>
                      <p className="text-sm text-orange-600 dark:text-orange-400 mt-1">
                        删除分组会保存到"恢复数据"中，最多保留10条记录
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <label className="flex items-start gap-3 p-3 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={deleteTagWithBookmarks}
                      onChange={(e) => setDeleteTagWithBookmarks(e.target.checked)}
                      className="mt-0.5 w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <div className="flex-1">
                      <div className="font-medium text-gray-900 dark:text-white">
                        同时删除该标签下的所有网址
                      </div>
                      <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        共 {bookmarks.filter(b => b.tags.some(t => t.id === pendingBatchDelete.id)).length} 个网址
                      </div>
                    </div>
                  </label>
                  {deleteTagWithBookmarks && (
                    <div className="mt-3 p-3 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg">
                      <p className="text-sm text-orange-700 dark:text-orange-400 font-medium flex items-center gap-2">
                        <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        请谨慎使用此操作！
                      </p>
                      <p className="text-sm text-orange-600 dark:text-orange-400 mt-1">
                        删除标签会保存到"恢复数据"中，最多保留10条记录
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowBatchDeleteWarning(false);
                  setPendingBatchDelete(null);
                  setDeleteGroupWithBookmarks(false);
                  setDeleteTagWithBookmarks(false);
                }}
                className="flex-1 h-8 px-4 bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                取消
              </button>
              <button
                onClick={() => {
                  if (pendingBatchDelete.type === 'group') {
                    handleDeleteGroup(pendingBatchDelete.id, deleteGroupWithBookmarks);
                  } else {
                    handleDeleteTag(pendingBatchDelete.id, deleteTagWithBookmarks);
                  }
                }}
                disabled={isDeleting}
                className="flex-1 h-8 px-4 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isDeleting ? '删除中...' : '确认删除'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restore Data Modal */}
      {showRestoreModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">恢复数据</h2>
                <button
                  onClick={() => setShowRestoreModal(false)}
                  className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                最多保留10条删除记录。恢复时会自动重新创建分组和标签（不恢复网址）。
              </p>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {deleteRecords.length === 0 ? (
                <div className="text-center py-12">
                  <div className="text-gray-400 dark:text-gray-500 mb-4">
                    <svg className="w-16 h-16 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">暂无删除记录</h3>
                  <p className="text-gray-600 dark:text-gray-400">
                    删除分组或标签时会自动保存记录，最多保留10条
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {deleteRecords.map((record) => {
                    const date = new Date(record.deletedAt);
                    const formattedTime = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;

                    const typeText = record.deletionType === 'group' ? '分组' : '标签';
                    const sourceText = `${record.sourceName || '未命名'}`;

                    // 判断是分组删除还是标签删除
                    const isGroupDelete = record.deletionType === 'group';
                    const bookmarkCount = isGroupDelete ? (record.bookmarks as any).bookmarkCount : record.bookmarks.length;

                    return (
                      <div key={record.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 hover:shadow-md transition-shadow">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-2">
                            {isGroupDelete ? (
                              <img src="/assets/fz.png" alt="" className="w-6 h-6 object-contain" />
                            ) : (
                              <img src="/assets/bq9a0.jpg" alt="" className="w-6 h-6 object-contain" />
                            )}
                            <div>
                              <h3 className="font-medium text-gray-900 dark:text-white">
                                删除{typeText}：{sourceText}
                              </h3>
                              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                {formattedTime} · 共{bookmarkCount}个网址
                              </p>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleRestoreRecord(record.id)}
                              disabled={isRestoring}
                              className="h-8 px-3 text-sm bg-purple-600 text-white rounded hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
                            >
                              {isRestoring ? '恢复中...' : (
                                <>
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                  </svg>
                                  恢复
                                </>
                              )}
                            </button>
                            <button
                              onClick={() => handleDeleteRecord(record.id)}
                              className="h-8 px-3 text-sm bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors flex items-center gap-1"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                              删除记录
                            </button>
                          </div>
                        </div>

                        {/* 分组或标签信息 */}
                        <div className="p-3 bg-gray-50 dark:bg-gray-700 rounded">
                          <p className="text-sm text-gray-700 dark:text-gray-300">
                            {isGroupDelete ? (
                              <span>分组名称：<span className="font-medium">{sourceText}</span></span>
                            ) : (
                              <span>标签名称：<span className="font-medium">{sourceText}</span></span>
                            )}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            {isGroupDelete ? '恢复时仅恢复分组名称，不恢复分组下的网址' : '恢复时仅恢复标签名称'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 项目级消息提示弹窗（可复制错误代码） */}
      {showMessageModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-lg w-full p-6">
            <div className="flex items-start gap-4">
              <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
                messageData.type === 'success' ? 'bg-green-100 dark:bg-green-900/30' :
                messageData.type === 'error' ? 'bg-red-100 dark:bg-red-900/30' :
                'bg-blue-100 dark:bg-blue-900/30'
              }`}>
                {messageData.type === 'success' && (
                  <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                )}
                {messageData.type === 'error' && (
                  <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                )}
                {messageData.type === 'info' && (
                  <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                )}
              </div>
              <div className="flex-1">
                <h3 className={`text-lg font-semibold ${
                  messageData.type === 'success' ? 'text-green-900 dark:text-green-100' :
                  messageData.type === 'error' ? 'text-red-900 dark:text-red-100' :
                  'text-blue-900 dark:text-blue-100'
                }`}>
                  {messageData.title}
                </h3>
                <div className="mt-2">
                  <textarea
                    readOnly
                    value={messageData.message}
                    className="w-full min-h-[80px] px-3 py-2 text-sm bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-gray-900 dark:text-gray-100 resize-none focus:outline-none"
                    onClick={(e) => e.currentTarget.select()}
                  />
                </div>
                <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                  {messageData.type === 'error' ? '点击文本框可复制错误代码' : ''}
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowMessageModal(false)}
                className="h-8 px-6 bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                {messageData.type === 'success' && countdown !== null
                  ? `${countdown}秒后自动关闭`
                  : '关闭'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 隐藏标签弹窗 */}
      {showHiddenTagsModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-lg w-full p-6">
            <div className="flex items-start justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">隐藏的标签</h3>
              <button
                onClick={() => setShowHiddenTagsModal(false)}
                className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {currentHiddenTags.map((tag) => (
                <span
                  key={tag.id}
                  className="text-base px-3 py-1.5 rounded text-center"
                  style={{
                    backgroundColor: "#FFB617",
                    color: "#FFFFFF",
                    boxShadow: "1px 1px 2px rgba(0, 0, 0, 0.2)",
                  }}
                >
                  {tag.name}
                </span>
              ))}
            </div>
            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowHiddenTagsModal(false)}
                className="h-8 px-6 bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 移动端浮动添加按钮 */}
      <button
        onClick={() => {
          setShowAddModal(true);
          setExistingBookmarkForUrl(null);
          setFormData({
            url: "",
            title: "",
            subtitle: "",
            note: "",
            groupId: "",
            tags: [],
          });
        }}
        className="sm:hidden fixed bottom-6 right-6 w-14 h-14 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-full shadow-lg hover:from-blue-600 hover:to-indigo-700 transition-all flex items-center justify-center touch-manipulation z-50"
        aria-label="添加收藏"
      >
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
      </button>

      {/* 通知面板 */}
      <NotificationPanel
        inboxIconRef={inboxIconRef}
        onRestore={(taskId) => {
          setRecommendationTaskId(taskId);
          setShowRecommendationModal(true);
        }}
      />

      {/* 智能推荐弹窗 */}
      {showRecommendationModal && recommendationTaskId && recommendationBookmarkId && (
        <SmartRecommendationModal
          taskId={recommendationTaskId}
          bookmarkId={recommendationBookmarkId}
          onClose={handleCloseRecommendation}
          onMinimize={handleMinimizeRecommendation}
          onAddBookmark={handleAddRecommendedBookmark}
        />
      )}
    </div>
  );
}
