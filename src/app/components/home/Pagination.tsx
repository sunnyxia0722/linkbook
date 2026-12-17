interface PaginationProps {
  currentPage: number;
  totalPages: number;
  jumpToPage: string;
  onPageChange: (page: number) => void;
  onJumpToPageChange: (value: string) => void;
  onJump: () => void;
}

export function Pagination({
  currentPage,
  totalPages,
  jumpToPage,
  onPageChange,
  onJumpToPageChange,
  onJump,
}: PaginationProps) {
  // 移动端只显示当前页附近的页码
  const getPageNumbers = () => {
    const pages: number[] = [];
    const maxVisible = 3; // 移动端最多显示3个页码

    if (totalPages <= maxVisible) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    let start = Math.max(1, currentPage - 1);
    let end = Math.min(totalPages, start + maxVisible - 1);

    if (end - start < maxVisible - 1) {
      start = Math.max(1, end - maxVisible + 1);
    }

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }

    return pages;
  };

  return (
    <div className="mt-6 sm:mt-8 pt-4 sm:pt-6 border-t border-gray-100 dark:border-gray-700/50">
      {/* 移动端布局 */}
      <div className="sm:hidden">
        <div className="flex items-center justify-between bg-white dark:bg-gray-800 rounded-xl p-3 shadow-sm border border-gray-100 dark:border-gray-700">
          {/* 上一页 */}
          <button
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
            className="h-10 w-10 flex items-center justify-center rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          {/* 页码显示 */}
          <div className="flex items-center gap-1">
            {getPageNumbers().map(page => (
              <button
                key={page}
                onClick={() => onPageChange(page)}
                className={`h-10 min-w-[40px] px-3 text-sm font-semibold rounded-xl transition-all ${
                  currentPage === page
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'bg-gray-50 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
                }`}
              >
                {page}
              </button>
            ))}
            {totalPages > 3 && (
              <span className="text-sm text-gray-400 dark:text-gray-500 px-2">
                / {totalPages}
              </span>
            )}
          </div>

          {/* 下一页 */}
          <button
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage === totalPages}
            className="h-10 w-10 flex items-center justify-center rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        {/* 页码信息 */}
        <div className="mt-3 text-center">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            第 {currentPage} / {totalPages} 页
          </span>
        </div>
      </div>

      {/* PC端布局 */}
      <div className="hidden sm:flex flex-wrap justify-center items-center gap-2 sm:gap-3">
        {/* 上一页 */}
        <button
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage === 1}
          className="h-9 px-4 text-sm font-semibold text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
        >
          上一页
        </button>

        {/* 页码按钮 */}
        {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
          <button
            key={page}
            onClick={() => onPageChange(page)}
            className={`h-9 min-w-[40px] px-3 text-sm font-medium rounded-xl transition-all ${
              currentPage === page
                ? 'bg-blue-600 text-white shadow-md'
                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 hover:border-blue-300 dark:hover:border-blue-600'
            }`}
          >
            {page}
          </button>
        ))}

        {/* 下一页 */}
        <button
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage === totalPages}
          className="h-9 px-4 text-sm font-semibold text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
        >
          下一页
        </button>

        {/* 手动跳转输入框 */}
        <div className="flex items-center gap-2 ml-4">
          <span className="text-sm text-gray-500 dark:text-gray-400">跳转至</span>
          <input
            type="number"
            min="1"
            max={totalPages}
            value={jumpToPage}
            onChange={(e) => onJumpToPageChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onJump();
              }
            }}
            placeholder="页码"
            className="w-20 h-9 px-3 text-sm border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white transition-all"
          />
          <span className="text-sm text-gray-500 dark:text-gray-400">页</span>
          <button
            onClick={onJump}
            className="h-9 px-4 text-sm font-semibold bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={!jumpToPage || parseInt(jumpToPage) < 1 || parseInt(jumpToPage) > totalPages}
          >
            跳转
          </button>
        </div>
      </div>
    </div>
  );
}
