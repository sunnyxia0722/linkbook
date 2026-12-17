'use client'

import { useState, useEffect } from 'react'

interface ActiveTask {
  id: string
  bookmarkId: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  progress: number
  estimatedSeconds: number
}

interface MinimizedRecommendationsProps {
  onRestore: (taskId: string) => void
}

export function MinimizedRecommendations({ onRestore }: MinimizedRecommendationsProps) {
  const [activeTask, setActiveTask] = useState<ActiveTask | null>(null)
  const [showPanel, setShowPanel] = useState(false)

  // 轮询活跃任务
  useEffect(() => {
    const fetchActiveTask = async () => {
      try {
        const userData = localStorage.getItem('user');
        if (!userData) return;
        const user = JSON.parse(userData);

        const response = await fetch(`/api/smart-recommendations?userId=${user.id}`);
        const data = await response.json()

        if (data.success && data.activeTask) {
          setActiveTask(data.activeTask)
        } else {
          setActiveTask(null)
        }
      } catch (error) {
        console.error('获取活跃任务失败:', error)
      }
    }

    // 初始加载
    fetchActiveTask()

    // 每2秒轮询一次
    const interval = setInterval(fetchActiveTask, 2000)

    return () => clearInterval(interval)
  }, [])

  // 格式化剩余时间
  const formatRemainingTime = (seconds: number) => {
    if (seconds <= 0) return '即将完成'
    if (seconds >= 60) {
      const minutes = Math.ceil(seconds / 60)
      return `还需${minutes}分钟`
    }
    return `还需${seconds}秒`
  }

  // 如果没有活跃任务，不显示
  if (!activeTask) {
    return null
  }

  return (
    <>
      {/* 最小化图标 */}
      <button
        onClick={() => setShowPanel(true)}
        className="fixed top-20 right-4 z-40 p-3 bg-gradient-to-br from-purple-500 to-pink-500 text-white rounded-full shadow-lg hover:shadow-xl transition-all hover:scale-105"
        title="智能推荐进度"
      >
        <div className="relative">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          {activeTask.status === 'processing' && (
            <span className="absolute -top-1 -right-1 w-3 h-3 bg-white rounded-full animate-pulse"></span>
          )}
        </div>
      </button>

      {/* 进度面板 */}
      {showPanel && (
        <div className="fixed top-20 right-4 z-50 w-80 bg-white dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden">
          {/* 头部 */}
          <div className="bg-gradient-to-r from-purple-500 to-pink-500 px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <span className="text-white font-semibold text-sm">智能推荐进行中</span>
              </div>
              <button
                onClick={() => setShowPanel(false)}
                className="text-white/80 hover:text-white transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* 内容 */}
          <div className="p-4">
            {/* 进度条 */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-gray-600 dark:text-gray-400">
                  {activeTask.status === 'processing' ? '正在搜索相似网站...' : '准备中...'}
                </span>
                <span className="text-sm font-semibold text-purple-600 dark:text-purple-400">
                  {activeTask.progress}%
                </span>
              </div>
              <div className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-500"
                  style={{ width: `${activeTask.progress}%` }}
                ></div>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">
                {formatRemainingTime(activeTask.estimatedSeconds)}
              </p>
            </div>

            {/* 操作按钮 */}
            <div className="flex gap-2">
              <button
                onClick={() => {
                  onRestore(activeTask.id)
                  setShowPanel(false)
                }}
                className="flex-1 px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-medium rounded-lg transition-colors"
              >
                查看详情
              </button>
              <button
                onClick={() => setShowPanel(false)}
                className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 text-xs font-medium rounded-lg transition-colors"
              >
                后台运行
              </button>
            </div>

            {/* 提示信息 */}
            <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
              <div className="flex items-start gap-2">
                <svg className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-xs text-blue-600 dark:text-blue-400">
                  免费用户同时只能进行1个智能推荐任务
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 遮罩层 */}
      {showPanel && (
        <div
          onClick={() => setShowPanel(false)}
          className="fixed inset-0 bg-black/30 z-40"
        ></div>
      )}
    </>
  )
}
