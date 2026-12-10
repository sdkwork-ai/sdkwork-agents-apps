# @sdkwork/agents-pc-agent-selector

与宿主 SDK 解耦的通用「选择智能体」React 组件。包内不引入任何 UI 库、请求库或 i18n 库，
**运行时零依赖**，只 `peer` 依赖 `react`（`>=18.2 <20`，可选 peer）。宿主（例如
sdkwork-iam）把自己后端的智能体目录适配成 `AgentSelectorDirectory` 注入即可复用。

## 用途

- 一个可搜索、可分页、可清除的智能体选择列表（listbox 语义、完整键盘与 `aria-*`）。
- 目录数据、鉴权、租户作用域、分页协议全部由宿主实现，组件只做展示与交互。
- 视觉使用 Tailwind utility class（含 `dark:` 变体），不依赖任何设计系统组件。

## 注入目录契约

```ts
interface AgentSelectorDirectory {
  list(query: {
    page?: number;
    pageSize?: number;
    q?: string;
    status?: string;
  }): Promise<{
    items: readonly AgentSelectorAgent[];
    totalItems: number;
    page: number;
    pageSize: number;
  }>;
  /** 可选：当前目录的作用域说明，例如「全平台」「我的团队」。 */
  scopeLabel?: string;
}

interface AgentSelectorAgent {
  id: string;              // 稳定主键，去重与选中身份
  agentId?: string;
  code?: string;
  displayName: string;
  description?: string;
  status?: string;
  visibility?: string;
  tags?: readonly string[];
  avatarUrl?: string;
  ownerLabel?: string;
}
```

约定：

- `list` 失败时必须 **reject**，不要 resolve 成空页；组件会把 rejection 暴露为 `error`
  状态并渲染重试入口。
- `directory` 必须是稳定引用（`useMemo` / 模块级单例）。传入内联对象会在每次渲染时触发
  「目录变化 → 重置列表 + 重新加载」。
- 页码从 `1` 开始；`totalItems` 用于计算是否还能「加载更多」。
- `directory`、`pageSize`、`initialQuery`（以及 hook 的 `status`）变化时，组件重置到第 1 页。

## 最小用法

```tsx
import { useMemo, useState } from "react";
import {
  AgentSelector,
  type AgentSelectorAgent,
  type AgentSelectorDirectory,
  type AgentSelectorLabels,
} from "@sdkwork/agents-pc-agent-selector";

const labels: AgentSelectorLabels = {
  title: "选择智能体",
  searchPlaceholder: "搜索名称或代码",
  searchAction: "搜索",
  clearSearch: "清空搜索",
  empty: "当前目录没有可用的智能体",
  emptyForQuery: "没有匹配的智能体，试试其他关键词",
  loading: "正在加载智能体…",
  error: "智能体目录加载失败",
  retry: "重试",
  loadMore: "加载更多",
  loadingMore: "加载中…",
  selected: "已选择",
  clear: "清除",
  scopeHint: "数据来自宿主注入的智能体目录",
  listLabel: "智能体列表",
  resultsSummary: "共 {count} 个智能体",
  statusLabels: { active: "已发布", draft: "草稿", disabled: "已停用" },
};

export function AgentPicker({ onChange }: { onChange: (agent: AgentSelectorAgent | null) => void }) {
  const directory = useMemo<AgentSelectorDirectory>(
    () => ({
      scopeLabel: "我的团队",
      async list({ page = 1, pageSize = 20, q }) {
        // 宿主自己的数据源：SDK 调用、REST、本地索引……
        const response = await myAgentCatalogApi.list({
          page,
          pageSize,
          q,
        });
        return {
          items: response.items,
          totalItems: response.totalItems,
          page,
          pageSize,
        };
      },
    }),
    [],
  );

  const [selected, setSelected] = useState<AgentSelectorAgent | null>(null);

  return (
    <AgentSelector
      directory={directory}
      value={selected}
      onChange={(agent) => {
        setSelected(agent);
        onChange(agent);
      }}
      labels={labels}
      pageSize={20}
    />
  );
}
```

### Headless 用法

```tsx
import { useAgentSelector } from "@sdkwork/agents-pc-agent-selector";

const state = useAgentSelector({ directory, pageSize: 20 });
// state.items / state.totalItems / state.hasMore / state.isLoading / state.isLoadingMore
// state.error / state.query / state.selectedAgent
// state.search(q) / state.reload() / state.loadMore() / state.select(agent | null)
```

`useAgentSelector` 用递增请求序号 + `AbortController` 双重防护竞态，卸载后不再写入 state；
取消（abort）被有意忽略，其他 rejection 一律以 `error` 暴露，不吞掉。

### 受控 / 半受控

- 传 `value` 即为受控：选中的展示完全跟随 `value`。
- 不传 `value` 即为非受控：组件内部维护选中项，仍会回调 `onChange`。
- `select(null)` / 点击「清除」/ 在组件内按 `Esc` 都会回调 `onChange(null)`。

## 交互与可访问性

- 搜索框：回车或点击「搜索」触发；`searchDebounceMs > 0` 时改为输入防抖（默认 `0`，保持显式提交）。
- 列表：`role="listbox"` + `role="option"`、`aria-selected`、`aria-posinset`、`aria-setsize`、`aria-busy`。
- 键盘：`ArrowUp` / `ArrowDown` / `Home` / `End` 在选项间移动焦点，`Enter` / `Space`
  选择（原生 button 行为），`Esc` 在输入框有文本时清空筛选、否则清除选中。
- 状态区：加载、空态、错误（`role="alert"` + 重试）与结果数 `aria-live` 播报。

## 暗色与样式

组件只输出 Tailwind class，需要宿主把本包源码纳入 Tailwind 扫描范围
（Tailwind v4 的 `@source` 或 v3 的 `content`），否则 utility class 不会被生成。例如：

```css
/* Tailwind v4 */
@source "../node_modules/@sdkwork/agents-pc-agent-selector/src";
```

暗色通过 `dark:` 变体实现，跟随宿主自身的 dark 策略（class 或 media）。

## 边界

- `private: true`：本包不发布到 npm，只作为 workspace 源码包被引用。
- 不产出 `.js` / `.d.ts`，`exports` 直接指向 `./src/index.ts`，由宿主的打包器编译。
- 类型检查：`pnpm --dir <本包目录> exec tsc --noEmit`；测试：`pnpm test`（vitest，当前无测试用例，
  使用 `--passWithNoTests` 保证空测试集通过）。
