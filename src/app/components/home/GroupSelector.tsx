'use client';

import { useState, useEffect, useRef } from 'react';
import { Group } from './types';

type ModalMode = 'select' | 'delete';

interface GroupSelectorProps {
  groups: Group[];
  selectedGroup: string | null;
  onGroupSelect: (groupId: string | null) => void;
  onCreateGroup?: (name: string) => Promise<{ id: string; name: string } | void>;
  onDeleteGroup?: (groupId: string) => Promise<void>;
  mode?: 'filter' | 'select';
  className?: string;
}

export function GroupSelector({
  groups,
  selectedGroup,
  onGroupSelect,
  onCreateGroup,
  onDeleteGroup,
  mode = 'filter',
  className = '',
}: GroupSelectorProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentMode, setCurrentMode] = useState<ModalMode>('select');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteSearchQuery, setDeleteSearchQuery] = useState('');
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [showDuplicateConfirm, setShowDuplicateConfirm] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const modalRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const deleteSearchInputRef = useRef<HTMLInputElement>(null);
  const createInputRef = useRef<HTMLInputElement>(null);

  // 筛选分组
  const filteredGroups = groups.filter(group =>
    group.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // 筛选分组（删除用）
  const filteredDeleteGroups = groups.filter(group =>
    group.name.toLowerCase().includes(deleteSearchQuery.toLowerCase())
  );

  // 进入删除模式
  const enterDeleteMode = () => {
    setCurrentMode('delete');
  };

  // 返回选择模式
  const returnToSelectMode = () => {
    setCurrentMode('select');
    setDeleteSearchQuery('');
  };

  // 处理点击外部关闭弹窗
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        setIsModalOpen(false);
        setSearchQuery('');
        setIsCreatingGroup(false);
        setNewGroupName('');
        setShowDuplicateConfirm(false);
        setDeleteSearchQuery('');
        setCurrentMode('select');
      }
    };

    if (isModalOpen) {
      document.addEventListener('mousedown', handleClickOutside);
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
        setIsCreatingGroup(false);
        setNewGroupName('');
        setShowDuplicateConfirm(false);
        setDeleteSearchQuery('');
        setCurrentMode('select');
      }
    };

    if (isModalOpen) {
      document.addEventListener('keydown', handleEscKey);
    }

    return () => {
      document.removeEventListener('keydown', handleEscKey);
    };
  }, [isModalOpen]);

  // 当显示创建输入框时，自动聚焦
  useEffect(() => {
    if (isCreatingGroup) {
      setTimeout(() => {
        createInputRef.current?.focus();
      }, 100);
    }
  }, [isCreatingGroup]);

  // 当切换到删除模式时，自动聚焦搜索框
  useEffect(() => {
    if (currentMode === 'delete') {
      setTimeout(() => {
        deleteSearchInputRef.current?.focus();
      }, 100);
    }
  }, [currentMode]);

  // 处理分组选择
  const handleGroupSelect = (groupId: string | null) => {
    onGroupSelect(groupId);
    setIsModalOpen(false);
    setSearchQuery('');
    setIsCreatingGroup(false);
    setNewGroupName('');
    setShowDuplicateConfirm(false);
    setDeleteSearchQuery('');
    setCurrentMode('select');
  };

  // 处理创建分组
  const handleCreateGroup = async () => {
    if (!newGroupName.trim()) {
      alert("分组名称不能为空");
      return;
    }

    const duplicateGroup = groups.find(
      g => g.name.toLowerCase() === newGroupName.trim().toLowerCase()
    );

    if (duplicateGroup) {
      setShowDuplicateConfirm(true);
      return;
    }

    if (onCreateGroup) {
      try {
        const result = await onCreateGroup(newGroupName.trim());
        if (result && result.id) {
          handleGroupSelect(result.id);
        } else {
          const newGroup = groups.find(
            g => g.name.toLowerCase() === newGroupName.trim().toLowerCase()
          );
          if (newGroup) {
            handleGroupSelect(newGroup.id);
          } else {
            setIsCreatingGroup(false);
            setNewGroupName('');
            setShowDuplicateConfirm(false);
          }
        }
      } catch (error) {
        console.error("创建分组失败:", error);
        alert("创建分组失败，请稍后重试");
      }
    }
  };

  // 处理删除分组
  const handleDeleteGroup = async (groupId: string) => {
    const group = groups.find(g => g.id === groupId);
    if (!group) return;

    const confirmed = confirm(`确定要删除分组"${group.name}"吗？\n\n该分组下的所有网址也会被删除！`);
    if (!confirmed) return;

    try {
      setDeletingId(groupId);
      if (onDeleteGroup) {
        await onDeleteGroup(groupId);
      }
      returnToSelectMode();
      if (selectedGroup === groupId) {
        onGroupSelect(null);
      }
    } catch (error) {
      console.error('删除分组失败:', error);
      alert('删除分组失败，请稍后重试');
    } finally {
      setDeletingId(null);
    }
  };

  const selectedGroupName = selectedGroup
    ? groups.find(g => g.id === selectedGroup)?.name || '未知分组'
    : (mode === 'filter' ? '所有分组' : '选择分组');

  return (
    <div className={`relative w-full ${className}`}>
      {/* 触发按钮 */}
      <button
        onClick={() => setIsModalOpen(true)}
        className="w-full h-9 px-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 text-white text-sm flex items-center"
        style={{ backgroundColor: "#000000" }}
      >
        <span className="truncate" title={selectedGroupName}>
          {selectedGroupName.length > 4 ? selectedGroupName.slice(0, 4) + '...' : selectedGroupName}
        </span>
      </button>

      {/* 弹窗 */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div
            ref={modalRef}
            className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-3xl w-full mx-4 max-h-[80vh] flex flex-col"
          >
            {currentMode === 'select' ? (
              <>
                {/* 选择模式头部 */}
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{mode === 'filter' ? '选择分组' : '查看全部分组'}</h3>
                    <button
                      onClick={() => {
                        setIsModalOpen(false);
                        setSearchQuery('');
                        setIsCreatingGroup(false);
                        setNewGroupName('');
                        setShowDuplicateConfirm(false);
                        setDeleteSearchQuery('');
                        setCurrentMode('select');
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
                </div>

                {/* 分组网格 */}
                <div className="flex-1 overflow-y-auto p-4" style={{ scrollbarWidth: 'thin' }}>
                  {mode === 'filter' && (
                    <button
                      onClick={() => handleGroupSelect(null)}
                      className={`w-full text-left px-4 py-3 rounded-lg mb-2 transition-all ${
                        selectedGroup === null
                          ? 'bg-black text-white shadow-md'
                          : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white hover:bg-gray-200 dark:hover:bg-gray-600'
                      }`}
                    >
                      <div className="font-medium">所有分组</div>
                      <div className="text-sm opacity-75">{groups.reduce((sum, g) => sum + (g.bookmarksCount || 0), 0)} 个网址</div>
                    </button>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {filteredGroups.length === 0 ? (
                      <div className="w-full text-center py-8 text-gray-500 dark:text-gray-400">
                        没有找到匹配的分组
                      </div>
                    ) : (
                      filteredGroups.map((group) => (
                        <button
                          key={group.id}
                          onClick={() => handleGroupSelect(group.id)}
                          className={`px-4 py-2 rounded-lg text-center transition-all border-2 min-w-[120px] ${
                            selectedGroup === group.id
                              ? 'bg-black text-white shadow-md border-black dark:border-white'
                              : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white hover:bg-gray-200 dark:hover:bg-gray-600 border-gray-300 dark:border-gray-500'
                          }`}
                          title={`${group.name}: ${group.bookmarksCount || 0} 个网址`}
                        >
                          <div className="font-medium">{group.name}</div>
                          <div className="text-xs opacity-75 mt-0.5">{group.bookmarksCount || 0} 个网址</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>

                {/* 弹窗底部 */}
                <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 rounded-b-xl">
                  {isCreatingGroup ? (
                    <div className="space-y-3">
                      {showDuplicateConfirm ? (
                        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
                          <p className="text-sm text-yellow-800 dark:text-yellow-200 mb-3">
                            分组名称 "{newGroupName}" 已存在，是否使用现有分组？
                          </p>
                          <div className="flex gap-2">
                            <button
                              onClick={async () => {
                                const duplicateGroup = groups.find(
                                  g => g.name.toLowerCase() === newGroupName.trim().toLowerCase()
                                );
                                if (duplicateGroup) {
                                  handleGroupSelect(duplicateGroup.id);
                                }
                              }}
                              className="flex-1 px-4 py-2 bg-yellow-600 hover:bg-yellow-700 text-white rounded-lg transition-colors text-sm"
                            >
                              使用现有分组
                            </button>
                            <button
                              onClick={() => {
                                setShowDuplicateConfirm(false);
                                setNewGroupName('');
                                setIsCreatingGroup(false);
                              }}
                              className="flex-1 px-4 py-2 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-lg transition-colors text-sm"
                            >
                              取消
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <input
                            ref={createInputRef}
                            type="text"
                            placeholder="输入分组名称..."
                            value={newGroupName}
                            onChange={(e) => setNewGroupName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleCreateGroup();
                              } else if (e.key === 'Escape') {
                                setIsCreatingGroup(false);
                                setNewGroupName('');
                                setShowDuplicateConfirm(false);
                              }
                            }}
                            className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                            maxLength={50}
                          />
                          <button
                            onClick={handleCreateGroup}
                            className="px-4 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg hover:from-blue-600 hover:to-indigo-700 transition-opacity font-medium text-sm"
                          >
                            创建
                          </button>
                          <button
                            onClick={() => {
                              setIsCreatingGroup(false);
                              setNewGroupName('');
                              setShowDuplicateConfirm(false);
                            }}
                            className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors text-sm"
                          >
                            取消
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setIsCreatingGroup(true);
                          setShowDuplicateConfirm(false);
                        }}
                        className="flex-1 px-4 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg hover:from-blue-600 hover:to-indigo-700 transition-all flex items-center justify-center gap-2 font-medium shadow-md hover:shadow-lg"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        创建新分组
                      </button>
                      <button
                        onClick={enterDeleteMode}
                        className="flex-1 px-4 py-3 rounded-lg hover:opacity-90 transition-all flex items-center justify-center gap-2 font-medium text-white shadow-md hover:shadow-lg"
                        style={{ backgroundColor: "#000000" }}
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                        删除分组
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                {/* 删除模式头部 */}
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">删除分组</h3>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={returnToSelectMode}
                        className="px-3 py-1.5 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors text-sm font-medium"
                      >
                        <span className="flex items-center gap-1">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                          </svg>
                          返回
                        </span>
                      </button>
                      <button
                        onClick={() => {
                          setIsModalOpen(false);
                          setSearchQuery('');
                          setIsCreatingGroup(false);
                          setNewGroupName('');
                          setShowDuplicateConfirm(false);
                          setDeleteSearchQuery('');
                          setCurrentMode('select');
                        }}
                        className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                      >
                        <svg className="w-5 h-5 text-gray-500 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* 搜索框 */}
                  <div className="relative">
                    <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                      ref={deleteSearchInputRef}
                      type="text"
                      placeholder="搜索分组..."
                      value={deleteSearchQuery}
                      onChange={(e) => setDeleteSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    />
                  </div>

                  {/* 提示信息 */}
                  <p className="mt-2 text-sm text-red-600 dark:text-red-400">
                    ⚠️ 删除分组会同时删除该分组下的所有网址，此操作不可恢复！
                  </p>
                </div>

                {/* 分组网格 */}
                <div className="flex-1 overflow-y-auto p-4" style={{ scrollbarWidth: 'thin' }}>
                  {filteredDeleteGroups.length === 0 ? (
                    <div className="w-full text-center py-8 text-gray-500 dark:text-gray-400">
                      {groups.length === 0 ? '暂无分组' : '没有找到匹配的分组'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3">
                      {filteredDeleteGroups.map((group) => (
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
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
