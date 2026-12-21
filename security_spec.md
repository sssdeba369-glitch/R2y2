# R2Y2 Workspace Security Specification

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: All user data lives strictly under `/users/{userId}/...`. PII (`email`) is isolated in `/users/{userId}/private/profile`, readable and writable only by the verified owner (`request.auth.uid == userId`).
2. **Verified Identity**: Every write requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `ownerId` / `uid` and `createdAt` cannot be modified after creation. `createdAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update.
4. **Path Variable Hardening**: Every document ID (`userId`, `siteId`, `taskId`, `docId`, `entryId`, `linkId`, `threadId`) must match `^[a-zA-Z0-9_\-]+$` and `<= 128` characters.
5. **Strict Key & Size Enforcement**: Every entity helper verifies `keys().hasAll(...)` and `keys().hasOnly(...)`, plus exact field types and max string lengths matching `firebase-blueprint.json`. Every `update` action explicitly declares `affectedKeys().hasOnly(...)` and calls `isValid[Entity](incoming())`.
6. **Secure List Queries**: Every `allow list` rule enforces `resource.data.ownerId == request.auth.uid` directly in the rule.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Site Create**: `auth = null`, write to `/users/u1/sites/s1`.
2. **Cross-Tenant Read/List**: `auth = u2`, read/list `/users/u1/sites`.
3. **OwnerId Spoofing**: `auth = u1`, create `/users/u1/sites/s1` with `ownerId: "u2"`.
4. **Shadow Field Injection (Ghost Key)**: `auth = u1`, create `/users/u1/tasks/t1` including `isAdmin: true`.
5. **PII Leak Attempt**: `auth = u2`, `get` `/users/u1/private/profile`.
6. **ID Poisoning**: `auth = u1`, create `/users/u1/sites/bad$id..1500chars` failing `isValidId()`.
7. **Timestamp Forgery**: `auth = u1`, create `/users/u1/docs/d1` with client-forged `createdAt` instead of `serverTimestamp()`.
8. **Immutable Field Mutation**: `auth = u1`, update `/users/u1/sites/s1` changing `ownerId` or `createdAt`.
9. **Value Type / Size Poisoning**: `auth = u1`, update `/users/u1/docs/d1` with `content` > 20,000 chars or `wordCount: "100"`.
10. **Invalid URL Injection**: `auth = u1`, create `/users/u1/shortLinks/l1` with `targetUrl: "javascript:alert(1)"`.
11. **Negative Financial Amount**: `auth = u1`, create `/users/u1/ledger/e1` with `amount: -500`.
12. **Unverified Email Write**: `auth = u1` with `email_verified: false`, write to `/users/u1/tasks/t1`.
