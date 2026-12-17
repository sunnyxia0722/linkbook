// 用户类型
export type User = {
  id: string;
  username: string;
  email?: string;
  avatar?: string;
  nickname?: string;
  phone?: string;
};

// 分组类型
export type Group = {
  id: string;
  userId: string;
  name: string;
  color?: string;
  sortOrder: number;
  bookmarksCount: number; // 网址数量统计
  createdAt: Date;
  updatedAt?: Date;
};

// 标签类型
export type Tag = {
  id: string;
  userId: string;
  name: string;
  color?: string;
  bookmarksCount: number; // 网址数量统计
  createdAt: Date;
};

// 书签类型
export type Bookmark = {
  id: string;
  userId: string;
  groupId?: string;
  url: string;
  title?: string;
  subtitle?: string;
  note?: string;
  iconUrl?: string;
  iconBase64?: string;
  favicon?: string;
  sortOrder: number;
  serialNumber?: string;
  createdAt: Date;
  updatedAt?: Date;
  tags: Tag[];
  group?: Group;
};

// 删除记录类型
export type DeleteRecord = {
  id: string;
  userId: string;
  deletionType: 'bookmark' | 'group' | 'tag';
  sourceName: string | null;
  bookmarks: Array<{
    id: string;
    url: string;
    title?: string;
    subtitle?: string;
    note?: string;
    groupId?: string | null;
    tags: Array<{ id: string; userId: string; name: string; color?: string | null }>;
    serialNumber?: string;
    groupName?: string | null;
  }>;
  deletedAt: string;
  createdAt: string;
};

// AI搜索建议类型
export type AISuggestion = {
  url: string;
  title: string;
  description?: string;
};

// 消息数据类型
export type MessageData = {
  title: string;
  message: string;
  type: 'success' | 'error' | 'info';
  code?: string;
};

// 排序方式类型
export type SortBy = 'serialNumber' | 'createdAt';
