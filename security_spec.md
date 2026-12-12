# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Owner-Only Isolation**: Every `serverConnections/{connectionId}`, `savedScripts/{scriptId}`, and `users/{userId}` document is strictly scoped to its verified owner (`request.auth.uid`) with `email_verified == true`.
2. **No Stored Secrets**: `serverConnections` strictly disallows shadow fields (`password`, `privateKey`, `passphrase`) via `keys().hasOnly(...)`.
3. **Immutable Ownership & Creation Time**: `ownerId`, `uid`, and `createdAt` can never be changed after creation (`incoming().ownerId == existing().ownerId`, `incoming().createdAt == existing().createdAt`).
4. **Server-Side Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
5. **Path ID & Input Bounds**: All document IDs match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), and every string/number field enforces strict length, regex, enum, and port range constraints matching `firebase-blueprint.json`.
6. **PII Isolation**: `users/{userId}` disallows `list` queries and restricts `get`/`create`/`update` strictly to the matching authenticated user.

## 2. The "Dirty Dozen" Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated read on `serverConnections`**: `auth = null` listing `/serverConnections`.
2. **Shadow field on `serverConnections` create**: Including `password: "secret"` or `isAdmin: true`.
3. **Identity spoofing on `serverConnections` create**: Setting `ownerId: "other-user-uid"`.
4. **Unverified email write**: Authenticated token with `email_verified: false` creating a `savedScripts` doc.
5. **Cross-user `list` query**: User B querying `/savedScripts` without `where('ownerId', '==', uid)` or targeting User A's doc.
6. **Oversized document ID**: Creating `/serverConnections/${'a'.repeat(200)}`.
7. **Invalid port range**: Creating `serverConnections` with `port: 99999` or `port: 0`.
8. **Host command-injection characters**: Creating `serverConnections` with `host: "1.2.3.4; rm -rf /"`.
9. **Client-forged timestamp**: Creating `savedScripts` with `createdAt: new Date(0)` instead of `serverTimestamp()`.
10. **Mutating immutable `ownerId` on update**: Changing `ownerId` in an `update` call on `serverConnections`.
11. **Oversized script content**: Creating `savedScripts` with `content.length > 8000`.
12. **User PII enumeration**: Authenticated user trying to `list` `/users` or `get` `/users/otherUserId`.
