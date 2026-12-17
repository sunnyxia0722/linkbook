import { createSwaggerSpec } from 'next-swagger-doc'

export const getApiDocs = async () => {
  const spec = createSwaggerSpec({
    apiFolder: 'src/app/api',
    definition: {
      openapi: '3.0.0',
      info: {
        title: '我的收藏夹 API',
        version: '1.0.0',
        description: '网页收藏管理应用的 API 接口文档',
        contact: {
          name: 'API Support',
          email: 'support@example.com',
        },
      },
      servers: [
        {
          url: 'http://localhost:5000',
          description: '开发环境',
        },
        {
          url: 'https://your-domain.com',
          description: '生产环境',
        },
      ],
      components: {
        securitySchemes: {
          cookieAuth: {
            type: 'apiKey',
            in: 'cookie',
            name: 'user_id',
            description: '用户认证 Cookie',
          },
        },
        schemas: {
          User: {
            type: 'object',
            properties: {
              id: {
                type: 'string',
                description: '用户 ID',
              },
              nickname: {
                type: 'string',
                description: '昵称',
              },
              email: {
                type: 'string',
                format: 'email',
                description: '邮箱',
              },
              phone: {
                type: 'string',
                description: '手机号',
              },
              avatar: {
                type: 'string',
                description: '头像 Base64 或 URL',
              },
            },
          },
          Bookmark: {
            type: 'object',
            properties: {
              id: {
                type: 'string',
                description: '网址 ID',
              },
              userId: {
                type: 'string',
                description: '用户 ID',
              },
              url: {
                type: 'string',
                format: 'uri',
                description: '网址 URL',
              },
              title: {
                type: 'string',
                description: '标题',
              },
              subtitle: {
                type: 'string',
                description: '副标题',
              },
              remark: {
                type: 'string',
                description: '备注',
              },
              groupId: {
                type: 'string',
                description: '分组 ID',
              },
              serialNumber: {
                type: 'string',
                description: '序号（格式：a001, a002...）',
              },
              sortOrder: {
                type: 'number',
                description: '排序序号',
              },
            },
          },
          Group: {
            type: 'object',
            properties: {
              id: {
                type: 'string',
                description: '分组 ID',
              },
              userId: {
                type: 'string',
                description: '用户 ID',
              },
              name: {
                type: 'string',
                description: '分组名称',
              },
              color: {
                type: 'string',
                description: '分组颜色',
              },
            },
          },
          Tag: {
            type: 'object',
            properties: {
              id: {
                type: 'string',
                description: '标签 ID',
              },
              userId: {
                type: 'string',
                description: '用户 ID',
              },
              name: {
                type: 'string',
                description: '标签名称',
              },
              color: {
                type: 'string',
                description: '标签颜色',
              },
            },
          },
          Error: {
            type: 'object',
            properties: {
              success: {
                type: 'boolean',
                example: false,
              },
              error: {
                type: 'string',
                description: '错误信息',
              },
            },
          },
        },
      },
      security: [
        {
          cookieAuth: [],
        },
      ],
      tags: [
        {
          name: '认证',
          description: '用户认证相关接口',
        },
        {
          name: '网址',
          description: '网址管理相关接口',
        },
        {
          name: '分组',
          description: '分组管理相关接口',
        },
        {
          name: '标签',
          description: '标签管理相关接口',
        },
        {
          name: 'AI',
          description: 'AI 智能功能相关接口',
        },
        {
          name: '管理后台',
          description: '管理员相关接口',
        },
      ],
    },
  })

  return spec
}
