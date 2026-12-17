'use client'

import { useRef, useEffect, useState, ReactNode, useCallback, forwardRef, useImperativeHandle } from 'react'

interface VirtualScrollProps<T> {
  items: T[]
  itemHeight: number
  containerHeight: number
  renderItem: (item: T, index: number) => ReactNode
  overscan?: number
  className?: string
}

export interface VirtualScrollRef {
  scrollToIndex: (index: number, align?: 'start' | 'center' | 'end') => void
}

export function VirtualScroll<T>(props: VirtualScrollProps<T>, ref: React.Ref<VirtualScrollRef>) {
  const {
    items,
    itemHeight,
    containerHeight,
    renderItem,
    overscan = 5,
    className = '',
  } = props
  
  const [scrollTop, setScrollTop] = useState(0)
  const scrollRef = useRef<HTMLDivElement>(null)

  // 计算可见区域
  const totalHeight = items.length * itemHeight
  const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan)
  const endIndex = Math.min(
    items.length - 1,
    Math.floor((scrollTop + containerHeight) / itemHeight) + overscan
  )

  // 监听滚动事件
  const handleScroll = useCallback(() => {
    if (scrollRef.current) {
      setScrollTop(scrollRef.current.scrollTop)
    }
  }, [])

  // 滚动到指定项
  const scrollToIndex = useCallback((index: number, align: 'start' | 'center' | 'end' = 'start') => {
    if (!scrollRef.current) return

    let scrollTo = index * itemHeight
    if (align === 'center') {
      scrollTo = scrollTo - containerHeight / 2 + itemHeight / 2
    } else if (align === 'end') {
      scrollTo = scrollTo - containerHeight + itemHeight
    }

    scrollRef.current.scrollTop = Math.max(0, Math.min(scrollTo, totalHeight - containerHeight))
  }, [itemHeight, containerHeight, totalHeight])

  // 暴露滚动方法
  useImperativeHandle(ref, () => ({
    scrollToIndex,
  }), [scrollToIndex])

  // 渲染可见项
  const visibleItems = []
  for (let i = startIndex; i <= endIndex; i++) {
    visibleItems.push(
      <div
        key={i}
        style={{
          position: 'absolute',
          top: i * itemHeight,
          left: 0,
          right: 0,
          height: itemHeight,
        }}
      >
        {renderItem(items[i], i)}
      </div>
    )
  }

  return (
    <div
      ref={scrollRef}
      className={`overflow-auto ${className}`}
      style={{ height: containerHeight }}
      onScroll={handleScroll}
    >
      <div
        style={{
          position: 'relative',
          height: totalHeight,
        }}
      >
        {visibleItems}
      </div>
    </div>
  )
}

// 使用 forwardRef 导出（支持泛型）
export default forwardRef(VirtualScroll) as <T>(
  props: VirtualScrollProps<T> & { ref?: React.Ref<VirtualScrollRef> }
) => React.ReactElement
