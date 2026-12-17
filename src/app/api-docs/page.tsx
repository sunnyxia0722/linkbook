import SwaggerUI from 'swagger-ui-react'
import 'swagger-ui-react/swagger-ui.css'
import { getApiDocs } from '@/lib/swagger-config'

export default async function ApiDocsPage() {
  const spec = await getApiDocs()

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            API 文档
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            我的收藏夹应用 API 接口文档
          </p>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
          <SwaggerUI spec={spec} />
        </div>
      </div>
    </div>
  )
}
