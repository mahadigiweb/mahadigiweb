# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Admin Authority**: Only the bootstrapped admin (`mydigiweb111@gmail.com`, `email_verified == true`) or records in `/admins/{uid}` can create/update/delete categories, products, updates, site settings, officer profiles, public representative directory entries, approve sales, or reset officer wallets on salary payout.
2. **Sales Officer Wallet Integrity**: Officers can never modify `walletBalance`, `totalEarned`, `totalPaid`, `isActive`, `district`, `taluka`, or `email`. Only an Admin can increment `walletBalance` upon approving a `pending` sale or reset `walletBalance` to `0` upon recording a `salary_payouts` document.
3. **Sale Approval Integrity**: An officer can only create a `sales` document with `status == 'pending'`, `officerUid == request.auth.uid`, referencing an existing active officer document owned by `request.auth.uid`. Officers cannot create pre-approved sales or mutate their own sales after submission.
4. **PII Isolation**:
   - Customer PII (`customerName`, `customerPhone`, `address`) lives exclusively in `/orders/{orderId}` and `/sales/{saleId}`, never readable publicly.
   - Public order status lookup uses `/order_tracking/{orderCode}` (containing zero customer PII) with `allow get` by exact `orderCode` and `allow list: if isAdmin();` to prevent scraping.
   - Public Taluka representative lookup uses `/public_representatives/{officerId}` (only `name`, `phone`, `district`, `taluka`, `officerCode`, `isActive`), keeping officer `email`, `walletBalance`, `totalEarned`, and `totalPaid` isolated in `/officers/{officerId}`.
5. **Atomicity Guarantee**: Creating a `/orders/{orderCode}` document requires atomically creating `/order_tracking/{orderCode}` (`existsAfter`), and creating a `/salary_payouts/{payoutId}` requires atomically updating `/officers/{officerId}`.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps on write must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Approved Sale**: Officer submits `/sales/s1` with `status: "approved"` and `commissionAmount: 50000`. -> **DENIED** (`status == 'pending'` enforced).
2. **Wallet Self-Credit**: Officer sends `updateDoc` on `/officers/{officerId}` incrementing `walletBalance: 99999`. -> **DENIED** (Officer update strictly limited to linking empty `uid`).
3. **Shadow Field Injection**: User creates `/orders/MH-100` with extra ghost field `isPaid: true` or `adminOverride: true`. -> **DENIED** (`keys().hasOnly(...)` enforced).
4. **Email Spoofing**: Unverified account (`email_verified: false`) matching admin email attempts write to `/products/p1`. -> **DENIED** (`request.auth.token.email_verified == true` enforced).
5. **ID Poisoning**: Attacker requests write to `/orders/${'a'.repeat(500)}`. -> **DENIED** (`isValidId` regex & size <= 128).
6. **Officer Impersonation**: Officer A submits `/sales/s2` with `officerUid` set to Officer B's UID. -> **DENIED** (`incoming().officerUid == request.auth.uid`).
7. **PII Order Scraping**: Unauthenticated user or Customer A calls `list` on `/orders` or `/order_tracking`. -> **DENIED** (`allow list` restricted to owner/assigned officer/admin on `/orders`, admin-only on `/order_tracking`).
8. **Officer Wallet Snooping**: Officer A calls `get` or `list` on `/officers` without matching `uid`/`email`. -> **DENIED** (`resource.data.uid == request.auth.uid`).
9. **Terminal State Tampering**: Officer attempts to update an `approved` sale back to `pending` or change `commissionAmount`. -> **DENIED** (Officers have no update permission on `sales`).
10. **Timestamp Backdating**: User submits `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`. -> **DENIED** (`incoming().createdAt == request.time`).
11. **Orphaned Order Without Tracking**: Customer writes `/orders/ORD1` without batched `/order_tracking/ORD1`. -> **DENIED** (`existsAfter(/databases/$(database)/documents/order_tracking/$(orderId))`).
12. **Self-Admin Escalation**: Authenticated non-admin user writes `/admins/{uid}`. -> **DENIED** (`isAdmin()` required).
