import { describe, it, expect, beforeEach, jest } from '@jest/globals'
import { TagManager } from '../tagManager'

// Mock database
jest.mock('@/lib/db.standalone', () => ({
  getDb: jest.fn(),
}))

describe('TagManager', () => {
  let tagManager: TagManager
  let mockDb: any

  beforeEach(() => {
    tagManager = new TagManager()

    // Mock database
    mockDb = {
      select: jest.fn().mockReturnThis(),
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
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

  describe('createTag', () => {
    it('should create a tag successfully', async () => {
      const tagData = {
        userId: 'user-1',
        name: 'JavaScript',
        color: '#FFB617',
      }

      mockDb.execute.mockResolvedValue([{
        id: 'tag-1',
        ...tagData,
        createdAt: new Date(),
        updatedAt: new Date(),
      }])

      const tag = await tagManager.createTag(tagData)

      expect(tag).toBeDefined()
      expect(tag.name).toBe('JavaScript')
      expect(tag.color).toBe('#FFB617')
      expect(mockDb.insert).toHaveBeenCalled()
    })

    it('should throw error when creating tag with empty name', async () => {
      const tagData = {
        userId: 'user-1',
        name: '',
        color: '#FFB617',
      }

      await expect(tagManager.createTag(tagData))
        .rejects
        .toThrow()
    })
  })

  describe('getTagsByUserId', () => {
    it('should return user tags', async () => {
      mockDb.execute.mockResolvedValue([
        { id: 'tag-1', name: 'JavaScript', color: '#FFB617' },
        { id: 'tag-2', name: 'TypeScript', color: '#3178C6' },
      ])

      const tags = await tagManager.getTagsByUserId('user-1')

      expect(tags).toHaveLength(2)
      expect(tags[0].name).toBe('JavaScript')
      expect(tags[1].name).toBe('TypeScript')
    })

    it('should return empty array when user has no tags', async () => {
      mockDb.execute.mockResolvedValue([])

      const tags = await tagManager.getTagsByUserId('user-1')

      expect(tags).toHaveLength(0)
    })
  })

  describe('getTagByName', () => {
    it('should return tag when name matches', async () => {
      mockDb.execute.mockResolvedValue([{
        id: 'tag-1',
        name: 'JavaScript',
        color: '#FFB617',
      }])

      const tag = await tagManager.getTagByName('user-1', 'JavaScript')

      expect(tag).toBeDefined()
      expect(tag?.name).toBe('JavaScript')
    })

    it('should return null when tag not found', async () => {
      mockDb.execute.mockResolvedValue([])

      const tag = await tagManager.getTagByName('user-1', 'NonExistent')

      expect(tag).toBeNull()
    })
  })

  describe('updateTag', () => {
    it('should update tag successfully', async () => {
      mockDb.execute.mockResolvedValue([{
        id: 'tag-1',
        name: 'Updated Name',
        color: '#3178C6',
      }])

      const updated = await tagManager.updateTag('tag-1', {
        name: 'Updated Name',
        color: '#3178C6',
      })

      expect(updated).toBeDefined()
      expect(updated?.name).toBe('Updated Name')
      expect(mockDb.update).toHaveBeenCalled()
    })
  })

  describe('deleteTag', () => {
    it('should delete tag successfully', async () => {
      mockDb.execute.mockResolvedValue(1)

      await tagManager.deleteTag('tag-1')

      expect(mockDb.delete).toHaveBeenCalled()
    })
  })

  describe('getTagCount', () => {
    it('should return bookmark count for tag', async () => {
      mockDb.execute.mockResolvedValue([{ count: 5 }])

      const count = await tagManager.getTagCount('tag-1')

      expect(count).toBe(5)
    })
  })
})
