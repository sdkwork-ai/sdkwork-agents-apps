import { useEffect, useState } from 'react';

/**
 * Local copy bundle for the Expert featured curation page.
 *
 * The block is mounted by several hosts, so it carries its own English and
 * Chinese copy instead of depending on host-specific translation keys. The
 * language follows the host document language (`<html lang>`), which both the
 * Cloud Router admin shell and the Agents shell keep in sync with their i18n
 * instance.
 */
const en = {
  eyebrow: 'AI Foundation · Expert',
  title: 'Featured curation',
  description:
    'Curate the expert catalog’s featured shelves. A single placement shows one expert, a collection shows an ordered set; both are read by the market through the same shelf contract.',
  actions: {
    newShelf: 'New shelf',
    refresh: 'Refresh',
  },
  kind: {
    item: 'Single item',
    collection: 'Collection',
  },
  visibility: {
    private: 'Private',
    organization: 'Organization',
    tenant: 'Tenant',
    public: 'Public',
  },
  table: {
    shelf: 'Shelf',
    kind: 'Type',
    members: 'Members',
    visibility: 'Visibility',
    order: 'Order',
    actions: 'Actions',
    edit: 'Edit',
    delete: 'Delete',
    loading: 'Loading featured shelves…',
    empty: 'No featured shelves yet',
    emptyHint: 'Create the first shelf to place experts in the market.',
    memberCount: (count: number) => (count === 1 ? '1 member' : `${count} members`),
  },
  drawer: {
    createTitle: 'New featured shelf',
    editTitle: (title: string) => `Edit featured shelf ${title}`,
    code: 'Shelf code',
    codeHint: 'Stable handle stored as a collection code; it must start with `collection-`.',
    kind: 'Presentation',
    kindHint:
      'A single item shows one expert. A collection shows an ordered list that opens its members.',
    title: 'Title',
    description: 'Description',
    artwork: 'Cover',
    artworkHint: 'Artwork reference or URL the market maps to the shelf illustration.',
    sortOrder: 'Sort order',
    visibility: 'Visible scope',
    roles: 'Visible roles',
    members: 'Members',
    membersHint:
      'Members are experts selected from the catalog. The order below is the curation order.',
    noMembers: 'No members selected yet.',
    candidates: 'Expert candidates',
    candidateSearch: 'Search experts',
    candidateSearchPlaceholder: 'name, slug or division',
    noCandidates: 'No expert matches the search.',
    add: 'Add',
    remove: 'Remove',
    moveUp: 'Move up',
    moveDown: 'Move down',
    itemMemberHint: 'A single item shelf holds exactly one member.',
    displayName: 'Card name',
    displayDescription: 'Card description',
    installWithCollection: 'Install with collection',
    cancel: 'Cancel',
    submit: 'Save shelf',
    saving: 'Saving…',
    copyRequired: 'Shelf code and title are required.',
    codePrefix: 'Shelf code must start with `collection-`.',
    itemMemberRequired: 'A single item shelf needs exactly one member.',
    memberRequired: 'A shelf needs at least one member.',
    duplicateMember: 'The same expert cannot appear twice on one shelf.',
  },
  confirm: {
    deleteTitle: 'Delete this featured shelf?',
    deleteDescription: (title: string) =>
      `“${title}” and its members are removed from the market. This cannot be undone.`,
    cancel: 'Cancel',
    confirm: 'Delete',
  },
  notices: {
    created: 'Featured shelf created.',
    updated: 'Featured shelf updated.',
    deleted: 'Featured shelf deleted.',
  },
  errors: {
    loadFailed: (message: string) => `Featured shelves could not be loaded: ${message}`,
    requestFailed: (message: string) => `Request failed: ${message}`,
  },
};

export type ExpertFeaturedCopy = typeof en;

