import { describe, it, expect, beforeEach, jest } from '@jest/globals'
import { GroupManager } from '../groupManager'

// Mock database
jest.mock('@/lib/db.standalone', () => ({
  getDb: jest.fn(),
}))

describe('GroupManager', () => {
  let groupManager: GroupManager
  let mockDb: any

  beforeEach(() => {
    groupManager = new GroupManager()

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

  describe('createGroup', () => {
    it('should create a group successfully', async () => {
      const groupData = {
        userId: 'user-1',
        name: '前端开发',
        color: '#3B82F6',
      }

      mockDb.execute.mockResolvedValue([{
        id: 'group-1',
        ...groupData,
        createdAt: new Date(),
        updatedAt: new Date(),
      }])

      const group = await groupManager.createGroup(groupData)

      expect(group).toBeDefined()
      expect(group.name).toBe('前端开发')
      expect(group.color).toBe('#3B82F6')
      expect(mockDb.insert).toHaveBeenCalled()
    })

    it('should throw error when creating group with empty name', async () => {
      const groupData = {
        userId: 'user-1',
        name: '',
        color: '#3B82F6',
      }

      await expect(groupManager.createGroup(groupData))
        .rejects
        .toThrow()
    })
  })

  describe('getGroupsByUserId', () => {
    it('should return user groups', async () => {
      mockDb.execute.mockResolvedValue([
        { id: 'group-1', name: '前端开发', color: '#3B82F6' },
        { id: 'group-2', name: '后端开发', color: '#10B981' },
      ])

      const groups = await groupManager.getGroupsByUserId('user-1')

      expect(groups).toHaveLength(2)
      expect(groups[0].name).toBe('前端开发')
      expect(groups[1].name).toBe('后端开发')
    })

    it('should return empty array when user has no groups', async () => {
      mockDb.execute.mockResolvedValue([])

      const groups = await groupManager.getGroupsByUserId('user-1')

      expect(groups).toHaveLength(0)
    })
  })

  describe('getGroupByName', () => {
    it('should return group when name matches', async () => {
      mockDb.execute.mockResolvedValue([{
        id: 'group-1',
        name: '前端开发',
        color: '#3B82F6',
      }])

      const group = await groupManager.getGroupByName('user-1', '前端开发')

      expect(group).toBeDefined()
      expect(group?.name).toBe('前端开发')
    })

    it('should return null when group not found', async () => {
      mockDb.execute.mockResolvedValue([])

      const group = await groupManager.getGroupByName('user-1', 'NonExistent')

      expect(group).toBeNull()
    })
  })

  describe('updateGroup', () => {
    it('should update group successfully', async () => {
      mockDb.execute.mockResolvedValue([{
        id: 'group-1',
        name: 'Updated Name',
        color: '#10B981',
      }])

      const updated = await groupManager.updateGroup('group-1', {
        name: 'Updated Name',
        color: '#10B981',
      })

      expect(updated).toBeDefined()
      expect(updated?.name).toBe('Updated Name')
      expect(mockDb.update).toHaveBeenCalled()
    })
  })

  describe('deleteGroup', () => {
    it('should delete group successfully', async () => {
      mockDb.execute.mockResolvedValue(1)

      await groupManager.deleteGroup('group-1')

      expect(mockDb.delete).toHaveBeenCalled()
    })
  })

  describe('getGroupCount', () => {
    it('should return bookmark count for group', async () => {
      mockDb.execute.mockResolvedValue([{ count: 10 }])

      const count = await groupManager.getGroupCount('group-1')

      expect(count).toBe(10)
    })
  })
})
