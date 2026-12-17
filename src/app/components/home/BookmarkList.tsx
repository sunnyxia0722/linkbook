'use client'

import { useEffect, useRef } from 'react'
import VirtualScroll from '../VirtualScroll'
import type { VirtualScrollRef } from '../VirtualScroll'
import type { Bookmark } from '../home/types'

interface BookmarkListProps {
  bookmarks: Bookmark[]
  highlightedId: string | null
  onEdit: (bookmark: Bookmark) => void
  onDelete: (id: string) => void
  onGroupClick: (groupId: string) => void
  onTagClick: (tagId: string) => void
  itemHeight?: number
  containerHeight?: number
}

export function BookmarkList({
  bookmarks,
  highlightedId,
  onEdit,
  onDelete,
  onGroupClick,
  onTagClick,
  itemHeight = 280, // 每个卡片的高度（移动端）或 PC 端的平均高度
  containerHeight = window.innerHeight - 250, // 容器高度 = 屏幕高度 - 头部 - 筛选栏
}: BookmarkListProps) {
  const scrollRef = useRef<VirtualScrollRef>(null)

  // 获取图标
  const getIcon = (bookmark: Bookmark) => {
    if (bookmark.iconBase64) return bookmark.iconBase64
    if (bookmark.favicon) return bookmark.favicon
    return null
  }

  // 当 highlightedId 改变时，滚动到该项
  useEffect(() => {
    if (highlightedId && scrollRef.current) {
      const index = bookmarks.findIndex(b => b.id === highlightedId)
      if (index !== -1) {
        scrollRef.current.scrollToIndex(index, 'center')
      }
    }
  }, [highlightedId, bookmarks])

  // 渲染单个网址卡片
  const renderBookmark = (bookmark: Bookmark, index: number) => {
    const isHighlighted = bookmark.id === highlightedId

    return (
      <div
        key={bookmark.id}
        className={`
          bg-white dark:bg-gray-800 rounded-lg shadow-sm hover:shadow-md
          transition-all duration-300 border border-gray-200 dark:border-gray-700
          p-4 flex flex-col gap-2
          ${isHighlighted
            ? 'ring-2 ring-blue-500 shadow-lg scale-[1.02]'
            : ''
          }
        `}
      >
        {/* 第一行：备注 */}
        {bookmark.note && (
          <div className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
            {bookmark.note}
          </div>
        )}

        {/* 第二行：网址 + 图标 + 分组 + 标签 */}
        <div className="flex items-start gap-2">
          {/* 网址（占满整行） */}
          <div className="flex-1 min-w-0">
            <a
              href={bookmark.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-base font-medium text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 truncate block"
            >
              {bookmark.title || '无标题'}
            </a>
            {bookmark.subtitle && (
              <div className="text-sm text-gray-600 dark:text-gray-400 truncate mt-1">
                {bookmark.subtitle}
              </div>
            )}
          </div>

          {/* 图标 */}
          {getIcon(bookmark) && (
            <div className="flex-shrink-0">
              <img
                src={getIcon(bookmark)!}
                alt="图标"
                className="w-8 h-8 object-cover rounded-lg border border-gray-200 dark:border-gray-600"
                loading="lazy"
              />
            </div>
          )}

          {/* 分组图标 */}
          {bookmark.groupId && (
            <button
              onClick={() => onGroupClick(bookmark.groupId!)}
              className="flex-shrink-0 px-2 py-1 text-xs bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors flex items-center gap-1"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
              </svg>
              分组
            </button>
          )}

          {/* 标签 */}
          {bookmark.tags && bookmark.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {bookmark.tags.slice(0, 3).map((tag: any) => (
                <button
                  key={tag.id}
                  onClick={() => onTagClick(tag.id)}
                  className="px-2 py-1 text-xs bg-[#FFB617] text-white rounded hover:opacity-80 transition-opacity"
                >
                  {tag.name}
                </button>
              ))}
              {bookmark.tags.length > 3 && (
                <span className="px-2 py-1 text-xs bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 rounded">
                  +{bookmark.tags.length - 3}
                </span>
              )}
            </div>
          )}
        </div>

        {/* 操作按钮 */}
        <div className="flex items-center gap-2 justify-end pt-2 border-t border-gray-100 dark:border-gray-700">
          <button
            onClick={() => onEdit(bookmark)}
            className="h-8 px-3 py-1 text-xs bg-blue-500 hover:bg-blue-600 text-white rounded transition-colors flex items-center gap-1"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            编辑
          </button>
          <button
            onClick={() => onDelete(bookmark.id)}
            className="h-8 px-3 py-1 text-xs bg-red-500 hover:bg-red-600 text-white rounded transition-colors flex items-center gap-1"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            删除
          </button>
        </div>
      </div>
    )
  }

  // 如果没有数据
  if (bookmarks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <img src="/assets/penguin.gif" alt="暂无网址" className="w-24 h-24 mx-auto mb-4" />
        <p className="text-gray-500 dark:text-gray-400 text-lg">暂无网址收藏</p>
        <p className="text-gray-400 dark:text-gray-500 text-sm mt-2">点击"添加网址"开始收藏吧</p>
      </div>
    )
  }

  return (
    <VirtualScroll
      ref={scrollRef}
      items={bookmarks}
      itemHeight={itemHeight}
      containerHeight={containerHeight}
      renderItem={renderBookmark}
      className="w-full"
    />
  )
}
