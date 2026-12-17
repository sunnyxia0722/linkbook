'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

interface RecommendationResult {
  id: string
  url: string
  title: string
  description: string
  reason: string
  isSaved: number
}

interface Recommendation {
  id: string
  bookmarkId: string
  bookmarkUrl: string
  bookmarkTitle: string
  bookmarkSubtitle: string
  bookmarkNote: string
  createdAt: string
  completedAt: string
  resultCount: number
  results: RecommendationResult[]
}

interface LimitInfo {
  dailyCount: number
  weeklyCount: number
  monthlyCount: number
}

interface ActiveTask {
  id: string
  bookmarkId: string
  bookmarkUrl: string
  bookmarkTitle: string
  bookmarkSubtitle: string
  bookmarkNote: string
  progress: number
  estimatedSeconds: number
  createdAt: string
}

export default function InboxPage() {
  const router = useRouter()
  const [recommendations, setRecommendations] = useState<Recommendation[]>([])
  const [activeTask, setActiveTask] = useState<ActiveTask | null>(null)
  const [limitInfo, setLimitInfo] = useState<LimitInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<any>(null)

  useEffect(() => {
    const userData = localStorage.getItem('user')
    if (!userData) {
      router.push('/login')
      return
    }
    setUser(JSON.parse(userData))
    loadRecommendations()
  }, [router])

  const loadRecommendations = async () => {
    try {
      const userData = localStorage.getItem('user')
      if (!userData) return
      const user = JSON.parse(userData)

      const response = await fetch(`/api/smart-recommendations?userId=${user.id}`)
      const data = await response.json()

      if (data.success) {
        setRecommendations(data.recommendations || [])
        setLimitInfo(data.limitInfo)
        setActiveTask(data.activeTask || null)
      }
    } catch (error) {
      console.error('加载推荐历史失败:', error)
    } finally {
      setLoading(false)
    }
  }

  // 轮询活跃任务状态
  useEffect(() => {
    if (!activeTask) return

    const interval = setInterval(() => {
      loadRecommendations()
    }, 2000) // 每2秒轮询一次

    return () => clearInterval(interval)
  }, [activeTask])

  const handleAddBookmark = async (recommendation: Recommendation, result: RecommendationResult) => {
    try {
      const response = await fetch(`/api/smart-recommendations/${recommendation.id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          resultId: result.id,
          userId: user.id,
          bookmarkData: {
            url: result.url,
            title: result.title,
            description: result.description,
          },
        }),
      })

      const data = await response.json()
      if (data.success) {
        alert('已添加到收藏')
        loadRecommendations()
      } else {
        alert(data.error || '添加失败')
      }
    } catch (error) {
      console.error('添加收藏失败:', error)
      alert('添加失败，请稍后重试')
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))

    if (days === 0) return '今天'
    if (days === 1) return '昨天'
    if (days < 7) return `${days}天前`
    return date.toLocaleDateString('zh-CN')
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* 头部 */}
      <div className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => router.push('/')}
                className="p-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </button>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">智能推荐邮箱</h1>
            </div>

            {/* 次数限制提示 */}
            {limitInfo && (
              <div className="flex items-center gap-4 text-sm">
                <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full">
                  今日: {limitInfo.dailyCount}/∞
                </span>
                <span className="px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-full">
                  本周: {limitInfo.weeklyCount}/5
                </span>
                <span className="px-3 py-1 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-full">
                  本月: {limitInfo.monthlyCount}/10
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 内容区域 */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* 活跃任务 */}
        {activeTask && (
          <div className="mb-6 bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 rounded-2xl shadow-sm p-6 border border-purple-200 dark:border-purple-700">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-purple-600 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5 text-white animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
                    智能推荐进行中
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    预计还需 {activeTask.estimatedSeconds > 0 ? activeTask.estimatedSeconds : 0} 秒
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 bg-purple-600 text-white text-sm rounded-full">
                {activeTask.progress}%
              </span>
            </div>

            {/* 进度条 */}
            <div className="w-full h-2 bg-white dark:bg-gray-700 rounded-full overflow-hidden mb-4">
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-500"
                style={{ width: `${activeTask.progress}%` }}
              ></div>
            </div>

            {/* 原网址信息 */}
            <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-600">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">推荐基于</p>
                  <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-1">
                    {activeTask.bookmarkTitle || '无标题'}
                  </h4>
                  {activeTask.bookmarkNote && (
                    <p className="text-xs text-gray-600 dark:text-gray-400 mb-2">
                      {activeTask.bookmarkNote}
                    </p>
                  )}
                  <a
                    href={activeTask.bookmarkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {activeTask.bookmarkUrl}
                  </a>
                </div>
                <button
                  onClick={() => router.push(`/?edit=${activeTask.bookmarkId}`)}
                  className="flex-shrink-0 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  查看原网址详情
                </button>
              </div>
            </div>
          </div>
        )}

        {recommendations.length === 0 && !activeTask ? (
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-12 text-center">
            <div className="w-20 h-20 mx-auto mb-4 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center">
              <svg className="w-10 h-10 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
              暂无推荐结果
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              点击网址收藏框的"智能推荐"按钮，为您推荐相似网站
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {recommendations.map((rec) => (
              <div key={rec.id} className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm overflow-hidden">
                {/* 推荐信息头部 */}
                <div className="p-4 bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 border-b border-gray-100 dark:border-gray-700">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {formatDate(rec.completedAt)}
                        </span>
                        <span className="px-2 py-0.5 text-xs bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-full">
                          已完成
                        </span>
                      </div>
                      <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-1">
                        基于：{rec.bookmarkTitle || '无标题'}
                      </h3>
                      {rec.bookmarkNote && (
                        <p className="text-xs text-gray-600 dark:text-gray-400 truncate">
                          {rec.bookmarkNote}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <svg className="w-4 h-4 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                      <span className="text-sm font-semibold text-purple-600 dark:text-purple-400">
                        {rec.resultCount}个推荐
                      </span>
                    </div>
                  </div>
                </div>

                {/* 推荐结果列表 */}
                <div className="p-4 space-y-3">
                  {rec.results.map((result, index) => (
                    <div
                      key={result.id}
                      className="flex items-start gap-3 p-3 bg-gray-50 dark:bg-gray-900/50 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-900 transition-colors"
                    >
                      <div className="flex-shrink-0 w-6 h-6 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-full flex items-center justify-center text-xs font-semibold">
                        {index + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                            {result.title}
                          </h4>
                          <span className="px-2 py-0.5 text-xs bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 rounded-full flex-shrink-0">
                            {result.reason}
                          </span>
                        </div>
                        <p className="text-xs text-gray-600 dark:text-gray-400 mb-2 line-clamp-2">
                          {result.description}
                        </p>
                        <a
                          href={result.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-blue-600 dark:text-blue-400 hover:underline truncate block"
                        >
                          {result.url}
                        </a>
                      </div>
                      {result.isSaved === 0 ? (
                        <button
                          onClick={() => handleAddBookmark(rec, result)}
                          className="flex-shrink-0 p-2 text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg transition-colors"
                          title="添加到收藏"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                          </svg>
                        </button>
                      ) : (
                        <div className="flex-shrink-0 p-2 text-gray-400 dark:text-gray-500">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
