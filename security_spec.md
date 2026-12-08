# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Admin Authority**: Only the bootstrapped admin (`mydigiweb111@gmail.com`, `email_verified == true`) or records in `/admins/{uid}` can create/update/delete CMS content (`portal_config`, `portal_slides`, `portal_services`, `portal_packages`, `portal_demos`), approve/reject Sales Officer registrations, toggle officer active/inactive status, approve/reject submitted work logs, reset officer balances to ₹0 on salary payout, or update `portal_admin_access`.
2. **Sales Officer Registration & Login Integrity**:
   - New Sales Officer self-registration MUST enforce `approvalStatus == 'Pending'`, `isActive == false`, `payableBalance == 0`, `totalSettled == 0`, and atomic creation of matching `portal_officer_lookup/{loginId}` & `portal_officer_email/{emailKey}` documents.
   - Public `list` on `portal_executives`, `portal_officer_lookup`, `portal_officer_email`, and `portal_admin_access` is strictly forbidden (only `isAdmin()` can list them) to prevent scraping officer phone/email lists or password hashes.
3. **Sales Officer Work Submission Integrity**:
   - Officers can only create `portal_work_logs` with `status == 'Pending'`, `rejectionReason == ''`, referencing an existing `portal_executives/{executiveId}` whose `isActive == true` and `approvalStatus == 'Approved'`.
   - Officers can never modify `payableBalance`, `totalSettled`, `approvalStatus`, or `isActive`, and cannot approve/reject their own work logs.
4. **Password Reset Scoping**:
   - Non-admin updates to `portal_executives/{execId}` and `portal_officer_lookup/{loginId}` are strictly limited via `affectedKeys().hasOnly(['passwordHash', 'updatedAt'])` and immutable `loginId`, `approvalStatus`, `isActive`, `payableBalance`, and `totalSettled`.
5. **Temporal Integrity & Payload Bounds**: All server-synced timestamps (`updatedAt` / `createdAt`) equal `request.time`, all document IDs match `^[a-zA-Z0-9_\-]+$`, and all strings/arrays have strict size limits.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Approved Sale**: Officer submits `/sales/s1` or `/portal_work_logs/w1` with `status: "Approved"` / `"approved"`. -> **DENIED**.
2. **Wallet Self-Credit**: Officer sends `updateDoc` on `/portal_executives/{execId}` incrementing `payableBalance: 99999`. -> **DENIED** (`affectedKeys().hasOnly(['passwordHash', 'updatedAt'])` enforced for non-admins).
3. **Self-Activated Registration**: Unauthenticated registrant submits `/portal_executives/e1` with `approvalStatus: "Approved"` or `isActive: true`. -> **DENIED**.
4. **Shadow Field Injection**: User creates `/portal_work_logs/w1` or `/orders/MH-100` with extra ghost field `adminOverride: true`. -> **DENIED** (`keys().hasOnly(...)` enforced).
5. **Email Spoofing**: Unverified account (`email_verified: false`) matching admin email attempts write to `/portal_services/s1`. -> **DENIED** (`request.auth.token.email_verified == true` enforced).
6. **ID Poisoning**: Attacker requests write to `/portal_work_logs/${'a'.repeat(500)}`. -> **DENIED** (`isValidId` regex & size <= 128).
7. **Officer Directory Scraping**: Unauthenticated user calls `list` on `/portal_executives`, `/portal_officer_lookup`, or `/portal_admin_access`. -> **DENIED** (`allow list: if isAdmin()`).
8. **Inactive Officer Work Submission**: Suspended/Pending officer tries creating `/portal_work_logs/w2`. -> **DENIED** (`isActive == true && approvalStatus == 'Approved'` verified via `get()`).
9. **Unauthorized CMS Overwrite**: Non-admin user attempts write to `/portal_config/main`, `/portal_services/*`, `/portal_packages/*`, `/portal_demos/*`, or `/portal_slides/*`. -> **DENIED** (`isAdmin()` required).
10. **Timestamp Backdating**: User submits arbitrary timestamp instead of `serverTimestamp()`. -> **DENIED** (`request.time` enforced).
11. **Unauthorized Admin Password Tampering**: Non-admin tries writing `/portal_admin_access/*`. -> **DENIED** (`isAdmin()` required).
12. **Self-Admin Escalation**: Authenticated non-admin user writes `/admins/{uid}`. -> **DENIED** (`isAdmin()` required).