const zh: ExpertFeaturedCopy = {
  eyebrow: '人工智能基础管理 · 专家',
  title: '精选管理',
  description:
    '维护专家目录的精选位。单项精选展示 1 位专家，集合精选按顺序展示多位专家；市场端通过同一套精选契约读取。',
  actions: {
    newShelf: '新建精选',
    refresh: '刷新',
  },
  kind: {
    item: '单项',
    collection: '集合',
  },
  visibility: {
    private: '私有',
    organization: '组织',
    tenant: '租户',
    public: '公开',
  },
  table: {
    shelf: '精选位',
    kind: '类型',
    members: '成员',
    visibility: '可见范围',
    order: '排序',
    actions: '操作',
    edit: '编辑',
    delete: '删除',
    loading: '正在加载精选位…',
    empty: '暂无精选位',
    emptyHint: '创建第一个精选位，把专家放进市场精选。',
    memberCount: (count: number) => `${count} 个成员`,
  },
  drawer: {
    createTitle: '新建精选位',
    editTitle: (title: string) => `编辑精选位 ${title}`,
    code: '精选编码',
    codeHint: '作为集合编码持久化，必须以 `collection-` 开头。',
    kind: '展示类型',
    kindHint: '单项精选只展示 1 位专家；集合精选按顺序展示多位专家。',
    title: '标题',
    description: '描述',
    artwork: '封面',
    artworkHint: '市场端映射到精选插画的封面引用或 URL。',
    sortOrder: '排序',
    visibility: '可见范围',
    roles: '可见角色',
    members: '成员',
    membersHint: '成员从专家目录中选择，下方顺序即精选展示顺序。',
    noMembers: '尚未选择成员。',
    candidates: '专家候选',
    candidateSearch: '搜索专家',
    candidateSearchPlaceholder: '名称、slug 或领域',
    noCandidates: '没有匹配的专家。',
    add: '添加',
    remove: '移除',
    moveUp: '上移',
    moveDown: '下移',
    itemMemberHint: '单项精选必须且只能包含 1 个成员。',
    displayName: '卡片名称',
    displayDescription: '卡片描述',
    installWithCollection: '随集合安装',
    cancel: '取消',
    submit: '保存精选',
    saving: '保存中…',
    copyRequired: '精选编码和标题不能为空。',
    codePrefix: '精选编码必须以 `collection-` 开头。',
    itemMemberRequired: '单项精选需要且只能有 1 个成员。',
    memberRequired: '精选位至少需要 1 个成员。',
    duplicateMember: '同一位专家不能重复出现在一个精选位中。',
  },
  confirm: {
    deleteTitle: '确认删除该精选位？',
    deleteDescription: (title: string) =>
      `“${title}”及其成员将从市场移除，且无法撤销。`,
    cancel: '取消',
    confirm: '删除',
  },
  notices: {
    created: '精选位已创建。',
    updated: '精选位已更新。',
    deleted: '精选位已删除。',
  },
  errors: {
    loadFailed: (message: string) => `精选位加载失败：${message}`,
    requestFailed: (message: string) => `请求失败：${message}`,
  },
};

const COPY: Record<'en' | 'zh', ExpertFeaturedCopy> = { en, zh };

function documentLanguage(): 'en' | 'zh' {
  if (typeof document === 'undefined') {
    return 'en';
  }
  const language = document.documentElement.lang.toLowerCase();
  return language.startsWith('zh') ? 'zh' : 'en';
}

export function useExpertFeaturedLocale(): 'en' | 'zh' {
  const [language, setLanguage] = useState(documentLanguage);
  useEffect(() => {
    const update = () => setLanguage(documentLanguage());
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['lang'],
    });
    return () => observer.disconnect();
  }, []);
  return language;
}

export function useExpertFeaturedCopy(): ExpertFeaturedCopy {
  return COPY[useExpertFeaturedLocale()];
}

export function expertFeaturedKindLabel(
  copy: ExpertFeaturedCopy,
  kind: string,
): string {
  return kind === 'item' ? copy.kind.item : copy.kind.collection;
}

export function expertFeaturedVisibilityLabel(
  copy: ExpertFeaturedCopy,
  visibility: string,
): string {
  switch (visibility) {
    case 'private':
      return copy.visibility.private;
    case 'organization':
      return copy.visibility.organization;
    case 'tenant':
      return copy.visibility.tenant;
    default:
      return copy.visibility.public;
  }
}
