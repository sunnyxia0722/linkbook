'use client'

import { useState, useEffect } from 'react'

interface Recommendation {
  url: string
  title: string
  description: string
  reason: string
}

interface SmartRecommendationModalProps {
  taskId: string
  bookmarkId: string
  onClose: () => void
  onMinimize: () => void
  onAddBookmark: (url: string, title: string, description: string) => void
}

export function SmartRecommendationModal({
  taskId,
  bookmarkId,
  onClose,
  onMinimize,
  onAddBookmark,
}: SmartRecommendationModalProps) {
  const [status, setStatus] = useState<'pending' | 'processing' | 'completed' | 'failed'>('pending')
  const [progress, setProgress] = useState(0)
  const [estimatedSeconds, setEstimatedSeconds] = useState(120)
  const [results, setResults] = useState<Recommendation[]>([])
  const [errorMessage, setErrorMessage] = useState('')

  // 轮询任务状态
  useEffect(() => {
    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch(`/api/smart-recommendations/${taskId}`)
        const data = await response.json()

        if (data.success) {
          setStatus(data.task.status)
          setProgress(data.task.progress)
          setEstimatedSeconds(data.task.estimatedSeconds)
          setResults(data.task.results || [])
          setErrorMessage(data.task.errorMessage || '')

          // 如果完成或失败，停止轮询
          if (data.task.status === 'completed' || data.task.status === 'failed') {
            clearInterval(pollInterval)
          }
        }
      } catch (error) {
        console.error('获取任务状态失败:', error)
      }
    }, 2000) // 每2秒轮询一次

    return () => clearInterval(pollInterval)
  }, [taskId])

  // 格式化剩余时间
  const formatRemainingTime = (seconds: number) => {
    if (seconds <= 0) return '即将完成'
    if (seconds >= 60) {
      const minutes = Math.ceil(seconds / 60)
      return `预计还需 ${minutes} 分钟`
    }
    return `预计还需 ${seconds} 秒`
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* 顶部：标题 + 关闭按钮 */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              智能推荐
            </h2>
            {status === 'processing' && (
              <span className="px-2 py-0.5 text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full">
                处理中
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onMinimize}
              className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              title="最小化"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
              </svg>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
              title="关闭"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* 中间：可滚动内容 */}
        <div className="flex-1 overflow-y-auto p-4">
          {status === 'pending' && (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mb-4"></div>
              <p className="text-gray-600 dark:text-gray-400">任务准备中...</p>
            </div>
          )}

          {status === 'processing' && (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="w-full max-w-md">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-gray-600 dark:text-gray-400">
                    正在分析网址并搜索相似网站...
                  </span>
                  <span className="text-sm font-semibold text-purple-600 dark:text-purple-400">
                    {progress}%
                  </span>
                </div>
                <div className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-500 mt-2 text-center">
                  {formatRemainingTime(estimatedSeconds)}
                </p>
              </div>
            </div>
          )}

          {status === 'failed' && (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                推荐失败
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                {errorMessage || '处理过程中发生错误，请稍后重试'}
              </p>
              <button
                onClick={onClose}
                className="px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                关闭
              </button>
            </div>
          )}

          {status === 'completed' && results.length > 0 && (
            <div className="space-y-4">
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  推荐完成
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  根据您收藏的网址，为您找到以下相似网站
                </p>
              </div>

              <div className="space-y-3">
                {results.map((item, index) => (
                  <div
                    key={index}
                    className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4 hover:bg-gray-100 dark:hover:bg-gray-900 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="flex-shrink-0 w-6 h-6 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-full flex items-center justify-center text-xs font-semibold">
                            {index + 1}
                          </span>
                          <h4 className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                            {item.title}
                          </h4>
                        </div>
                        <p className="text-xs text-gray-600 dark:text-gray-400 mb-2 line-clamp-2">
                          {item.description}
                        </p>
                        <div className="flex items-center gap-2">
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-blue-600 dark:text-blue-400 hover:underline truncate"
                          >
                            {item.url}
                          </a>
                          <span className="px-2 py-0.5 text-xs bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 rounded-full">
                            {item.reason}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => onAddBookmark(item.url, item.title, item.description)}
                        className="flex-shrink-0 p-2 text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg transition-colors"
                        title="添加到收藏"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {status === 'completed' && results.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="w-16 h-16 bg-yellow-100 dark:bg-yellow-900/30 rounded-full flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                未找到推荐
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                暂未找到相似网站，请稍后重试
              </p>
            </div>
          )}
        </div>

        {/* 底部：固定操作区 */}
        <div className="flex items-center justify-between p-4 border-t border-gray-200 dark:border-gray-700">
          <p className="text-xs text-gray-500 dark:text-gray-500">
            {status === 'completed' && results.length > 0
              ? `已为您推荐 ${results.length} 个网站`
              : status === 'processing'
              ? '正在搜索最佳匹配的网站...'
              : ''}
          </p>
          {status === 'completed' && (
            <button
              onClick={onClose}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded-lg transition-colors"
            >
              完成
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
