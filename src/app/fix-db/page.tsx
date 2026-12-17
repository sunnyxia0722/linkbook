"use client";

import { useState } from "react";

export default function FixDatabasePage() {
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const fixDatabase = async () => {
    setLoading(true);
    setStatus(null);
    try {
      const response = await fetch("/api/migrate-fix-deviceid", {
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

  const checkDatabase = async () => {
    setLoading(true);
    setStatus(null);
    try {
      const response = await fetch("/api/test-db");
      const data = await response.json();
      setStatus(data);
    } catch (error) {
      setStatus({ error: "检查失败: " + String(error) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold mb-6 text-gray-900 dark:text-white">
          数据库修复工具
        </h1>

        <div className="space-y-4 mb-8">
          <button
            onClick={checkDatabase}
            disabled={loading}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 mr-4"
          >
            {loading ? "检查中..." : "检查数据库状态"}
          </button>

          <button
            onClick={fixDatabase}
            disabled={loading}
            className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
          >
            {loading ? "修复中..." : "修复 device_id 字段"}
          </button>
        </div>

        {status && (
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-lg">
            <h2 className="text-xl font-semibold mb-4 text-gray-900 dark:text-white">
              执行结果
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
            <li>点击"检查数据库状态"查看当前数据库情况</li>
            <li>如果 device_id 的 is_nullable 为 "NO"，点击"修复 device_id 字段"</li>
            <li>修复完成后，返回首页进行部署</li>
          </ol>
        </div>

        <div className="mt-4">
          <a
            href="/"
            className="text-blue-600 dark:text-blue-400 hover:underline"
          >
            ← 返回首页
          </a>
        </div>
      </div>
    </div>
  );
}
