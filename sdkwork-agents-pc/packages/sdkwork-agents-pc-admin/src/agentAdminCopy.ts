import { useEffect, useState } from 'react';

/**
 * Local copy bundle for the managed-agent administration block.
 *
 * The block is mounted by several hosts, so it carries its own English and
 * Chinese copy instead of depending on host-specific translation keys. The
 * language is read from the host document language (`<html lang>`), which both
 * the Cloud Router admin shell and the Agents shell keep in sync with their
 * i18n instance.
 */
const en = {
  tabs: {
    label: 'Agent management views',
    catalog: 'Catalog',
    teams: 'Expert teams',
    featured: 'Expert featured',
  },
  teams: {
    searchLabel: 'Search teams',
    searchPlaceholder: 'name, goal, member',
    filter: {
      division: 'Category',
      allDivisions: 'All categories',
    },
    count: (total: number) => `${total} team(s)`,
    actions: {
      create: 'New expert team',
      edit: 'Edit',
      delete: 'Delete',
    },
    table: {
      team: 'Team',
      category: 'Category',
      crossDivision: 'Cross-division',
      goal: 'Goal',
      members: 'Members',
      coordinator: 'Coordinator',
      actions: 'Actions',
      edit: 'Edit',
      delete: 'Delete',
      refresh: 'Refresh',
      loading: 'Loading expert teams…',
      empty: 'No expert teams in this tenant.',
      failed: 'Could not load expert teams.',
    },
    notices: {
      created: (name: string) => `Expert team ${name} created.`,
      updated: (name: string) => `Expert team ${name} updated.`,
      deleted: (name: string) => `Expert team ${name} deleted.`,
    },
    confirm: {
      title: (name: string) => `Delete expert team ${name}?`,
      description:
        'The team and its member roster are removed. The experts it referenced stay in the catalog.',
      confirm: 'Delete team',
      cancel: 'Cancel',
    },
    coordinator: {
      template: 'Template',
      custom: 'Custom',
      templates: {
        general: 'General',
        product: 'Product',
        technical: 'Technical',
        content: 'Content',
        data: 'Data',
        research: 'Research',
      },
    },
    form: {
      createTitle: 'Create expert team',
      editTitle: (name: string) => `Edit expert team ${name}`,
      meta: (teamId: string) => teamId,
      description: 'Copy, coordinator settings and the ordered member roster of this team.',
      teamId: 'Team id',
      teamIdHint: 'Stable handle in the shape team-<slug>; it cannot change after creation.',
      teamIdPlaceholder: 'team-quality-review',
      category: 'Category',
      categoryHint:
        'Classifies the team in the expert market. Leave it on cross-division for a team that spans several divisions.',
      categoryNone: 'Cross-division (no single category)',
      name: 'Name',
      descriptionField: 'Description',
      tags: 'Tags (comma separated)',
      goal: 'Goal',
      constraints: 'Shared constraints',
      delivery: 'Delivery requirements',
      examples: 'Examples (one per line)',
      coordinatorMode: 'Coordinator',
      coordinatorModeTemplate: 'Template',
      coordinatorModeCustom: 'Custom prompt',
      coordinatorTemplate: 'Coordinator template',
      coordinatorPrompt: 'Coordinator prompt',
      coordinatorPromptHint: 'Required for a custom coordinator.',
      roles: 'Visible to roles',
      rolesHint:
        'Comma-separated IAM role codes; leave empty to keep the team visible to every role.',
      members: 'Members',
      membersHint: 'Members run in the listed order.',
      memberExpert: 'Expert',
      memberDuty: 'Duty',
      memberInstructions: 'Instructions',
      addMember: 'Add member',
      removeMember: 'Remove',
      invalid: 'Fill in the required fields first.',
      cancel: 'Cancel',
      save: 'Save',
      saving: 'Saving…',
    },
  },
  overlay: {
    close: 'Close',
  },
  selection: {
    searchPlaceholder: 'Search…',
    noMatch: 'No matching options.',
    selectedCount: (count: number) => `${count} selected`,
    clear: 'Clear selection',
    cancel: 'Cancel',
    confirm: 'Apply',
  },
  roles: {
    legend: 'Visible to roles',
    allRoles: 'All roles (default)',
    customRole: 'Custom role',
    modalTitle: 'Select visible roles',
    modalDescription:
      'The agent is visible to every selected role. Leave the selection empty to keep it visible to all roles.',
    labels: {} as Record<string, string>,
  },
  package: {
    legend: 'Agent package',
    hint: 'Local-execution agents are distributed as a zip package. Uploading stores it in sdkwork-drive and records the SHA-256 checksum.',
    kind: 'Agent kind',
    kinds: {
      conversation: 'Conversation agent',
      localExecution: 'Local execution agent',
    },
    engine: 'Runtime engine',
    current: 'Current package',
    noPackage: 'No package uploaded yet',
    notUploaded: 'Catalog reference only (not uploaded)',
    uploaded: (name: string) => `Uploaded: ${name}`,
    uploadedBadge: 'Uploaded',
    choose: 'Select zip package',
    upload: 'Upload package',
    uploading: 'Uploading…',
    missing: 'Select a .zip agent package first.',
    checksum: (value: string) => `sha256:${value}`,
    driveRef: 'Drive package',
    engineChanged:
      'The runtime engine changed. Upload a package that matches the new engine.',
  },
  actions: {
    newAgent: 'New agent',
  },
  filters: {
    keywordLabel: 'Search agents',
    keywordPlaceholder: 'name, code, category',
    categoryLabel: 'Category',
    allCategories: 'All categories',
    lifecycleLabel: 'Status',
    allLifecycles: 'All statuses',
  },
  bulk: {
    enableAll: 'Enable all',
    disableAll: 'Disable all',
    enableAllDescription: (scope: string) =>
      `Enable every disabled agent ${scope}? Enabled agents return to the marketplace. Drafts and archived agents are untouched.`,
    disableAllDescription: (scope: string) =>
      `Disable every active agent ${scope}? Disabled agents disappear from the marketplace. Drafts and archived agents are untouched.`,
    scopeAll: 'in this tenant',
    scopeCategory: (code: string) => `in category ${code}`,
    done: (count: number, target: string) => `${count} agent(s) are now ${target}.`,
    partial: (succeeded: number, failed: number) =>
      `${succeeded} updated, ${failed} failed.`,
  },
  table: {
    agent: 'Agent',
    code: 'Code',
    implementation: 'Implementation',
    category: 'Category',
    visibility: 'Visibility',
    status: 'Status',
    version: 'Version',
    updated: 'Updated',
    actions: 'Actions',
    uncategorized: 'Uncategorized',
    edit: 'Edit',
    more: 'More actions',
    loading: 'Loading agents…',
    empty: 'No managed agents yet',
    screenshots: (count: number) => `${count} screenshot(s)`,
  },
  pagination: {
    previous: 'Previous page',
    next: 'Next page',
    pageSize: 'Rows per page',
    page: (page: number, totalPages: number) => `Page ${page} / ${totalPages}`,
    showing: (start: number, end: number, total: number) =>
      `Showing ${start} - ${end} of ${total}`,
  },
  status: {
    draft: 'Draft',
    active: 'Active',
    disabled: 'Disabled',
    archived: 'Archived',
    deleted: 'Deleted',
  },
  visibility: {
    private: 'Private',
    organization: 'Organization',
    tenant: 'Tenant',
    public: 'Public',
  },
  transitions: {
    activate: 'Activate',
    archive: 'Archive',
    disable: 'Disable',
    restore: 'Restore record',
  },
  notices: {
    created:
      'Agent created as a draft. Enable it and set its visibility before users can find and chat with it.',
    updated: (name: string) => `Agent ${name} updated.`,
    restored: (name: string) => `Agent ${name} restored.`,
    statusChanged: (name: string, status: string) => `Agent ${name} is now ${status}.`,
  },
  errors: {
    requestFailed: (message: string) => `Request failed: ${message}`,
    manifest: {
      notObject: 'Manifest must be a JSON object.',
      invalidJson: 'Manifest is not valid JSON.',
    },
  },
  create: {
    title: 'Create agent',
  },
  edit: {
    title: (name: string) => `Edit agent ${name}`,
    meta: (agentId: string, version: string) => `${agentId} · version ${version}`,
    fields: {
      displayName: 'Display name',
      description: 'Description',
      category: 'Category',
      tags: 'Tags (comma separated)',
      coverImage: 'Cover image',
      screenshots: 'Screenshots (App Store style)',
      manifest: 'Manifest (JSON object)',
    },
    coverHint: 'Shown as the catalog card cover. Up to 10 MiB, image only.',
    coverPlaceholder: 'drive://spaces/…/nodes/… or https://…',
    screenshotsHint: 'Up to 8 ordered preview images shown like App Store screenshots.',
    categoryNone: 'Uncategorized',
    categoryOption: (name: string, code: string) => `${name} (${code})`,
    inactiveCategory: (code: string) => `${code} (inactive)`,
    categoryHint: 'Category taxonomy is curated in Agent categories.',
    categoryPickerTitle: 'Select agent category',
    categoryPickerDescription:
      'Only leaf specialties are assignable. Domain rows are grouping labels.',
    categoryLeafHint: 'Domains are grouping labels; assign a specialty.',
    cancel: 'Cancel',
    submit: 'Save',
  },
  /**
   * Copy of the Agent visibility surface.
   *
   * Kept in this bundle instead of the list copy because the surface governs
   * reachability only: scope, visible roles, and the optimistic save.
   */
  visibilityPage: {
    title: 'Agent visibility',
    description:
      'Set who can reach a managed agent. Creating an agent never decides its scope; grant it here.',
    searchLabel: 'Search agents',
    searchPlaceholder: 'name, code, category',
    rolesColumn: 'Visible roles',
    edit: 'Edit visibility',
    allRoles: 'All roles',
    roleCount: (count: number) => (count === 1 ? '1 role' : `${count} roles`),
    drawerTitle: (name: string) => `Visibility of ${name}`,
    scopeHint:
      'Private: only its owner. Organization: the owning organization. Tenant: the whole tenant. Public: anyone who can reach the platform.',
    rolesHint:
      'The agent is reachable by every selected role. Leave every role unselected to keep it reachable by all roles.',
    empty: 'No managed agents yet',
    loading: 'Loading agents…',
    saved: (name: string) => `Visibility of ${name} updated.`,
    policy: {
      title: 'Role-based visibility',
      toggle: 'Restrict visible agents by role',
      off: 'Off — every signed-in user sees the same published catalog.',
      on: 'On — an agent with visible roles is shown only to users holding one of them; an agent without roles stays open to everyone.',
      loading: 'Loading visibility policy…',
      saving: 'Saving…',
    },
  },
};

