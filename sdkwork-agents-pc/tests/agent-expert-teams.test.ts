import assert from 'node:assert/strict';
import test from 'node:test';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  configureAgentsAdminRuntime,
  createExpertTeam,
  deleteExpertTeam,
  listExpertTeams,
  retrieveExpertTeam,
  updateExpertTeam,
  updateExpertTeamRoles,
} from '../packages/sdkwork-agents-pc-admin/src/agentsAdminService';
import { AGENT_ADMIN_COPY } from '../packages/sdkwork-agents-pc-admin/src/agentAdminCopy';
import { ExpertTeamsTable } from '../packages/sdkwork-agents-pc-admin/src/expertTeamsPanel';
import { AgentsAdminPage } from '../packages/sdkwork-agents-pc-admin/src/index';
import type { ExpertTeamRecord } from '../packages/sdkwork-agents-pc-admin/src/agentsAdminService';

/**
 * One expert team as the backend admin mirror returns it: the seeded catalog
 * writes goal, shared constraints, delivery requirement and coordinator
 * settings once, and every locale serves the same team shape.
 */
function team(overrides: Partial<ExpertTeamRecord> = {}): ExpertTeamRecord {
  return {
    teamId: 'team.product-launch',
    name: '产品发布专家团',
    description: '把一个产品想法推进到可发布的版本。',
    avatarUri: null,
    tags: ['product', 'launch'],
    goal: '发布一个通过验收的产品版本。',
    constraints: '不改变既有定价策略。',
    deliveryRequirements: '交付产品说明、验收清单与发布计划。',
    examples: ['发布一个订阅套餐'],
    coordinatorMode: 'template',
    coordinatorTemplateId: 'product',
    coordinatorPrompt: '',
    allowedRoleCodes: [],
    locale: 'zh-CN',
    members: [
      {
        expertSlug: 'product-manager',
        expertAgentId: 'agent.product-manager',
        duty: '定义范围与验收标准',
        instructions: '先写验收清单。',
      },
      {
        expertSlug: 'engineer',
        expertAgentId: 'agent.engineer',
        duty: '实现与自测',
        instructions: '',
      },
    ],
    ...overrides,
  };
}

test('expert-team service reads the admin mirror with the page query', async () => {
  const calls: { list: unknown[]; retrieve: unknown[] } = { list: [], retrieve: [] };
  configureAgentsAdminRuntime({
    getBackendSdkClient: () => ({
      ai: {
        agents: {
          expertTeams: {
            list: async (params: unknown) => {
              calls.list.push(params);
              return {
                items: [team()],
                pageInfo: {
                  mode: 'offset',
                  page: 2,
                  pageSize: 20,
                  totalItems: '5',
                  totalPages: 1,
                  hasMore: false,
                  nextCursor: null,
                },
              };
            },
            retrieve: async (teamId: string) => {
              calls.retrieve.push(teamId);
              return team({ teamId });
            },
          },
        },
      },
    }) as never,
  });

  const page = await listExpertTeams({ page: 2, pageSize: 20, q: '发布' });
  assert.equal(page.items.length, 1);
  assert.deepEqual(calls.list, [{ page: 2, pageSize: 20, q: '发布' }]);
  // int64 crosses the wire as a string; the panel converts it at the edge.
  assert.equal(page.pageInfo.totalItems, '5');

  const one = await retrieveExpertTeam('team.legal-review');
  assert.equal(one.teamId, 'team.legal-review');
  assert.deepEqual(calls.retrieve, ['team.legal-review']);
});

test('expert-team service replaces role codes through the generated method', async () => {
  const calls: { teamId: string; body: unknown }[] = [];
  configureAgentsAdminRuntime({
    getBackendSdkClient: () => ({
      ai: {
        agents: {
          expertTeams: {
            list: async () => ({
              items: [team()],
              pageInfo: { mode: 'offset', page: 1, pageSize: 20, totalItems: '1', totalPages: 1, hasMore: false },
            }),
            retrieve: async (teamId: string) => team({ teamId }),
          },
          expertTeamRoles: {
            update: async (teamId: string, body: unknown) => {
              calls.push({ teamId, body });
              return team({ teamId, allowedRoleCodes: ['org_finance'] });
            },
          },
        },
      },
    }) as never,
  });

  const updated = await updateExpertTeamRoles('team.product-launch', ['org_finance']);
  assert.equal(updated.teamId, 'team.product-launch');
  assert.deepEqual(calls, [{
    teamId: 'team.product-launch',
    body: { allowedRoleCodes: ['org_finance'] },
  }]);
});

