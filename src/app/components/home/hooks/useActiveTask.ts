'use client'

import { useState, useEffect } from 'react'

interface ActiveTask {
  id: string
  bookmarkId: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  progress: number
  estimatedSeconds: number
}

export function useActiveTask() {
  const [activeTask, setActiveTask] = useState<ActiveTask | null>(null)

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

  return activeTask
}
