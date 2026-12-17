import { describe, it, expect, beforeEach, jest } from '@jest/globals'
import { BookmarkManager } from '../bookmarkManager'

// Mock database
jest.mock('@/lib/db.standalone', () => ({
  getDb: jest.fn(),
}))

describe('BookmarkManager', () => {
  let bookmarkManager: BookmarkManager
  let mockDb: any

  beforeEach(() => {
    bookmarkManager = new BookmarkManager()

    // Mock database
    mockDb = {
      select: jest.fn().mockReturnThis(),
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      offset: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      values: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      delete: jest.fn().mockReturnThis(),
      execute: jest.fn(),
      returning: jest.fn().mockReturnThis(),
    }

    const { getDb } = require('@/lib/db.standalone')
    getDb.mockResolvedValue(mockDb)
  })

  describe('generateNextSerialNumber', () => {
    it('should generate a001 when no bookmarks exist', async () => {
      mockDb.execute.mockResolvedValue([])

      const serialNumber = await bookmarkManager.generateNextSerialNumber('user-1')
      expect(serialNumber).toBe('a001')
    })

    it('should find the first gap in serial numbers', async () => {
      mockDb.execute.mockResolvedValue([
        { serialNumber: 'a001' },
        { serialNumber: 'a002' },
        { serialNumber: 'a004' },
      ])

      const serialNumber = await bookmarkManager.generateNextSerialNumber('user-1')
      expect(serialNumber).toBe('a003')
    })

    it('should increment to next number when no gaps', async () => {
      mockDb.execute.mockResolvedValue([
        { serialNumber: 'a001' },
        { serialNumber: 'a002' },
        { serialNumber: 'a003' },
      ])

      const serialNumber = await bookmarkManager.generateNextSerialNumber('user-1')
      expect(serialNumber).toBe('a004')
    })
  })

  describe('createBookmark', () => {
    it('should create a bookmark successfully', async () => {
      const bookmarkData = {
        userId: 'user-1',
        url: 'https://example.com',
        title: 'Example',
        subtitle: 'Example subtitle',
        groupId: 'group-1',
      }

      mockDb.execute.mockResolvedValue([{
        id: 'bookmark-1',
        serialNumber: 'a001',
        ...bookmarkData,
        createdAt: new Date(),
        updatedAt: new Date(),
      }])

      const bookmark = await bookmarkManager.createBookmark(bookmarkData)

      expect(bookmark).toBeDefined()
      expect(bookmark.url).toBe('https://example.com')
      expect(bookmark.title).toBe('Example')
      expect(mockDb.insert).toHaveBeenCalled()
    })

    it('should throw error when creating bookmark with invalid URL', async () => {
      const bookmarkData = {
        userId: 'user-1',
        url: 'invalid-url',
        title: 'Example',
      }

      await expect(bookmarkManager.createBookmark(bookmarkData))
        .rejects
        .toThrow()
    })
  })

  describe('getBookmarksByUserId', () => {
    it('should return user bookmarks with pagination', async () => {
      mockDb.execute.mockResolvedValue([
        { id: 'bookmark-1', title: 'Example 1' },
        { id: 'bookmark-2', title: 'Example 2' },
      ])

      const bookmarks = await bookmarkManager.getBookmarksByUserId(
        'user-1',
        1,
        10
      )

      expect(bookmarks).toHaveLength(2)
      expect(mockDb.limit).toHaveBeenCalledWith(10)
      expect(mockDb.offset).toHaveBeenCalledWith(0)
    })

    it('should filter by group when groupId is provided', async () => {
      mockDb.execute.mockResolvedValue([
        { id: 'bookmark-1', title: 'Example', groupId: 'group-1' },
      ])

      const bookmarks = await bookmarkManager.getBookmarksByUserId(
        'user-1',
        1,
        10,
        'group-1'
      )

      expect(bookmarks).toHaveLength(1)
    })

    it('should filter by tags when tagIds are provided', async () => {
      mockDb.execute.mockResolvedValue([
        { id: 'bookmark-1', title: 'Example' },
      ])

      const bookmarks = await bookmarkManager.getBookmarksByUserId(
        'user-1',
        1,
        10,
        undefined,
        ['tag-1', 'tag-2']
      )

      expect(bookmarks).toHaveLength(1)
    })
  })

  describe('getBookmarkByUrl', () => {
    it('should return bookmark when URL matches', async () => {
      mockDb.execute.mockResolvedValue([
        {
          id: 'bookmark-1',
          url: 'https://example.com',
          title: 'Example',
          serialNumber: 'a015',
        },
      ])

      const bookmark = await bookmarkManager.getBookmarkByUrl('user-1', 'https://example.com')

      expect(bookmark).toBeDefined()
      expect(bookmark?.url).toBe('https://example.com')
      expect(bookmark?.serialNumber).toBe('a015')
    })

    it('should return null when URL not found', async () => {
      mockDb.execute.mockResolvedValue([])

      const bookmark = await bookmarkManager.getBookmarkByUrl('user-1', 'https://example.com')

      expect(bookmark).toBeNull()
    })
  })

  describe('updateBookmark', () => {
    it('should update bookmark successfully', async () => {
      mockDb.execute.mockResolvedValue([{
        id: 'bookmark-1',
        title: 'Updated Title',
        subtitle: 'Updated subtitle',
      }])

      const updated = await bookmarkManager.updateBookmark('bookmark-1', {
        title: 'Updated Title',
        subtitle: 'Updated subtitle',
      })

      expect(updated).toBeDefined()
      expect(updated?.title).toBe('Updated Title')
      expect(mockDb.update).toHaveBeenCalled()
    })

    it('should return null when bookmark not found', async () => {
      mockDb.execute.mockResolvedValue([])

      const updated = await bookmarkManager.updateBookmark('non-existent', {
        title: 'Updated Title',
      })

      expect(updated).toBeNull()
    })
  })

  describe('deleteBookmark', () => {
    it('should delete bookmark successfully', async () => {
      mockDb.execute.mockResolvedValue(1)

      await bookmarkManager.deleteBookmark('bookmark-1')

      expect(mockDb.delete).toHaveBeenCalled()
    })

    it('should return 0 when bookmark not found', async () => {
      mockDb.execute.mockResolvedValue(0)

      const result = await bookmarkManager.deleteBookmark('non-existent')

      expect(result).toBe(0)
    })
  })
})
