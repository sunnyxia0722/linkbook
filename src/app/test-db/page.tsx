"use client";

import { useState } from "react";

export default function TestDatabasePage() {
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const testConnection = async () => {
    setLoading(true);
    setStatus(null);
    try {
      const response = await fetch("/api/test-db");
      const data = await response.json();
      setStatus(data);
    } catch (error) {
      setStatus({ error: "请求失败: " + String(error) });
    } finally {
      setLoading(false);
    }
  };

  const migrateDatabase = async () => {
    setLoading(true);
    setStatus(null);
    try {
      const response = await fetch("/api/migrate-user-fields", {
        method: "POST",
      });
      const data = await response.json();
      setStatus(data);
    } catch (error) {
      setStatus({ error: "迁移失败: " + String(error) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold mb-6 text-gray-900 dark:text-white">
          数据库测试页面
        </h1>

        <div className="space-y-4 mb-8">
          <button
            onClick={testConnection}
            disabled={loading}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "测试中..." : "测试数据库连接"}
          </button>

          <button
            onClick={migrateDatabase}
            disabled={loading}
            className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
          >
            {loading ? "迁移中..." : "执行数据库迁移"}
          </button>
        </div>

        {status && (
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-lg">
            <h2 className="text-xl font-semibold mb-4 text-gray-900 dark:text-white">
              结果
            </h2>
            <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded overflow-auto text-sm">
              {JSON.stringify(status, null, 2)}
            </pre>
          </div>
        )}

        <div className="mt-8 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-2 text-yellow-800 dark:text-yellow-200">
            使用说明
          </h3>
          <ol className="list-decimal list-inside space-y-2 text-yellow-700 dark:text-yellow-300">
            <li>首先点击"测试数据库连接"检查数据库是否正常</li>
            <li>如果提示缺少字段，点击"执行数据库迁移"</li>
            <li>迁移完成后，返回登录页面重试</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
