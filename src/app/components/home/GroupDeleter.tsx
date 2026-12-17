'use client';

import { useState, useEffect, useRef } from 'react';
import { Group } from './types';

interface GroupDeleterProps {
  groups: Group[];
  onDelete: (groupId: string) => void;
}

export function GroupDeleter({
  groups,
  onDelete,
}: GroupDeleterProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // 筛选分组
  const filteredGroups = groups.filter(group =>
    group.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // 处理点击外部关闭弹窗
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        setIsModalOpen(false);
        setSearchQuery('');
      }
    };

    if (isModalOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      // 自动聚焦搜索框
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isModalOpen]);

  // 处理ESC键关闭弹窗
  useEffect(() => {
    const handleEscKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isModalOpen) {
        setIsModalOpen(false);
        setSearchQuery('');
      }
    };

    if (isModalOpen) {
      document.addEventListener('keydown', handleEscKey);
    }

    return () => {
      document.removeEventListener('keydown', handleEscKey);
    };
  }, [isModalOpen]);

  // 处理删除分组
  const handleDeleteGroup = async (groupId: string) => {
    const group = groups.find(g => g.id === groupId);
    if (!group) return;

    // 确认删除
    const confirmed = confirm(`确定要删除分组"${group.name}"吗？\n\n该分组下的所有网址也会被删除！`);
    if (!confirmed) return;

    try {
      setDeletingId(groupId);
      await onDelete(groupId);
      setIsModalOpen(false);
      setSearchQuery('');
    } catch (error) {
      console.error('删除分组失败:', error);
      alert('删除分组失败，请稍后重试');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="relative w-full">
      {/* 触发按钮 */}
      <button
        onClick={() => setIsModalOpen(true)}
        className="w-full h-9 pl-1 pr-2 rounded-lg hover:opacity-90 transition-opacity text-white text-xs whitespace-nowrap"
        style={{ backgroundColor: '#000000' }}
      >
        删除分组
      </button>

      {/* 弹窗 */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div
            ref={modalRef}
            className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-3xl w-full mx-4 max-h-[80vh] flex flex-col"
          >
            {/* 弹窗头部 */}
            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">删除分组</h3>
                <button
                  onClick={() => {
                    setIsModalOpen(false);
                    setSearchQuery('');
                  }}
                  className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                >
                  <svg className="w-5 h-5 text-gray-500 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              {/* 搜索框 */}
              <div className="relative">
                <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="搜索分组..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>

              {/* 提示信息 */}
              <p className="mt-2 text-sm text-red-600 dark:text-red-400">
                ⚠️ 删除分组会同时删除该分组下的所有网址，此操作不可恢复！
              </p>
            </div>

            {/* 分组网格 */}
            <div className="flex-1 overflow-y-auto p-4" style={{ scrollbarWidth: 'thin', scrollbarColor: '#6b7280 #e5e7eb' }}>
              {/* 自定义滚动条样式 */}
              <style jsx>{`
                div::-webkit-scrollbar {
                  width: 6px;
                }
                div::-webkit-scrollbar-track {
                  background: #e5e7eb;
                  border-radius: 3px;
                }
                div::-webkit-scrollbar-thumb {
                  background: #6b7280;
                  border-radius: 3px;
                }
                div::-webkit-scrollbar-thumb:hover {
                  background: #4b5563;
                }
                @media (prefers-color-scheme: dark) {
                  div::-webkit-scrollbar-track {
                    background: #374151;
                  }
                  div::-webkit-scrollbar-thumb {
                    background: #6b7280;
                  }
                  div::-webkit-scrollbar-thumb:hover {
                    background: #9ca3af;
                  }
                }
              `}</style>
              
              {filteredGroups.length === 0 ? (
                <div className="w-full text-center py-8 text-gray-500 dark:text-gray-400">
                  {groups.length === 0 ? '暂无分组' : '没有找到匹配的分组'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredGroups.map((group) => (
                    <div
                      key={group.id}
                      className="flex items-center justify-between p-4 bg-gray-100 dark:bg-gray-700 rounded-lg border-2 border-gray-300 dark:border-gray-500 hover:border-red-400 dark:hover:border-red-500 transition-all"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-gray-900 dark:text-white truncate" title={group.name}>
                          {group.name}
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                          {group.bookmarksCount || 0} 个网址
                        </div>
                      </div>
                      <button
                        onClick={() => handleDeleteGroup(group.id)}
                        disabled={deletingId === group.id}
                        className="ml-3 p-2 bg-red-500 hover:bg-red-600 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-white rounded-lg transition-colors flex-shrink-0"
                        title="删除分组"
                      >
                        {deletingId === group.id ? (
                          <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                        ) : (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
