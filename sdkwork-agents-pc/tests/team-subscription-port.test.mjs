/**
 * Behaviour contract for the Agents organization (team) subscription port.
 *
 * The port is the only place that turns membership-, IAM-, and order-owned SDK
 * answers into the shared team surface view models, so these tests pin the
 * mapping (not the transport): overview and seat ledger, IAM roster and own
 * memberships, team packages and billing-cycle groups, the order checkout
 * hand-off, and the normalized failure vocabulary the shared surface renders.
 *
 * Written against stub clients instead of generated SDK types: the port depends
 * on the generated clients structurally, and the stubs prove that no host wiring
 * detail leaks into the shared surface contract.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { register } from 'node:module';

// The shared subscription contract barrel reaches component packages that import
// their own stylesheet; the adapter test needs the values, not the CSS.
register('./css-stub-loader.mjs', import.meta.url);
const { createAgentsTeamSubscriptionPort } = await import(
  '../src/bootstrap/agentsTeamSubscriptionPort.ts'
);

const OVERVIEW = {
  autoAssignSeat: false,
  hasSubscription: true,
  organizationBindingStatus: 'bound',
  organizationId: 'org-1',
  seatPolicy: 'strict',
  seatsAvailable: 3,
  seatsPurchased: 5,
  seatsUsed: 2,
};

const TEAM_PACKAGE = {
  id: '9001',
  name: 'Team annual',
  packageGroupId: 'group-1',
  planId: 'plan-1',
  planRank: '2',
  price: '1000',
  recommended: true,
  recurrenceCycle: 'year',
  seatMax: '50',
  seatMin: '2',
  seatPointsAmount: '100',
  sortWeight: '1',
};

const TEAM_GROUP = {
  id: 'group-1',
  name: 'Continuous annual',
  billingCycle: 'year',
  packages: [TEAM_PACKAGE],
};

function createHarness(overrides = {}) {
  const calls = [];
  const membershipClient = {
    memberships: {
      packageGroups: {
        list: async (params) => {
          calls.push(['packageGroups.list', params]);
          return { items: [TEAM_GROUP], pageInfo: { hasMore: false } };
        },
      },
      packages: {
        list: async (params) => {
          calls.push(['packages.list', params]);
          return { items: [TEAM_PACKAGE], pageInfo: { hasMore: false } };
        },
      },
      teamSeats: {
        allocate: async () => ({ items: [{ seatNo: 1, userId: 'u-1' }] }),
        create: async (body) => ({ seatNo: 3, userId: body.userId }),
        delete: async (userId) => {
          calls.push(['teamSeats.delete', userId]);
        },
        list: async (params) => {
          calls.push(['teamSeats.list', params]);
          return {
            items: [{ assignedAt: '2026-01-01T00:00:00Z', membershipId: 'm-1', seatNo: 1, userId: 'u-1' }],
            pageInfo: { hasMore: false, page: params.page, pageSize: params.pageSize },
          };
        },
        policy: {
          update: async (body) => {
            calls.push(['teamSeats.policy.update', body]);
            return { ...OVERVIEW, autoAssignSeat: body.autoAssignSeat, seatPolicy: body.seatPolicy };
          },
        },
        reconcile: async () => ({ revokedCount: 0, seatsPurchased: 5, seatsUsed: 2 }),
      },
      teamSubscription: {
        bind: async (body) => {
          calls.push(['teamSubscription.bind', body]);
          return { ...OVERVIEW, organizationId: body.organizationId };
        },
        retrieve: async () => OVERVIEW,
      },
    },
  };
  const appbaseClient = {
    iam: {
      organizationMemberships: {
        list: async (params) => {
          calls.push(['organizationMemberships.list', params]);
          return {
            items: [{ membershipKind: 'owner', organizationId: 'org-1', status: 'active' }],
            pageInfo: { hasMore: false, page: 1, pageSize: params.pageSize },
          };
        },
      },
      organizations: {
        list: async (params) => {
          calls.push(['organizations.list', params]);
          return { items: [{ id: 'org-1', name: 'Acme' }], pageInfo: { hasMore: false } };
        },
        members: {
          list: async (organizationId, params) => {
            calls.push(['organizations.members.list', { organizationId, params }]);
            return {
              items: [
                {
                  displayName: 'Ada',
                  email: 'ada@example.com',
                  membershipId: 'm-1',
                  membershipKind: 'owner',
                  userId: 'u-1',
                },
              ],
              pageInfo: { hasMore: false, page: params.page, pageSize: params.pageSize, totalItems: '1' },
            };
          },
        },
        tree: { retrieve: async () => ({}) },
      },
    },
  };
  const checkoutService = {
    createCheckout: async (input) => {
      calls.push(['createCheckout', input]);
      return {
        amountCny: 1000,
        expiresAt: '2026-02-01T00:00:00Z',
        orderId: 'order-1',
        qrCode: 'weixin://qr/1',
        status: 'pending',
      };
    },
    getCheckoutStatus: async (orderId) => {
      calls.push(['getCheckoutStatus', orderId]);
      return { amountCny: 1000, orderId, status: 'completed' };
    },
  };

  const port = createAgentsTeamSubscriptionPort({
    checkoutService: 'checkoutService' in overrides ? overrides.checkoutService : checkoutService,
    getAppbaseClient: () => overrides.appbaseClient ?? appbaseClient,
    getMembershipClient: () => overrides.membershipClient ?? membershipClient,
    switchOrganization: async (organizationId) => {
      calls.push(['switchOrganization', organizationId]);
      if (overrides.switchError) {
        throw overrides.switchError;
      }
    },
  });

  return { calls, port };
}

test('maps membership-owned overview, seats, packages, and price groups', async () => {
  const { calls, port } = createHarness();

  assert.equal((await port.getOverview()).seatsPurchased, 5);

  const seats = await port.listSeatAssignments(3);
  assert.deepEqual(seats, [
    { assignedAt: '2026-01-01T00:00:00Z', membershipId: 'm-1', seatNo: 1, userId: 'u-1' },
  ]);
  assert.deepEqual(calls.at(-1), ['teamSeats.list', { page: 1, pageSize: 100 }]);

  const packages = await port.listPackages();
  assert.deepEqual(packages, [TEAM_PACKAGE]);
  assert.deepEqual(calls.at(-1), [
    'packages.list',
    { audience: 'team', category: 'token', page: 1, pageSize: 200 },
  ]);

  const groups = await port.listPackageGroups();
  assert.deepEqual(groups, [TEAM_GROUP]);
  assert.deepEqual(calls.at(-1), [
    'packageGroups.list',
    { audience: 'team', category: 'token', page: 1, pageSize: 200 },
  ]);
});

test('composes the IAM roster, own memberships, and organization name', async () => {
  const { port } = createHarness();

  const roster = await port.listRosterPage({ organizationId: 'org-1', page: 1, pageSize: 200, q: 'ada' });
  assert.equal(roster.total, 1);
  assert.equal(roster.hasMore, false);
  assert.equal(roster.items[0].userId, 'u-1');

  const own = await port.listOwnMemberships();
  assert.deepEqual(own, [{ isPrimary: false, organizationId: 'org-1', role: 'owner', status: 'active' }]);

  assert.equal(await port.loadOrganizationName('org-1'), 'Acme');
});

test('hands team checkout to the order-owned service with the seat quantity', async () => {
  const { calls, port } = createHarness();

  const payment = await port.startCheckout({ action: 'purchase', packageId: '9001', seats: 4 });
  assert.deepEqual(payment, {
    amountCny: 1000,
    expiresAt: '2026-02-01T00:00:00Z',
    orderId: 'order-1',
    qrCode: 'weixin://qr/1',
    status: 'pending',
  });
  assert.deepEqual(calls.at(-1), [
    'createCheckout',
    {
      action: 'purchase',
      packageId: 9001,
      paymentMethod: 'WECHAT',
      paymentProduct: 'mobile_cashier_h5',
      quantity: 4,
    },
  ]);

  const status = await port.getCheckoutStatus('order-1');
  assert.equal(status.status, 'completed');
});

test('rejects a package id that cannot round-trip through the order contract', async () => {
  const { port } = createHarness();

  await assert.rejects(
    port.startCheckout({ action: 'purchase', packageId: 'not-a-number', seats: 2 }),
    (error) => error.name === 'SdkworkTeamSubscriptionError' && error.reason === 'unknown',
  );
});

test('reports checkout as unavailable when no order service was injected', async () => {
  const { port } = createHarness({ checkoutService: undefined });

  await assert.rejects(
    port.startCheckout({ action: 'purchase', packageId: '9001', seats: 2 }),
    (error) => error.name === 'SdkworkTeamSubscriptionError'
      && /checkout service is not available/u.test(error.message),
  );
});

test('normalizes SDK problem reasons into the shared team error vocabulary', async () => {
  const { port } = createHarness({
    membershipClient: {
      memberships: {
        teamSubscription: {
          retrieve: async () => {
            throw { problem: { detail: 'no free seat', reason: 'seat_capacity_exceeded', status: 409 } };
          },
        },
      },
    },
  });

  await assert.rejects(
    port.getOverview(),
    (error) => error.name === 'SdkworkTeamSubscriptionError'
      && error.reason === 'seat_capacity_exceeded'
      && error.httpStatus === 409,
  );
});

test('asks for a fresh organization sign-in when the switch cannot continue', async () => {
  const { port } = createHarness({
    switchError: { problem: { detail: 'sign in again', status: 400 } },
  });

  await assert.rejects(
    port.switchOrganization('org-2'),
    (error) => error.name === 'SdkworkTeamSubscriptionError'
      && error.reason === 'organization_sign_in_required',
  );
});

test('binds an unbound subscription and updates the seat policy', async () => {
  const { calls, port } = createHarness();

  assert.equal((await port.bindOrganization('org-2')).organizationId, 'org-2');
  assert.deepEqual(calls.at(-1), ['teamSubscription.bind', { organizationId: 'org-2' }]);

  const updated = await port.updateSeatPolicy({ autoAssignSeat: true, seatPolicy: 'flex_overflow' });
  assert.equal(updated.autoAssignSeat, true);
  assert.equal(updated.seatPolicy, 'flex_overflow');

  const allocated = await port.allocateSeats();
  assert.deepEqual(allocated, [{ seatNo: 1, userId: 'u-1' }]);

  const reconciled = await port.reconcileSeats();
  assert.deepEqual(reconciled, { revokedCount: 0, seatsPurchased: 5, seatsUsed: 2 });
});
