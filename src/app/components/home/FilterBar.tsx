import { Group, Tag, SortBy } from './types';
import { GroupSelector } from './GroupSelector';
import { TagSelector } from './TagSelector';

interface FilterBarProps {
  groups: Group[];
  tags: Tag[];
  selectedGroup: string | null;
  selectedTags: string[];
  sortBy: SortBy;
  viewMode?: 'grid' | 'list';
  onAddClick: () => void;
  onExportClick: () => void;
  onGroupSelect: (groupId: string | null) => void;
  onTagsSelect: (tagIds: string[]) => void;
  onSortByChange: (sortBy: SortBy) => void;
  onViewModeChange?: (viewMode: 'grid' | 'list') => void;
  onDeleteGroupClick: () => void;
  onDeleteTagClick: () => void;
  onDeleteGroup: (groupId: string) => Promise<void>;
  onDeleteTag: (tagId: string) => Promise<void>;
  onCreateGroup?: (name: string) => Promise<{ id: string; name: string } | void>;
  onCreateTag?: (name: string) => Promise<{ id: string; name: string } | void>;
  onRestoreClick?: () => void;
  deleteRecordsCount?: number;
}

export function FilterBar({
  groups,
  tags,
  selectedGroup,
  selectedTags,
  sortBy,
  viewMode,
  onAddClick,
  onExportClick,
  onGroupSelect,
  onTagsSelect,
  onSortByChange,
  onViewModeChange,
  onDeleteGroupClick,
  onDeleteTagClick,
  onDeleteGroup,
  onDeleteTag,
  onCreateGroup,
  onCreateTag,
  onRestoreClick,
  deleteRecordsCount = 0,
}: FilterBarProps) {
  return (
    <div className="mb-4 sm:mb-6">
      {/* PC端布局 - 按照3等分设计，占满100%宽度 */}
      <div className="hidden sm:block w-full px-1">
        <div className="pb-2">
          {/* 第一行：添加网址 | 导出网址 | 分组整体（3列等分） */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4 mb-3">
            {/* 第1列：添加网址 */}
            <button
              onClick={onAddClick}
              className="h-9 px-4 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl font-medium transition-all flex items-center justify-center gap-2 shadow-sm hover:shadow-md"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span className="text-sm">添加网址</span>
            </button>

            {/* 第2列：导出网址 */}
            <button
              onClick={onExportClick}
              className="h-9 px-4 rounded-xl hover:opacity-90 transition-all flex items-center justify-center gap-2 text-white shadow-sm"
              style={{ backgroundColor: '#1D6F42' }}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span className="text-sm">导出网址</span>
            </button>

            {/* 第3列：分组图标 + 所有分组选择器（作为一个整体） */}
            <div className="flex items-center h-full">
              <div className="w-9 h-9 flex items-center justify-center flex-shrink-0 border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800">
                <img src="/assets/fz.png" alt="" className="w-7 h-7 object-contain" />
              </div>
              <GroupSelector
                groups={groups}
                selectedGroup={selectedGroup}
                onGroupSelect={onGroupSelect}
                onCreateGroup={onCreateGroup}
                onDeleteGroup={onDeleteGroup}
                className="flex-1 ml-3"
              />
            </div>
          </div>

          {/* 第二行：排序 | 恢复数据 | 标签整体（3列等分） */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {/* 第1列：排序 */}
            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value as SortBy)}
              className="h-9 px-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500/50 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm"
            >
              <option value="serialNumber">按序号排序</option>
              <option value="createdAt">按添加时间排序</option>
            </select>

            {/* 第2列：恢复数据 */}
            {onRestoreClick && (
              <button
                onClick={onRestoreClick}
                className="relative h-9 px-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl transition-colors flex items-center justify-center gap-2 shadow-md hover:shadow-lg"
              >
                <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span className="text-sm whitespace-nowrap">恢复数据</span>
                {deleteRecordsCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center shadow-md animate-pulse">
                    {deleteRecordsCount}
                  </span>
                )}
              </button>
            )}

            {/* 第3列：标签图标 + 所有标签选择器（作为一个整体） */}
            <div className="flex items-center h-full">
              <div className="w-9 h-9 flex items-center justify-center flex-shrink-0 border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800">
                <img src="/assets/bq9a0.jpg" alt="" className="w-7 h-7 object-contain" />
              </div>
              <TagSelector
                tags={tags}
                selectedTags={selectedTags}
                onTagsSelect={onTagsSelect}
                onCreateTag={onCreateTag}
                onDeleteTag={onDeleteTag}
                className="flex-1 ml-3"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 移动端布局 - 四行紧凑设计 */}
      <div className="sm:hidden space-y-2">
        {/* 第一行：添加网址 + 导出网址 */}
        <div className="flex gap-2">
          <button
            onClick={onAddClick}
            className="flex-1 h-10 px-3 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl font-medium transition-all flex items-center justify-center gap-2 shadow-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            <span className="text-xs font-medium">添加网址</span>
          </button>
          <button
            onClick={onExportClick}
            className="flex-1 h-10 px-3 rounded-xl hover:opacity-90 transition-all flex items-center justify-center gap-2 text-white shadow-sm"
            style={{ backgroundColor: '#1D6F42' }}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span className="text-xs font-medium">导出网址</span>
          </button>
        </div>

        {/* 第二行：排序选择 + 恢复数据按钮 */}
        <div className="flex gap-2">
          <select
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value as SortBy)}
            className="flex-1 h-10 px-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500/50 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-xs"
          >
            <option value="serialNumber">按序号排序</option>
            <option value="createdAt">按添加时间排序</option>
          </select>

          {onRestoreClick && (
            <button
              onClick={onRestoreClick}
              className="flex-1 relative h-10 px-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl transition-colors flex items-center justify-center gap-2 shadow-md hover:shadow-lg"
            >
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span className="text-xs whitespace-nowrap">恢复数据</span>
              {deleteRecordsCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center shadow-md animate-pulse">
                  {deleteRecordsCount}
                </span>
              )}
            </button>
          )}
        </div>

        {/* 第三行：分组图标 + 所有分组 + 标签图标 + 所有标签（4等分） */}
        <div className="flex gap-1">
          {/* 分组部分 */}
          <div className="flex items-center gap-1 flex-1">
            <div className="w-8 h-8 flex items-center justify-center flex-shrink-0 border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800">
              <img src="/assets/fz.png" alt="" className="w-6 h-6 object-contain" />
            </div>
            <div className="flex-1 min-w-0">
              <GroupSelector
                groups={groups}
                selectedGroup={selectedGroup}
                onGroupSelect={onGroupSelect}
                onCreateGroup={onCreateGroup}
                onDeleteGroup={onDeleteGroup}
              />
            </div>
          </div>

          {/* 标签部分 */}
          <div className="flex items-center gap-1 flex-1">
            <div className="w-8 h-8 flex items-center justify-center flex-shrink-0 border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800">
              <img src="/assets/bq9a0.jpg" alt="" className="w-6 h-6 object-contain" />
            </div>
            <div className="flex-1 min-w-0">
              <TagSelector
                tags={tags}
                selectedTags={selectedTags}
                onTagsSelect={onTagsSelect}
                onCreateTag={onCreateTag}
                onDeleteTag={onDeleteTag}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
