# @sdkwork/agents-pc-agent-selector

与宿主数据、鉴权、i18n 和设计系统解耦的 React 智能体选择 UI。包内提供智能体目录选择器 `AgentSelector` 和列表确认弹窗 `AgentSelectionDialog`。宿主将自己的目录投影成条目并注入本地化文案；组件不请求数据、不构造客户端，也不保存业务数据。

## AgentSelectionDialog

用于专家、智能体或其他业务清单的多选/单选确认。宿主负责卡片内容、业务校验和最终保存；弹窗内维护独立草稿。

```tsx
import { AgentSelectionDialog } from '@sdkwork/agents-pc-agent-selector';

<AgentSelectionDialog
  title="选择专家"
  items={servedExperts.map((expert) => ({
    key: expert.agentId,
    name: displayName(expert),
    description: expert.slug,
    searchText: [expert.name, expert.nameEn, expert.description, expert.descriptionEn].join(' '),
  }))}
  labels={labels}
  multiple={canChooseSeveral}
  maxSelected={20}
  selectedKeys={committedIds}
  onConfirm={(ids) => commitToDraftForm(ids)}
  onClose={() => closePicker()}
/>
```

- `multiple` 默认 `true`，原生多选框可以逐个取消，确认顺序即选择顺序；`false` 使用同名单选组，点另一个选项替换当前选择，点已选项取消。`maxSelected` 限制已选数量，上限后未选中项禁用。
- 每次挂载从 `selectedKeys` 初始化。`onConfirm` 只接收当前有效选项的键；取消或关闭不提交草稿。`onChange` 可选，用于观察草稿，不是保存信号。重新打开时，用业务提交的新状态重新挂载选择器会话。
- 固定文案包括搜索/清空搜索、加载/重试、空态/无结果、必选/数量上限、计数/移除、取消/确认、保存中及关闭。`labels` 示例完整类型由 `AgentSelectionDialogLabels` 导出，不内置语言包。
- `items` 的 `name`、`description`、`key` 参与本地搜索；`searchText` 可补充别名、跨语言文案和其他业务检索字段。`disabled` 和 `disabledLabel` 控制不可选条目；`renderLeading` 用于宿主图标。
- 通过 portal 挂载到文档，提供 aria-modal、焦点循环和还原、内部 Escape 处理，暂停宿主滚动，并防止关闭 busy 弹窗。业务宿主在让出焦点、冻结回退内容或管理父级滚动时，需要遵循嵌套对话框的可访问性约束；不要同时触发所在抽屉的关闭。
- `loading`、`loadError`、`onRetry`、`error`、`busy` 由宿主提供状态。无匹配/空目录、必选校验和上限校验在弹窗内呈现。未确认的空选择不能提交；业务若允许清空，应通过表单自己的移除/清空操作或宿主明确的空确认语义实现。
- `labels` 固定文案由宿主本地化；`summary`、`children` 可以定制计数及附加内容，不引入业务模块。组件样式随源码引入，自带 class 和回退色，在独立 React 宿主中不依赖管理台的 CSS；在管理台内沿用同色系设计变量。

`AgentSelector`、`useAgentSelector` 保持原有接口。Agent Selection 包不依赖业务 SDK、控制台 UI 包或网络层，React/React DOM 是唯一运行时 peer。

## 验证边界

- 组件真实交互验证可由已有 React/jsdom 测试宿主的应用执行，不要求给共享包引入测试框架。适配测试拥有 jsdom 查询与渲染环境，组件包本身只声明类型工具；
- 此包契约测试检查导出、无运行时依赖及交互实现约定。产品验收还需要宿主页面测试及实际构建；通过契约测试不等于完成浏览器端到端验证。

机器可读接口见[组件契约](<specs/component.spec.json>)。
