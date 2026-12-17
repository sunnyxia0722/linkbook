import { describe, it, expect, beforeEach, jest } from '@jest/globals'
import { createMocks } from 'next-test-api-route-handler'
import handler from '@/app/api/bookmarks/route'

// Mock dependencies
jest.mock('@/lib/db.standalone', () => ({
  getDb: jest.fn(),
}))

jest.mock('@/storage/database/bookmarkManager', () => {
  const mockGetBookmarks = jest.fn()
  const mockCreateBookmark = jest.fn()
  const mockGetTotalCount = jest.fn()

  return {
    bookmarkManager: {
      getBookmarksByUserId: mockGetBookmarks,
      createBookmark: mockCreateBookmark,
      getTotalCount: mockGetTotalCount,
    },
  }
})

describe('/api/bookmarks', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GET', () => {
    it('should return bookmarks list', async () => {
      const { bookmarkManager } = require('@/storage/database/bookmarkManager')
      bookmarkManager.getBookmarksByUserId.mockResolvedValue([
        {
          id: 'bookmark-1',
          url: 'https://example.com',
          title: 'Example',
          subtitle: 'Example subtitle',
          serialNumber: 'a001',
        },
      ])
      bookmarkManager.getTotalCount.mockResolvedValue(1)

      const { req, res } = createMocks({
        method: 'GET',
        cookies: {
          user_id: 'user-1',
        },
        query: {
          page: '1',
          pageSize: '10',
        },
      })

      await handler(req, res)

      expect(res._getStatusCode()).toBe(200)
      const data = JSON.parse(res._getData())
      expect(data.success).toBe(true)
      expect(data.bookmarks).toHaveLength(1)
      expect(data.total).toBe(1)
    })

    it('should return 401 when user not authenticated', async () => {
      const { req, res } = createMocks({
        method: 'GET',
      })

      await handler(req, res)

      expect(res._getStatusCode()).toBe(401)
      const data = JSON.parse(res._getData())
      expect(data.success).toBe(false)
    })

    it('should filter by group id', async () => {
      const { bookmarkManager } = require('@/storage/database/bookmarkManager')
      bookmarkManager.getBookmarksByUserId.mockResolvedValue([
        {
          id: 'bookmark-1',
          groupId: 'group-1',
        },
      ])
      bookmarkManager.getTotalCount.mockResolvedValue(1)

      const { req, res } = createMocks({
        method: 'GET',
        cookies: {
          user_id: 'user-1',
        },
        query: {
          groupId: 'group-1',
          page: '1',
          pageSize: '10',
        },
      })

      await handler(req, res)

      expect(res._getStatusCode()).toBe(200)
      expect(bookmarkManager.getBookmarksByUserId).toHaveBeenCalledWith(
        'user-1',
        1,
        10,
        'group-1',
        undefined
      )
    })

    it('should filter by tag ids', async () => {
      const { bookmarkManager } = require('@/storage/database/bookmarkManager')
      bookmarkManager.getBookmarksByUserId.mockResolvedValue([
        {
          id: 'bookmark-1',
        },
      ])
      bookmarkManager.getTotalCount.mockResolvedValue(1)

      const { req, res } = createMocks({
        method: 'GET',
        cookies: {
          user_id: 'user-1',
        },
        query: {
          tagIds: 'tag-1,tag-2',
          page: '1',
          pageSize: '10',
        },
      })

      await handler(req, res)

      expect(res._getStatusCode()).toBe(200)
      expect(bookmarkManager.getBookmarksByUserId).toHaveBeenCalledWith(
        'user-1',
        1,
        10,
        undefined,
        ['tag-1', 'tag-2']
      )
    })
  })

  describe('POST', () => {
    it('should create a bookmark successfully', async () => {
      const { bookmarkManager } = require('@/storage/database/bookmarkManager')
      bookmarkManager.createBookmark.mockResolvedValue({
        id: 'bookmark-1',
        url: 'https://example.com',
        title: 'Example',
        subtitle: 'Example subtitle',
        serialNumber: 'a001',
      })

      const { req, res } = createMocks({
        method: 'POST',
        cookies: {
          user_id: 'user-1',
        },
        body: {
          url: 'https://example.com',
          title: 'Example',
          subtitle: 'Example subtitle',
          groupId: 'group-1',
          tagIds: ['tag-1', 'tag-2'],
        },
      })

      await handler(req, res)

      expect(res._getStatusCode()).toBe(200)
      const data = JSON.parse(res._getData())
      expect(data.success).toBe(true)
      expect(data.bookmark).toBeDefined()
    })

    it('should return 400 when URL is missing', async () => {
      const { req, res } = createMocks({
        method: 'POST',
        cookies: {
          user_id: 'user-1',
        },
        body: {
          title: 'Example',
        },
      })

      await handler(req, res)

      expect(res._getStatusCode()).toBe(400)
      const data = JSON.parse(res._getData())
      expect(data.success).toBe(false)
      expect(data.error).toContain('url')
    })

    it('should return 401 when user not authenticated', async () => {
      const { req, res } = createMocks({
        method: 'POST',
        body: {
          url: 'https://example.com',
        },
      })

      await handler(req, res)

      expect(res._getStatusCode()).toBe(401)
    })

    it('should auto-add https:// prefix to URL', async () => {
      const { bookmarkManager } = require('@/storage/database/bookmarkManager')
      bookmarkManager.createBookmark.mockResolvedValue({
        id: 'bookmark-1',
        url: 'https://example.com',
      })

      const { req, res } = createMocks({
        method: 'POST',
        cookies: {
          user_id: 'user-1',
        },
        body: {
          url: 'example.com',
          title: 'Example',
        },
      })

      await handler(req, res)

      expect(res._getStatusCode()).toBe(200)
      expect(bookmarkManager.createBookmark).toHaveBeenCalledWith(
        expect.objectContaining({
          url: 'https://example.com',
        })
      )
    })
  })
})
