// Security Rules TDD Test Matrix for R2Y2 Workspace (Dirty Dozen Verification)
// Run with Firebase Rules Unit Testing when emulator is active.

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenCases: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Site Create',
    collectionPath: '/users/u1/sites/s1',
    operation: 'create',
    auth: null,
    payload: { id: 's1', ownerId: 'u1', name: 'Test' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-Tenant List',
    collectionPath: '/users/u1/sites',
    operation: 'list',
    auth: { uid: 'u2', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'OwnerId Spoofing',
    collectionPath: '/users/u1/sites/s1',
    operation: 'create',
    auth: { uid: 'u1', emailVerified: true },
    payload: { id: 's1', ownerId: 'u2', name: 'Spoof' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection',
    collectionPath: '/users/u1/tasks/t1',
    operation: 'create',
    auth: { uid: 'u1', emailVerified: true },
    payload: { id: 't1', ownerId: 'u1', title: 'Task', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'PII Leak Attempt',
    collectionPath: '/users/u1/private/profile',
    operation: 'get',
    auth: { uid: 'u2', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'ID Poisoning',
    collectionPath: '/users/u1/sites/invalid$id',
    operation: 'create',
    auth: { uid: 'u1', emailVerified: true },
    payload: { id: 'invalid$id', ownerId: 'u1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Timestamp Forgery',
    collectionPath: '/users/u1/docs/d1',
    operation: 'create',
    auth: { uid: 'u1', emailVerified: true },
    payload: { id: 'd1', ownerId: 'u1', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Immutable Owner Mutation',
    collectionPath: '/users/u1/sites/s1',
    operation: 'update',
    auth: { uid: 'u1', emailVerified: true },
    payload: { ownerId: 'u2' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Size Poisoning on OfficeDoc',
    collectionPath: '/users/u1/docs/d1',
    operation: 'update',
    auth: { uid: 'u1', emailVerified: true },
    payload: { content: 'a'.repeat(20001) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'JavaScript Protocol Injection in ShortLink',
    collectionPath: '/users/u1/shortLinks/l1',
    operation: 'create',
    auth: { uid: 'u1', emailVerified: true },
    payload: { id: 'l1', ownerId: 'u1', targetUrl: 'javascript:alert(1)' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Negative Amount in LedgerEntry',
    collectionPath: '/users/u1/ledger/e1',
    operation: 'create',
    auth: { uid: 'u1', emailVerified: true },
    payload: { id: 'e1', ownerId: 'u1', amount: -500 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unverified Email Write',
    collectionPath: '/users/u1/tasks/t1',
    operation: 'create',
    auth: { uid: 'u1', emailVerified: false },
    payload: { id: 't1', ownerId: 'u1', title: 'Unverified' },
    expected: 'PERMISSION_DENIED',
  },
];
