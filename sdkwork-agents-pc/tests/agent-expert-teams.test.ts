import assert from 'node:assert/strict';
import test from 'node:test';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  configureAgentsAdminRuntime,
  listExpertTeams,
  retrieveExpertTeam,
  updateExpertTeamRoles,
} from '../packages/sdkwork-agents-pc-admin/src/agentsAdminService';
import { AGENT_ADMIN_COPY } from '../packages/sdkwork-agents-pc-admin/src/agentAdminCopy';
import { ExpertTeamsTable } from '../packages/sdkwork-agents-pc-admin/src/expertTeamsPanel';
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
    tags: ['product', 'launch'],
    goal: '发布一个通过验收的产品版本。',
    constraints: '不改变既有定价策略。',
    deliveryRequirements: '交付产品说明、验收清单与发布计划。',
    examples: ['发布一个订阅套餐'],
    coordinatorMode: 'template',
    coordinatorTemplateId: 'product',
    coordinatorPrompt: '',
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

test('expert-team service replaces role codes through the client http face', async () => {
  const calls: { path: string; options: unknown }[] = [];
  configureAgentsAdminRuntime({
    getBackendSdkClient: () => ({
      http: {
        request: async (path: string, options: unknown) => {
          calls.push({ path, options });
          return team({ teamId: 'team.product-launch' });
        },
      },
      ai: {
        agents: {
          expertTeams: {
            list: async () => ({
              items: [team()],
              pageInfo: { mode: 'offset', page: 1, pageSize: 20, totalItems: '1', totalPages: 1, hasMore: false },
            }),
            retrieve: async (teamId: string) => team({ teamId }),
          },
        },
      },
    }) as never,
  });

  const updated = await updateExpertTeamRoles('team.product-launch', ['org_finance']);
  assert.equal(updated.teamId, 'team.product-launch');
  assert.deepEqual(calls, [{
    path: '/backend/v3/api/ai/expert_teams/team.product-launch/roles',
    options: {
      method: 'PUT',
      body: { allowedRoleCodes: ['org_finance'] },
      sdkworkUnwrapKind: 'item',
    },
  }]);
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
    loading: false,
    error: null,
    onView: () => undefined,
  }));
  assert.match(html, /产品发布专家团/u);
  assert.match(html, /team\.product-launch/u);
  assert.match(html, /发布一个通过验收的产品版本。/u);
  // Two members, template coordinator with its template label.
  assert.match(html, />2</u);
  assert.match(html, /模板 · 产品/u);
  assert.match(html, /查看/u);
});

test('the team table states loading, empty and failure separately', () => {
  const render = (props: Partial<Parameters<typeof ExpertTeamsTable>[0]>) =>
    renderToStaticMarkup(createElement(ExpertTeamsTable, {
      copy: AGENT_ADMIN_COPY.zh,
      teams: [],
      loading: false,
      error: null,
      onView: () => undefined,
      ...props,
    }));
  assert.match(render({ loading: true }), /正在加载专家团/u);
  assert.match(render({}), /当前租户还没有专家团/u);
  const failed = render({ error: 'network down' });
  assert.match(failed, /专家团加载失败/u);
  assert.match(failed, /network down/u);
});