export type AgentAdminCopy = typeof en;

const zh: AgentAdminCopy = {
  tabs: {
    label: 'Agent 管理视图',
    catalog: '专家',
    teams: '专家团',
    featured: '专家精选',
  },
  teams: {
    searchLabel: '搜索专家团',
    searchPlaceholder: '名称、目标、成员',
    filter: {
      division: '分类',
      allDivisions: '全部分类',
    },
    count: (total: number) => `共 ${total} 个专家团`,
    actions: {
      create: '新建专家团',
      edit: '编辑',
      delete: '删除',
    },
    table: {
      team: '专家团',
      category: '分类',
      crossDivision: '跨领域',
      goal: '目标',
      members: '成员',
      coordinator: '协调方式',
      actions: '操作',
      edit: '编辑',
      delete: '删除',
      refresh: '刷新',
      loading: '正在加载专家团…',
      empty: '当前租户还没有专家团。',
      failed: '专家团加载失败。',
    },
    notices: {
      created: (name) => `专家团「${name}」已创建。`,
      updated: (name) => `专家团「${name}」已更新。`,
      deleted: (name) => `专家团「${name}」已删除。`,
    },
    confirm: {
      title: (name) => `删除专家团「${name}」？`,
      description: '将删除该专家团及其成员编排，专家目录中的专家本身不受影响。',
      confirm: '删除专家团',
      cancel: '取消',
    },
    coordinator: {
      template: '模板',
      custom: '自定义',
      templates: {
        general: '通用',
        product: '产品',
        technical: '技术',
        content: '内容',
        data: '数据',
        research: '研究',
      },
    },
    form: {
      createTitle: '新建专家团',
      editTitle: (name) => `编辑专家团「${name}」`,
      meta: (teamId) => teamId,
      description: '维护专家团的文案、协调方式与成员编排。',
      teamId: '团队标识',
      teamIdHint: '形如 team-<slug> 的稳定标识，创建后不可修改。',
      teamIdPlaceholder: 'team-quality-review',
      category: '分类',
      categoryHint: '用于专家市场按分类筛选专家团；跨领域团队保持“跨领域”即可。',
      categoryNone: '跨领域（不归属单一分类）',
      name: '名称',
      descriptionField: '描述',
      tags: '标签（逗号分隔）',
      goal: '目标',
      constraints: '共同约束',
      delivery: '交付要求',
      examples: '示例（每行一条）',
      coordinatorMode: '协调方式',
      coordinatorModeTemplate: '模板',
      coordinatorModeCustom: '自定义提示词',
      coordinatorTemplate: '协调模板',
      coordinatorPrompt: '协调者提示词',
      coordinatorPromptHint: '自定义协调方式时必须填写。',
      roles: '可见角色',
      rolesHint: '多个 IAM 角色码用逗号分隔；留空表示所有角色可见。',
      members: '成员',
      membersHint: '成员按列表顺序参与协作。',
      memberExpert: '专家',
      memberDuty: '职责',
      memberInstructions: '职责说明',
      addMember: '添加成员',
      removeMember: '移除',
      invalid: '请先填写必填项。',
      cancel: '取消',
      save: '保存',
      saving: '正在保存…',
    },
  },
  overlay: {
    close: '关闭',
  },
  selection: {
    searchPlaceholder: '搜索…',
    noMatch: '无匹配项',
    selectedCount: (count) => `已选 ${count} 项`,
    clear: '清空选择',
    cancel: '取消',
    confirm: '确定',
  },
  roles: {
    legend: '可见角色',
    allRoles: '全部角色（默认）',
    customRole: '自定义角色',
    modalTitle: '选择可见角色',
    modalDescription: 'Agent 对所选角色可见；不选择任何角色时，默认对全部角色可见。',
    labels: {
      app_user: '应用用户',
      org_admin: '组织管理员',
      org_assistant: '组织助理',
      org_auditor: '组织审计员',
      org_finance: '组织财务',
      org_operations: '组织运营',
      org_seat_admin: '组织席位管理员',
      org_team_seat_admin: '组织团队席位管理员',
      platform_system_admin: '平台系统管理员',
      platform_super_admin: '平台超级管理员',
      platform_developer: '系统开发者',
      open_platform_developer: '开放平台开发者',
      platform_ops: '系统运维',
      platform_finance: '财务运营',
      platform_content_operator: '内容运营',
      skills_admin_operator: '技能运营管理员',
      skills_marketplace_user: '技能市场用户',
    },
  },
  package: {
    legend: 'Agent 安装包',
    hint: '本地执行 Agent 以 zip 安装包分发。上传后会保存到 sdkwork-drive，并记录 SHA-256 校验和。',
    kind: 'Agent 类型',
    kinds: {
      conversation: '对话 Agent',
      localExecution: '本地执行 Agent',
    },
    engine: '运行时引擎',
    current: '当前安装包',
    noPackage: '尚未上传安装包',
    notUploaded: '仅目录引用（未上传）',
    uploaded: (name) => `已上传：${name}`,
    uploadedBadge: '已上传',
    choose: '选择 zip 安装包',
    upload: '上传安装包',
    uploading: '上传中…',
    missing: '请先选择 .zip 安装包。',
    checksum: (value) => `sha256:${value}`,
    driveRef: 'Drive 安装包',
    engineChanged: '运行时引擎已变更，请上传与新引擎匹配的安装包。',
  },
  actions: {
    newAgent: '新建 Agent',
  },
  filters: {
    keywordLabel: '搜索 Agent',
    keywordPlaceholder: '名称、编码、分类',
    categoryLabel: '分类',
    allCategories: '全部分类',
    lifecycleLabel: '状态',
    allLifecycles: '全部状态',
  },
  bulk: {
    enableAll: '全部启用',
    disableAll: '全部停用',
    enableAllDescription: (scope: string) => `启用${scope}的每个已停用 Agent？已启用的 Agent 将重新出现在市场中。草稿与已归档 Agent 不受影响。`,
    disableAllDescription: (scope: string) => `停用${scope}的每个已启用 Agent？已停用的 Agent 将从市场中消失。草稿与已归档 Agent 不受影响。`,
    scopeAll: '本租户内',
    scopeCategory: (code: string) => `分类 ${code} 内`,
    done: (count: number, target: string) => `${count} 个 Agent 已切换为${target}。`,
    partial: (succeeded: number, failed: number) => `已更新 ${succeeded} 个，${failed} 个失败。`,
  },
  table: {
    agent: 'Agent',
    code: '编码',
    implementation: '实现方式',
    category: '分类',
    visibility: '可见范围',
    status: '状态',
    version: '版本',
    updated: '更新时间',
    actions: '操作',
    uncategorized: '未分类',
    edit: '编辑',
    more: '更多操作',
    loading: '正在加载 Agent…',
    empty: '还没有受管 Agent',
    screenshots: (count) => `${count} 张效果图`,
  },
  pagination: {
    previous: '上一页',
    next: '下一页',
    pageSize: '每页行数',
    page: (page, totalPages) => `第 ${page} / ${totalPages} 页`,
    showing: (start, end, total) => `显示第 ${start} - ${end} 条，共 ${total} 条`,
  },
  status: {
    draft: '草稿',
    active: '启用',
    disabled: '停用',
    archived: '归档',
    deleted: '已删除',
  },
  visibility: {
    private: '私有',
    organization: '组织',
    tenant: '租户',
    public: '公开',
  },
  transitions: {
    activate: '启用',
    archive: '归档',
    disable: '停用',
    restore: '恢复记录',
  },
  notices: {
    created: '智能体已创建（草稿）。请先启用并设置可见性，用户才能找到并与之对话。',
    updated: (name) => `Agent「${name}」已更新。`,
    restored: (name) => `Agent「${name}」已恢复。`,
    statusChanged: (name, status) => `Agent「${name}」已切换为「${status}」。`,
  },
  errors: {
    requestFailed: (message) => `请求失败：${message}`,
    manifest: {
      notObject: 'Manifest 必须是 JSON 对象。',
      invalidJson: 'Manifest 不是合法的 JSON。',
    },
  },
  create: {
    title: '创建 Agent',
  },
  edit: {
    title: (name) => `编辑 Agent ${name}`,
    meta: (agentId, version) => `${agentId} · 版本 ${version}`,
    fields: {
      displayName: '显示名称',
      description: '描述',
      category: '分类',
      tags: '标签（逗号分隔）',
      coverImage: '封面图',
      screenshots: '效果图（App Store 风格）',
      manifest: 'Manifest（JSON 对象）',
    },
    coverHint: '作为目录卡片封面展示，仅支持图片，最大 10 MiB。',
    coverPlaceholder: 'drive://spaces/…/nodes/… 或 https://…',
    screenshotsHint: '最多 8 张，按顺序展示，效果类似 App Store 应用截图。',
    categoryNone: '未分类',
    categoryOption: (name, code) => `${name} (${code})`,
    inactiveCategory: (code) => `${code}（已停用）`,
    categoryHint: '分类体系在「Agent 分类」页面维护。',
    categoryPickerTitle: '选择 Agent 分类',
    categoryPickerDescription: '只能选择末级专业分类；领域行仅用于分组展示。',
    categoryLeafHint: '领域仅用于分组，请选择具体专业分类。',
    cancel: '取消',
    submit: '保存',
  },
  visibilityPage: {
    title: 'Agent 可见性',
    description: '设置谁能访问受管 Agent。创建流程不决定可见范围，授权统一在这里完成。',
    searchLabel: '搜索 Agent',
    searchPlaceholder: '名称、编码、分类',
    rolesColumn: '可见角色',
    edit: '设置可见性',
    allRoles: '全部角色',
    roleCount: (count) => `${count} 个角色`,
    drawerTitle: (name) => `「${name}」的可见性`,
    scopeHint:
      '私有：仅创建者可见。组织：所属组织可见。租户：整个租户可见。公开：所有能访问平台的人可见。',
    rolesHint: 'Agent 对所选角色可见；不选择任何角色时，默认对全部角色可见。',
    empty: '还没有受管 Agent',
    loading: '正在加载 Agent…',
    saved: (name) => `「${name}」的可见性已更新。`,
    policy: {
      title: '按角色显示',
      toggle: '按角色限制可见 Agent',
      off: '关闭 — 所有登录用户看到同一份已发布目录。',
      on: '开启 — 配置了可见角色的 Agent 仅对拥有对应角色的用户显示；未配置角色的 Agent 对所有角色开放。',
      loading: '正在加载可见性策略…',
      saving: '保存中…',
    },
  },
};

export const AGENT_ADMIN_COPY: Record<'en' | 'zh', AgentAdminCopy> = { en, zh };

function documentLanguage(): 'en' | 'zh' {
  if (typeof document === 'undefined') {
    return 'en';
  }
  return document.documentElement.lang.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

export function useAgentAdminLocale(): 'en' | 'zh' {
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

export function useAgentAdminCopy(): AgentAdminCopy {
  const language = useAgentAdminLocale();
  return AGENT_ADMIN_COPY[language];
}