test('expert-team service creates, replaces and deletes through the generated methods', async () => {
  const calls: { action: string; teamId?: string; body?: unknown }[] = [];
  configureAgentsAdminRuntime({
    getBackendSdkClient: () => ({
      ai: {
        agents: {
          expertTeams: {
            create: async (body: { teamId?: string }) => {
              calls.push({ action: 'create', body });
              return team({ teamId: body.teamId });
            },
            update: async (teamId: string, body: unknown) => {
              calls.push({ action: 'update', teamId, body });
              return team({ teamId });
            },
            delete: async (teamId: string) => {
              calls.push({ action: 'delete', teamId });
            },
          },
        },
      },
    }) as never,
  });

  const body = {
    teamId: 'team.quality',
    name: '质量保障团',
    description: '把关发布质量',
    goal: '给出发布结论',
    deliveryRequirements: '一份验收清单',
    coordinatorMode: 'template' as const,
    coordinatorTemplateId: 'technical' as const,
    allowedRoleCodes: [],
    members: [{ expertSlug: 'design-ui', duty: '体验评审', instructions: '检查流程' }],
  };
  const created = await createExpertTeam(body);
  assert.equal(created.teamId, 'team.quality');
  const replaced = await updateExpertTeam('team.quality', body);
  assert.equal(replaced.teamId, 'team.quality');
  await deleteExpertTeam('team.quality');
  assert.deepEqual(calls.map((call) => call.action), ['create', 'update', 'delete']);
  assert.equal(calls[1]?.teamId, 'team.quality');
  assert.equal(calls[2]?.teamId, 'team.quality');
});
test('expert-team service fails readably when the client omits the catalog', async () => {
  configureAgentsAdminRuntime({
    getBackendSdkClient: () => ({ ai: { agents: {} } }) as never,
  });
  await assert.rejects(
    () => listExpertTeams(),
    /bound backend client does not expose ai\.agents\.expertTeams/u,
  );
});

test('the team table renders the catalog fields an operator inspects', () => {
  const html = renderToStaticMarkup(createElement(ExpertTeamsTable, {
    copy: AGENT_ADMIN_COPY.zh,
    teams: [team()],
    divisions: [],
    loading: false,
    error: null,
    onEdit: () => undefined,
    onDelete: () => undefined,
  }));
  assert.match(html, /产品发布专家团/u);
  assert.match(html, /team\.product-launch/u);
  // A team without an authored division reads as cross-division, not blank.
  assert.match(html, /跨领域/u);
  assert.match(html, /发布一个通过验收的产品版本。/u);
  // Two members, template coordinator with its template label.
  assert.match(html, />2</u);
  assert.match(html, /模板 · 产品/u);
  // The row offers maintenance, not a read-only peek.
  assert.match(html, /编辑/u);
  assert.match(html, /删除/u);
});

test('the team table states loading, empty and failure separately', () => {
  const render = (props: Partial<Parameters<typeof ExpertTeamsTable>[0]>) =>
    renderToStaticMarkup(createElement(ExpertTeamsTable, {
      copy: AGENT_ADMIN_COPY.zh,
      teams: [],
      divisions: [],
      loading: false,
      error: null,
      onEdit: () => undefined,
      onDelete: () => undefined,
      ...props,
    }));
  assert.match(render({ loading: true }), /正在加载专家团/u);
  assert.match(render({}), /当前租户还没有专家团/u);
  const failed = render({ error: 'network down' });
  assert.match(failed, /专家团加载失败/u);
  assert.match(failed, /network down/u);
});

test('the experts page has no title header band and creates from the tab strip actions', () => {
  // Node has no document, so the page copy resolves to English; the zh title
  // band copy is asserted absent in both locales by its class and text.
  configureAgentsAdminRuntime({
    getBackendSdkClient: () =>
      ({
        ai: {
          agents: {
            list: async () => ({
              items: [],
              pageInfo: {
                mode: 'offset',
                page: 1,
                pageSize: 20,
                totalItems: '0',
                totalPages: 0,
                hasMore: false,
                nextCursor: null,
              },
            }),
          },
        },
      }) as never,
  });

  const html = renderToStaticMarkup(createElement(AgentsAdminPage));

  // The pre-tabs title/description header band must not return: the tab strip
  // and the host breadcrumb already name the page, exactly like plugins.
  assert.equal(html.includes('admin-page-header'), false);
  assert.equal(html.includes('通过后台管理接口维护的受管 Agent'), false);

  // The create action lives in the tab strip's right-hand action region,
  // between the bulk buttons and the tab panel, not in a page header.
  const actionsIndex = html.indexOf('admin-page-tabs__actions');
  const panelIndex = html.indexOf('admin-page-tabs__panel');
  const createIndex = html.indexOf(AGENT_ADMIN_COPY.en.actions.newAgent);
  assert.ok(actionsIndex >= 0 && panelIndex > actionsIndex);
  assert.ok(createIndex > actionsIndex && createIndex < panelIndex);
  assert.ok(html.slice(actionsIndex, panelIndex).includes('admin-button--primary'));
});
