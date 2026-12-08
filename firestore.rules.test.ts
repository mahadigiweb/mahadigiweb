/**
 * Security Rules Verification Spec for महा Digiweb Portal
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
    name: 'Self-Approved Work / Sale',
    collection: 'portal_work_logs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Non-admin work log creation enforces status == "Pending".',
  },
  {
    id: 2,
    name: 'Wallet Self-Credit',
    collection: 'portal_executives',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Non-admin updates are strictly limited to passwordHash and updatedAt.',
  },
  {
    id: 3,
    name: 'Self-Activated Officer Registration',
    collection: 'portal_executives',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Non-admin registration enforces approvalStatus == "Pending", isActive == false, payableBalance == 0.',
  },
  {
    id: 4,
    name: 'Shadow Field Injection',
    collection: 'portal_work_logs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidPortalWorkLog enforces strict keys().hasOnly().',
  },
  {
    id: 5,
    name: 'Email Spoofing',
    collection: 'portal_services',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isAdmin() enforces request.auth.token.email_verified == true.',
  },
  {
    id: 6,
    name: 'ID Poisoning',
    collection: 'portal_work_logs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId enforces max 128 chars and ^[a-zA-Z0-9_\\-]+$.',
  },
  {
    id: 7,
    name: 'Officer Directory Scraping',
    collection: 'portal_executives',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list on portal_executives is restricted to isAdmin().',
  },
  {
    id: 8,
    name: 'Inactive Officer Work Submission',
    collection: 'portal_work_logs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Work log creation checks executive isActive == true and approvalStatus == "Approved".',
  },
  {
    id: 9,
    name: 'Unauthorized CMS Overwrite',
    collection: 'portal_config',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'All CMS collections require verified isAdmin().',
  },
  {
    id: 10,
    name: 'Timestamp Backdating',
    collection: 'portal_work_logs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'updatedAt must equal request.time.',
  },
  {
    id: 11,
    name: 'Unauthorized Admin Access Tampering',
    collection: 'portal_admin_access',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Only verified isAdmin() can write portal_admin_access.',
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
