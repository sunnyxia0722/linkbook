'use client'

import { useState, useEffect, useRef } from 'react'

interface ActiveTask {
  id: string
  bookmarkId: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  progress: number
  estimatedSeconds: number
}

interface NotificationPanelProps {
  onRestore: (taskId: string) => void
  inboxIconRef: React.RefObject<HTMLButtonElement | null>
}

export function NotificationPanel({ onRestore, inboxIconRef }: NotificationPanelProps) {
  const [activeTask, setActiveTask] = useState<ActiveTask | null>(null)
  const [showPanel, setShowPanel] = useState(false)
  const [isClosing, setIsClosing] = useState(false)
  const [panelPosition, setPanelPosition] = useState({ x: 0, y: 0, scale: 1 })
  const panelRef = useRef<HTMLDivElement>(null)
  const countdownRef = useRef<NodeJS.Timeout | null>(null)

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
          // 如果有新的活跃任务且面板未显示，自动显示
          if (!showPanel && data.activeTask.status === 'processing') {
            setShowPanel(true)
            startAutoClose()
          }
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

    return () => {
      clearInterval(interval)
      if (countdownRef.current) {
        clearTimeout(countdownRef.current)
      }
    }
  }, [showPanel])

  // 5秒自动关闭倒计时
  const startAutoClose = () => {
    if (countdownRef.current) {
      clearTimeout(countdownRef.current)
    }
    countdownRef.current = setTimeout(() => {
      handleCloseWithAnimation()
    }, 5000)
  }

  // 关闭并播放动画
  const handleCloseWithAnimation = async () => {
    if (!panelRef.current || !inboxIconRef.current) {
      setShowPanel(false)
      return
    }

    setIsClosing(true)

    // 获取邮箱图标的位置
    const iconRect = inboxIconRef.current.getBoundingClientRect()
    const panelRect = panelRef.current.getBoundingClientRect()

    // 计算移动距离
    const targetX = iconRect.left + iconRect.width / 2
    const targetY = iconRect.top + iconRect.height / 2
    const startX = panelRect.left + panelRect.width / 2
    const startY = panelRect.top + panelRect.height / 2

    // 5个关键帧，平滑过渡
    const steps = 5
    const stepX = (targetX - startX) / steps
    const stepY = (targetY - startY) / steps
    const stepScale = 0.15 // 每步缩小到原来的15%

    for (let i = 0; i <= steps; i++) {
      await new Promise(resolve => setTimeout(resolve, 60)) // 每步60ms
      setPanelPosition({
        x: stepX * i,
        y: stepY * i,
        scale: 1 - stepScale * i
      })
    }

    // 动画完成后隐藏面板
    setShowPanel(false)
    setIsClosing(false)
    setPanelPosition({ x: 0, y: 0, scale: 1 })
  }

  // 手动关闭
  const handleClose = () => {
    if (countdownRef.current) {
      clearTimeout(countdownRef.current)
    }
    handleCloseWithAnimation()
  }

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
      {/* 进度面板 */}
      {showPanel && (
        <div
          ref={panelRef}
          className={`fixed z-50 w-80 bg-white dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden transition-all duration-300 ${
            isClosing ? 'pointer-events-none' : ''
          }`}
          style={{
            top: '5rem',
            right: '1rem',
            transform: `translate(${panelPosition.x}px, ${panelPosition.y}px) scale(${panelPosition.scale})`,
            opacity: panelPosition.scale
          }}
        >
          {/* 头部 */}
          <div className="bg-gradient-to-r from-purple-500 to-pink-500 px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                <span className="text-white font-semibold text-sm">智能推荐进行中</span>
              </div>
              <button
                onClick={handleClose}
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
                  handleClose()
                }}
                className="flex-1 px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-medium rounded-lg transition-colors"
              >
                查看详情
              </button>
              <button
                onClick={handleClose}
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
                <div>
                  <p className="text-xs text-blue-600 dark:text-blue-400">
                    5秒后自动收起，请在邮箱中查看推荐结果
                  </p>
                  <p className="text-xs text-blue-500 dark:text-blue-500 mt-1">
                    最多运行5分钟
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 遮罩层 */}
      {showPanel && !isClosing && (
        <div
          onClick={handleClose}
          className="fixed inset-0 bg-black/30 z-40"
        ></div>
      )}
    </>
  )
}
