import { describe, it, expect, beforeEach, jest } from '@jest/globals'
import { createMocks } from 'next-test-api-route-handler'
import handler from '@/app/api/auth/login/route'

// Mock dependencies
jest.mock('bcryptjs', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}))

jest.mock('@/lib/db.standalone', () => ({
  getDb: jest.fn(),
}))

jest.mock('@/storage/database/userManager', () => {
  const mockGetUserByPhone = jest.fn()
  const mockGetUserByEmail = jest.fn()
  const mockGetUserByNickname = jest.fn()
  const mockUpdateUserPassword = jest.fn()

  return {
    userManager: {
      getUserByPhone: mockGetUserByPhone,
      getUserByEmail: mockGetUserByEmail,
      getUserByNickname: mockGetUserByNickname,
      updateUserPassword: mockUpdateUserPassword,
    },
  }
})

describe('/api/auth/login', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('should login successfully with phone', async () => {
    const { userManager } = require('@/storage/database/userManager')
    const { compare } = require('bcryptjs')

    userManager.getUserByPhone.mockResolvedValue({
      id: 'user-1',
      phone: '13800138000',
      password: '$2a$10$hashedpassword',
      nickname: 'Test User',
    })

    compare.mockResolvedValue(true)

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        account: '13800138000',
        password: 'password123',
      },
    })

    await handler(req, res)

    expect(res._getStatusCode()).toBe(200)
    const data = JSON.parse(res._getData())
    expect(data.success).toBe(true)
    expect(data.user).toBeDefined()
    expect(data.user.id).toBe('user-1')
    expect(res._getHeaders()['set-cookie']).toBeDefined()
  })

  it('should login successfully with email', async () => {
    const { userManager } = require('@/storage/database/userManager')
    const { compare } = require('bcryptjs')

    userManager.getUserByEmail.mockResolvedValue({
      id: 'user-1',
      email: 'test@example.com',
      password: '$2a$10$hashedpassword',
      nickname: 'Test User',
    })

    compare.mockResolvedValue(true)

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        account: 'test@example.com',
        password: 'password123',
      },
    })

    await handler(req, res)

    expect(res._getStatusCode()).toBe(200)
    const data = JSON.parse(res._getData())
    expect(data.success).toBe(true)
  })

  it('should login successfully with nickname', async () => {
    const { userManager } = require('@/storage/database/userManager')
    const { compare } = require('bcryptjs')

    userManager.getUserByNickname.mockResolvedValue({
      id: 'user-1',
      nickname: 'TestUser',
      password: '$2a$10$hashedpassword',
    })

    compare.mockResolvedValue(true)

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        account: 'TestUser',
        password: 'password123',
      },
    })

    await handler(req, res)

    expect(res._getStatusCode()).toBe(200)
    const data = JSON.parse(res._getData())
    expect(data.success).toBe(true)
  })

  it('should return 400 when account is missing', async () => {
    const { req, res } = createMocks({
      method: 'POST',
      body: {
        password: 'password123',
      },
    })

    await handler(req, res)

    expect(res._getStatusCode()).toBe(400)
    const data = JSON.parse(res._getData())
    expect(data.success).toBe(false)
    expect(data.error).toContain('account')
  })

  it('should return 400 when password is missing', async () => {
    const { req, res } = createMocks({
      method: 'POST',
      body: {
        account: 'test@example.com',
      },
    })

    await handler(req, res)

    expect(res._getStatusCode()).toBe(400)
    const data = JSON.parse(res._getData())
    expect(data.success).toBe(false)
    expect(data.error).toContain('password')
  })

  it('should return 401 when user not found', async () => {
    const { userManager } = require('@/storage/database/userManager')

    userManager.getUserByPhone.mockResolvedValue(null)
    userManager.getUserByEmail.mockResolvedValue(null)
    userManager.getUserByNickname.mockResolvedValue(null)

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        account: 'nonexistent@example.com',
        password: 'password123',
      },
    })

    await handler(req, res)

    expect(res._getStatusCode()).toBe(401)
    const data = JSON.parse(res._getData())
    expect(data.success).toBe(false)
    expect(data.error).toContain('账号或密码错误')
  })

  it('should return 401 when password is wrong', async () => {
    const { userManager } = require('@/storage/database/userManager')
    const { compare } = require('bcryptjs')

    userManager.getUserByEmail.mockResolvedValue({
      id: 'user-1',
      email: 'test@example.com',
      password: '$2a$10$hashedpassword',
    })

    compare.mockResolvedValue(false)

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        account: 'test@example.com',
        password: 'wrongpassword',
      },
    })

    await handler(req, res)

    expect(res._getStatusCode()).toBe(401)
    const data = JSON.parse(res._getData())
    expect(data.success).toBe(false)
    expect(data.error).toContain('账号或密码错误')
  })

  it('should upgrade plaintext password to bcrypt', async () => {
    const { userManager } = require('@/storage/database/userManager')
    const { compare, hash } = require('bcryptjs')

    userManager.getUserByEmail.mockResolvedValue({
      id: 'user-1',
      email: 'test@example.com',
      password: 'plaintext', // 不加密的密码
    })

    compare.mockResolvedValue(false) // bcrypt 验证失败
    userManager.updateUserPassword.mockResolvedValue(true)

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        account: 'test@example.com',
        password: 'plaintext',
      },
    })

    await handler(req, res)

    // 应该能登录成功
    expect(res._getStatusCode()).toBe(200)
    // 应该尝试升级密码
    expect(userManager.updateUserPassword).toHaveBeenCalled()
  })
})
