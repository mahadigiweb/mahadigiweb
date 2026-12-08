/**
 * Security Rules Verification Spec for Maharashtra Digital Services Portal
 * Validates the Dirty Dozen payloads against firestore.rules invariants.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list';
  expected: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Self-Approved Sale',
    collection: 'sales',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Non-admin sale creation enforces status == "pending".',
  },
  {
    id: 2,
    name: 'Wallet Self-Credit',
    collection: 'officers',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Officers can only link empty uid and updatedAt.',
  },
  {
    id: 3,
    name: 'Shadow Field Injection',
    collection: 'orders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidOrder enforces strict keys().hasOnly().',
  },
  {
    id: 4,
    name: 'Email Spoofing',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isAdmin() enforces request.auth.token.email_verified == true.',
  },
  {
    id: 5,
    name: 'ID Poisoning',
    collection: 'orders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId enforces max 128 chars and ^[a-zA-Z0-9_\\-]+$.',
  },
  {
    id: 6,
    name: 'Officer Impersonation',
    collection: 'sales',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().officerUid must equal request.auth.uid.',
  },
  {
    id: 7,
    name: 'PII Order Scraping',
    collection: 'orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list restricts queries to owner, assigned officer, or admin.',
  },
  {
    id: 8,
    name: 'Officer Wallet Snooping',
    collection: 'officers',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'allow get restricts officer PII and wallet to owner or admin.',
  },
  {
    id: 9,
    name: 'Terminal State Tampering',
    collection: 'orders',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Officers cannot update completed or cancelled orders.',
  },
  {
    id: 10,
    name: 'Timestamp Backdating',
    collection: 'sales',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'createdAt and updatedAt must equal request.time.',
  },
  {
    id: 11,
    name: 'Orphaned Order Without Tracking',
    collection: 'orders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'existsAfter requires atomic creation of order_tracking document.',
  },
  {
    id: 12,
    name: 'Self-Admin Escalation',
    collection: 'admins',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Only existing verified admins can write to /admins.',
  },
];
