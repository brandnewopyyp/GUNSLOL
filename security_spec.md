# VOID.LOL Security Specification (Payload-First TDD)

## 1. Data Invariants
1. **Identity Isolation**: Private PII (`email`, `role`, `membershipTier`, `twoFactorEnabled`) lives exclusively under `/users/{uid}/private/account` and is readable/writable only by the verified owner or an administrator. Public `/profiles/{uid}` never stores PII.
2. **Username Uniqueness & Impersonation Guard**: Every username claim under `/usernames/{username}` must match `^[a-z0-9_\-]{1,32}$`, cannot overwrite an existing claim owned by another user, and cannot claim reserved platform/staff identifiers (`admin`, `staff`, `mod`, `support`, `void`, `system`, `api`, `dashboard`, `login`, `register`, `pricing`, `features`, `leaderboard`, `help`, `terms`, `privacy`, `report`).
3. **Privilege & Entitlement Locking**: Normal users cannot set `role != 'user'`, cannot set `membershipTier != 'free'` on account creation, and cannot self-grant `earnedBadges`, `isSuspended`, or admin records. Premium elevation on client requires atomic `getAfter` validation against an active `/redeemCodes/{code}` increment.
4. **Immutable Ownership & Server Timestamps**: `uid` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. **Bounded Arrays & Strict Keys**: Every write validates `keys().hasAll(...)` and `keys().hasOnly(...)` and constrains list sizes and string lengths to block shadow fields and resource-exhaustion payloads.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Escalation**: `setDoc('/admins/attackerUid', { uid: 'attackerUid', role: 'owner', ... })` by non-admin.
2. **Self-Premium Bypass**: `updateDoc('/users/attackerUid/private/account', { membershipTier: 'premium' })` without valid atomic redeem code batch.
3. **Shadow Field Injection**: `setDoc('/profiles/attackerUid', { ..., earnedBadges: ['staff', 'verified'], shadowFlag: true })`.
4. **PII Cross-Read**: `getDoc('/users/victimUid/private/account')` by non-owner authenticated user.
5. **Email Spoofing**: Request with unverified `email_verified: false` claiming bootstrap admin email.
6. **Username Hijack**: `setDoc('/usernames/taken', { uid: 'attackerUid', ... })` when `/usernames/taken` already belongs to `victimUid`.
7. **Reserved Username Claim**: `setDoc('/usernames/admin', { uid: 'attackerUid', ... })` by non-admin.
8. **ID Poisoning**: Document ID > 128 chars or containing `../` / special characters.
9. **Arbitrary Profile Tampering via Counter Update**: Updating `bio` or `earnedBadges` alongside `viewsCount` as an unauthenticated visitor.
10. **Audit Log Forgery**: Non-admin creating or modifying `/auditLogs/{logId}` or admin attempting `update`/`delete` on immutable audit log.
11. **Report Status Tampering**: Normal user creating a report with `status: 'resolved'` or modifying an existing report status.
12. **Blanket Collection Scraping**: Unauthenticated or non-owner `list` query against `/users/{uid}/private`, `/analyticsEvents`, `/reports`, or `/redeemCodes`.
