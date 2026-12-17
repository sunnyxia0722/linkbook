'use client';

import { useState, useEffect, useRef } from 'react';
import { Tag } from './types';

type ModalMode = 'select' | 'delete';

interface TagSelectorProps {
  tags: Tag[];
  selectedTags: string[];
  onTagsSelect: (tagIds: string[]) => void;
  mode?: 'filter' | 'select';
  onCreateTag?: (name: string) => Promise<{ id: string; name: string } | void>;
  onDeleteTag?: (tagId: string) => Promise<void>;
  className?: string;
}

export function TagSelector({
  tags,
  selectedTags,
  onTagsSelect,
  mode = 'filter',
  onCreateTag,
  onDeleteTag,
  className = '',
}: TagSelectorProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentMode, setCurrentMode] = useState<ModalMode>('select');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteSearchQuery, setDeleteSearchQuery] = useState('');
  const [localSelectedTags, setLocalSelectedTags] = useState<string[]>([]);
  const [isCreatingTag, setIsCreatingTag] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [showDuplicateConfirm, setShowDuplicateConfirm] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const modalRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const deleteSearchInputRef = useRef<HTMLInputElement>(null);
  const createInputRef = useRef<HTMLInputElement>(null);

  // 筛选标签
  const filteredTags = tags.filter(tag =>
    tag.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // 筛选标签（删除用）
  const filteredDeleteTags = tags.filter(tag =>
    tag.name.toLowerCase().includes(deleteSearchQuery.toLowerCase())
  );

  // 获取当前选中的标签名称（用于tooltip）
  const selectedTagNamesTooltip = selectedTags.length > 0
    ? selectedTags.map(id => tags.find(t => t.id === id)?.name).filter(Boolean).join('、')
    : (mode === 'filter' ? '所有标签' : '选择标签');

  // 进入删除模式
  const enterDeleteMode = () => {
    setCurrentMode('delete');
  };

  // 返回选择模式
  const returnToSelectMode = () => {
    setCurrentMode('select');
    setDeleteSearchQuery('');
  };

  // 打开弹窗时初始化本地选中状态
  useEffect(() => {
    if (isModalOpen) {
      setLocalSelectedTags([...selectedTags]);
    }
  }, [isModalOpen, selectedTags]);

  // 处理点击外部关闭弹窗
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        setIsModalOpen(false);
        setSearchQuery('');
        setIsCreatingTag(false);
        setNewTagName('');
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
        setIsCreatingTag(false);
        setNewTagName('');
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
    if (isCreatingTag) {
      setTimeout(() => {
        createInputRef.current?.focus();
      }, 100);
    }
  }, [isCreatingTag]);

  // 当切换到删除模式时，自动聚焦搜索框
  useEffect(() => {
    if (currentMode === 'delete') {
      setTimeout(() => {
        deleteSearchInputRef.current?.focus();
      }, 100);
    }
  }, [currentMode]);

  // 处理标签选择（多选）
  const handleTagToggle = (tagId: string) => {
    setLocalSelectedTags(prev => {
      if (prev.includes(tagId)) {
        return prev.filter(id => id !== tagId);
      } else {
        return [...prev, tagId];
      }
    });
  };

  // 处理"所有标签"选择
  const handleSelectAllTags = () => {
    onTagsSelect([]);
    setIsModalOpen(false);
    setSearchQuery('');
    setIsCreatingTag(false);
    setNewTagName('');
    setShowDuplicateConfirm(false);
    setDeleteSearchQuery('');
    setCurrentMode('select');
  };

  // 处理确定按钮
  const handleConfirm = () => {
    onTagsSelect(localSelectedTags);
    setIsModalOpen(false);
    setSearchQuery('');
    setIsCreatingTag(false);
    setNewTagName('');
    setShowDuplicateConfirm(false);
    setDeleteSearchQuery('');
    setCurrentMode('select');
  };

  // 处理创建标签
  const handleCreateTag = async () => {
    if (!newTagName.trim()) {
      alert("标签名称不能为空");
      return;
    }

    // 检查标签名称是否重复（不区分大小写）
    const duplicateTag = tags.find(
      t => t.name.toLowerCase() === newTagName.trim().toLowerCase()
    );

    if (duplicateTag) {
      setShowDuplicateConfirm(true);
      return;
    }

    if (onCreateTag) {
      try {
        const result = await onCreateTag(newTagName.trim());
        // 如果返回了新创建的标签信息，自动选中并关闭弹窗
        if (result && result.id) {
          setLocalSelectedTags(prev => [...prev, result.id]);
          setIsCreatingTag(false);
          setNewTagName('');
          setShowDuplicateConfirm(false);
        } else {
          // 如果没有返回标签信息（降级处理），手动查找新创建的标签
          const newTag = tags.find(
            t => t.name.toLowerCase() === newTagName.trim().toLowerCase()
          );
          if (newTag) {
            setLocalSelectedTags(prev => [...prev, newTag.id]);
            setIsCreatingTag(false);
            setNewTagName('');
            setShowDuplicateConfirm(false);
          } else {
            // 如果都找不到，关闭弹窗并重置状态
            setIsCreatingTag(false);
            setNewTagName('');
            setShowDuplicateConfirm(false);
          }
        }
      } catch (error) {
        console.error("创建标签失败:", error);
        alert("创建标签失败，请稍后重试");
      }
    }
  };

  // 处理删除标签
  const handleDeleteTag = async (tagId: string) => {
    const tag = tags.find(t => t.id === tagId);
    if (!tag) return;

    const confirmed = confirm(`确定要删除标签"${tag.name}"吗？\n\n该标签会从所有网址上移除！`);
    if (!confirmed) return;

    try {
      setDeletingId(tagId);
      if (onDeleteTag) {
        await onDeleteTag(tagId);
      }
      returnToSelectMode();
      if (selectedTags.includes(tagId)) {
        onTagsSelect(selectedTags.filter(id => id !== tagId));
      }
    } catch (error) {
      console.error('删除标签失败:', error);
      alert('删除标签失败，请稍后重试');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className={`relative w-full ${className}`}>
      {/* 触发按钮 */}
      <button
        onClick={() => setIsModalOpen(true)}
        className="w-full h-9 px-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-amber-500 text-white text-sm flex items-center"
        style={{ backgroundColor: "#FFB617" }}
        title={selectedTagNamesTooltip}
      >
        <span className="truncate">
          {(() => {
            const AVAILABLE_WIDTH = 260; // 按钮可用宽度（估算值）
            const PLUS_TEXT_WIDTH = 24; // +N的宽度（约24px）
            const SEPARATOR_WIDTH = 8; // "、"的宽度（约8px）
            
            const tagNames: string[] = selectedTags
              .map(id => tags.find(t => t.id === id)?.name)
              .filter((name): name is string => Boolean(name));

            if (tagNames.length === 0) {
              return mode === 'filter' ? '所有标签' : '选择标签';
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
            
            if (totalWidth <= AVAILABLE_WIDTH) {
              return tagNames.join('、');
            }

            // 优化算法：按从短到长排序，确保标签完整展示，最大化利用空间
            // 创建带索引的标签列表
            const indexedTags = tagNames.map((name, index) => ({ 
              name, 
              index, 
              width: calculateTagWidth(name) 
            }));
            
            // 按宽度从短到长排序
            indexedTags.sort((a, b) => a.width - b.width);
            
            // 阶段1：贪心算法选择能完整展示的标签
            const selectedIndices: number[] = [];
            let currentWidth = 0;
            
            for (let i = 0; i < indexedTags.length; i++) {
              const tag = indexedTags[i];
              
              // 预留+ N的空间（只要还有剩余标签，就必须预留）
              const remainingAfterCurrent = indexedTags.length - i - 1;
              const needPlus = remainingAfterCurrent > 0;
              const plusWidth = needPlus ? SEPARATOR_WIDTH + PLUS_TEXT_WIDTH : 0;
              const separatorWidth = selectedIndices.length > 0 ? SEPARATOR_WIDTH : 0;
              
              // 计算添加当前标签后的总宽度（预留+N空间）
              const newWidth = currentWidth + tag.width + separatorWidth + plusWidth;
              
              // 判断是否能完整放下（必须完整放下，不能截断）
              if (newWidth <= AVAILABLE_WIDTH) {
                selectedIndices.push(tag.index);
                currentWidth += tag.width + separatorWidth;
              } else {
                // 放不下就停止，不要截断
                break;
              }
            }

            // 阶段2：智能替换 - 尝试用+N中的短标签替换已选中的长标签
            let unselectedTags = indexedTags.filter(tag => !selectedIndices.includes(tag.index));
            
            if (selectedIndices.length > 0 && unselectedTags.length > 0) {
              // 找到已选中最长的标签
              let maxSelectedIdx = -1;
              let maxSelectedWidth = 0;
              selectedIndices.forEach(idx => {
                const width = calculateTagWidth(tagNames[idx]);
                if (width > maxSelectedWidth) {
                  maxSelectedWidth = width;
                  maxSelectedIdx = idx;
                }
              });
              
              // 尝试用+N中最短的标签替换
              for (const tag of unselectedTags) {
                if (tag.width < maxSelectedWidth) {
                  // 计算替换后的宽度
                  const currentWidthWithoutMax = currentWidth - maxSelectedWidth;
                  const remainingAfterReplace = unselectedTags.length - 1; // 替换后剩余的标签数
                  const needPlusAfterReplace = remainingAfterReplace > 0;
                  const plusWidthAfterReplace = needPlusAfterReplace ? SEPARATOR_WIDTH + PLUS_TEXT_WIDTH : 0;
                  
                  if (currentWidthWithoutMax + tag.width + plusWidthAfterReplace <= AVAILABLE_WIDTH) {
                    // 替换
                    const idxToRemove = selectedIndices.indexOf(maxSelectedIdx);
                    selectedIndices[idxToRemove] = tag.index;
                    currentWidth = currentWidthWithoutMax + tag.width;
                    break;
                  }
                }
              }
              
              // 更新未选中标签列表
              unselectedTags = indexedTags.filter(tag => !selectedIndices.includes(tag.index));
            }

            // 阶段3：尝试追加更多标签（如果替换后节省了空间）
            // 循环尝试，直到无法添加更多标签为止
            let added = true;
            while (added && unselectedTags.length > 0) {
              added = false;
              for (const tag of unselectedTags) {
                if (!selectedIndices.includes(tag.index)) {
                  const separatorWidth = selectedIndices.length > 0 ? SEPARATOR_WIDTH : 0;
                  const remaining = unselectedTags.filter(t => !selectedIndices.includes(t.index) && t.index !== tag.index).length;
                  const needPlus = remaining > 0;
                  const plusWidth = needPlus ? SEPARATOR_WIDTH + PLUS_TEXT_WIDTH : 0;
                  
                  if (currentWidth + tag.width + separatorWidth + plusWidth <= AVAILABLE_WIDTH) {
                    selectedIndices.push(tag.index);
                    currentWidth += tag.width + separatorWidth;
                    added = true;
                    break; // 添加一个后跳出，重新计算
                  }
                }
              }
              // 更新未选中标签列表
              unselectedTags = indexedTags.filter(tag => !selectedIndices.includes(tag.index));
            }

            // 重新排序，保持原顺序
            selectedIndices.sort((a, b) => a - b);

            // 计算剩余数量
            const remainingCount = tagNames.length - selectedIndices.length;
            
            if (remainingCount === 0) {
              // 所有标签都能显示
              return selectedIndices.map(i => tagNames[i]).join('、');
            } else {
              // 显示选中的标签+、+N
              const visibleTags = selectedIndices.map(i => tagNames[i]);
              return (
                <span>
                  {visibleTags.join('、')}、<span className="text-red-600">+{remainingCount}</span>
                </span>
              );
            }
          })()}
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
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{mode === 'filter' ? '选择标签' : '查看全部标签'}</h3>
                    <button
                      onClick={() => {
                        setIsModalOpen(false);
                        setSearchQuery('');
                        setIsCreatingTag(false);
                        setNewTagName('');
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
                      placeholder="搜索标签..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* 标签网格 */}
                <div className="flex-1 overflow-y-auto p-4" style={{ scrollbarWidth: 'thin' }}>
                  {/* "所有标签"选项 - 仅在筛选模式下显示 */}
                  {mode === 'filter' && (
                    <button
                      onClick={handleSelectAllTags}
                      className={`w-full text-left px-4 py-3 rounded-lg mb-2 transition-all ${
                        selectedTags.length === 0
                          ? 'shadow-md'
                          : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white hover:bg-gray-200 dark:hover:bg-gray-600'
                      }`}
                      style={{ backgroundColor: selectedTags.length === 0 ? '#FFB617' : undefined, color: selectedTags.length === 0 ? 'white' : undefined }}
                    >
                      <div className="font-medium">所有标签</div>
                      <div className="text-sm opacity-75">{tags.reduce((sum, t) => sum + (t.bookmarksCount || 0), 0)} 个网址</div>
                    </button>
                  )}

                  {/* 标签网格 - 自适应flex布局 */}
                  <div className="flex flex-wrap gap-2">
                    {filteredTags.length === 0 ? (
                      <div className="w-full text-center py-8 text-gray-500 dark:text-gray-400">
                        没有找到匹配的标签
                      </div>
                    ) : (
                      filteredTags.map((tag) => {
                        const isSelected = localSelectedTags.includes(tag.id);
                        return (
                          <button
                            key={tag.id}
                            onClick={() => handleTagToggle(tag.id)}
                            className={`px-4 py-2 rounded-lg text-center transition-all border-2 min-w-[120px] ${
                              isSelected
                                ? 'shadow-md'
                                : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white hover:bg-gray-200 dark:hover:bg-gray-600 border-gray-300 dark:border-gray-500'
                            }`}
                            style={{ 
                              backgroundColor: isSelected ? '#FFB617' : undefined, 
                              color: isSelected ? 'white' : undefined,
                              borderColor: isSelected ? '#FFB617' : undefined 
                            }}
                            title={`${tag.name}: ${tag.bookmarksCount || 0} 个网址`}
                          >
                            <div className="font-medium">{tag.name}</div>
                            <div className="text-xs opacity-75 mt-0.5">{tag.bookmarksCount || 0} 个网址</div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* 弹窗底部 */}
                <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 rounded-b-xl">
                  {isCreatingTag ? (
                    // 创建标签输入框
                    <div className="space-y-3">
                      {showDuplicateConfirm ? (
                        // 重复确认
                        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
                          <p className="text-sm text-yellow-800 dark:text-yellow-200 mb-3">
                            标签名称 "{newTagName}" 已存在，是否使用现有标签？
                          </p>
                          <div className="flex gap-2">
                            <button
                              onClick={() => {
                                const duplicateTag = tags.find(
                                  t => t.name.toLowerCase() === newTagName.trim().toLowerCase()
                                );
                                if (duplicateTag && !localSelectedTags.includes(duplicateTag.id)) {
                                  setLocalSelectedTags(prev => [...prev, duplicateTag.id]);
                                }
                                setIsCreatingTag(false);
                                setNewTagName('');
                                setShowDuplicateConfirm(false);
                              }}
                              className="flex-1 px-4 py-2 bg-yellow-600 hover:bg-yellow-700 text-white rounded-lg transition-colors text-sm"
                            >
                              使用现有标签
                            </button>
                            <button
                              onClick={() => {
                                setShowDuplicateConfirm(false);
                                setNewTagName('');
                                setIsCreatingTag(false);
                              }}
                              className="flex-1 px-4 py-2 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-lg transition-colors text-sm"
                            >
                              取消
                            </button>
                          </div>
                        </div>
                      ) : (
                        // 正常创建标签UI
                        <div className="flex gap-2">
                          <input
                            ref={createInputRef}
                            type="text"
                            placeholder="输入标签名称..."
                            value={newTagName}
                            onChange={(e) => setNewTagName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleCreateTag();
                              } else if (e.key === 'Escape') {
                                setIsCreatingTag(false);
                                setNewTagName('');
                                setShowDuplicateConfirm(false);
                              }
                            }}
                            className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                            maxLength={50}
                          />
                          <button
                            onClick={handleCreateTag}
                            className="px-4 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg hover:from-blue-600 hover:to-indigo-700 transition-opacity font-medium text-sm"
                          >
                            创建
                          </button>
                          <button
                            onClick={() => {
                              setIsCreatingTag(false);
                              setNewTagName('');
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
                    <>
                      {/* 确定按钮 */}
                      <button
                        onClick={handleConfirm}
                        className="w-full h-10 px-4 rounded-lg font-medium transition-all mb-2"
                        style={{ backgroundColor: '#FFB617', color: 'white' }}
                      >
                        确定 ({localSelectedTags.length === 0 ? (mode === 'filter' ? '所有标签' : '未选择') : `${localSelectedTags.length}个标签`})
                      </button>
                      
                      {/* 创建新标签和删除标签按钮并排 */}
                      <div className="flex gap-2">
                        {onCreateTag && (
                          <button
                            onClick={() => {
                              setIsCreatingTag(true);
                              setShowDuplicateConfirm(false);
                            }}
                            className="flex-1 h-10 px-4 rounded-lg font-medium transition-all flex items-center justify-center gap-2 bg-gradient-to-r from-blue-500 to-indigo-600 text-white hover:from-blue-600 hover:to-indigo-700"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            创建新标签
                          </button>
                        )}
                        <button
                          onClick={enterDeleteMode}
                          className="flex-1 h-10 px-4 rounded-lg font-medium transition-all flex items-center justify-center gap-2 text-white hover:opacity-90"
                          style={{ backgroundColor: "#FFB617" }}
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          删除标签
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : (
              <>
                {/* 删除模式头部 */}
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">删除标签</h3>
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
                          setIsCreatingTag(false);
                          setNewTagName('');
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
                      placeholder="搜索标签..."
                      value={deleteSearchQuery}
                      onChange={(e) => setDeleteSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    />
                  </div>

                  {/* 提示信息 */}
                  <p className="mt-2 text-sm text-red-600 dark:text-red-400">
                    ⚠️ 删除标签会从所有网址上移除该标签，此操作不可恢复！
                  </p>
                </div>

                {/* 标签网格 */}
                <div className="flex-1 overflow-y-auto p-4" style={{ scrollbarWidth: 'thin' }}>
                  {filteredDeleteTags.length === 0 ? (
                    <div className="w-full text-center py-8 text-gray-500 dark:text-gray-400">
                      {tags.length === 0 ? '暂无标签' : '没有找到匹配的标签'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3">
                      {filteredDeleteTags.map((tag) => (
                        <div
                          key={tag.id}
                          className="flex items-center justify-between p-4 bg-gray-100 dark:bg-gray-700 rounded-lg border-2 border-gray-300 dark:border-gray-500 hover:border-red-400 dark:hover:border-red-500 transition-all"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-gray-900 dark:text-white truncate" title={tag.name}>
                              {tag.name}
                            </div>
                            <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                              {tag.bookmarksCount || 0} 个网址
                            </div>
                          </div>
                          <button
                            onClick={() => handleDeleteTag(tag.id)}
                            disabled={deletingId === tag.id}
                            className="ml-3 p-2 bg-red-500 hover:bg-red-600 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-white rounded-lg transition-colors flex-shrink-0"
                            title="删除标签"
                          >
                            {deletingId === tag.id ? (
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
