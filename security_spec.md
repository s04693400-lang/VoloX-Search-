# VoloX Firestore Security Specification

## 1. Data Invariants
1. A `UserProfile` at `/users/{userId}` can only be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. User profiles contain PII (`email`) and are strictly isolated to the owner (no cross-user or blanket `isSignedIn()` reads).
3. `SearchRecord` documents at `/users/{userId}/searches/{searchId}` require the parent `/users/{userId}` document to exist (or be created in the same batch via `existsAfter`) and enforce `ownerId == request.auth.uid`.
4. All document IDs (`userId`, `searchId`) must match `^[a-zA-Z0-9_\\-]+$` and stay within `<= 128` characters.
5. All timestamps (`createdAt`, `updatedAt`) are strictly validated against `request.time`.

## 2. Adversarial Payloads ("Dirty Dozen")
1. Unauthenticated `get` on `/users/uid123` -> PERMISSION_DENIED.
2. Unverified email (`email_verified: false`) `create` on `/users/uid123` -> PERMISSION_DENIED.
3. Cross-user `get` on `/users/otherUid` -> PERMISSION_DENIED.
4. Cross-user `list` on `/users/otherUid/searches` -> PERMISSION_DENIED.
5. Identity spoofing (`uid: "otherUid"`) inside `/users/uid123` -> PERMISSION_DENIED.
6. Shadow field injection (`role: "admin"`, `isVerified: true`) on `/users/uid123` -> PERMISSION_DENIED.
7. Oversized `displayName` (`> 80` chars) on `/users/uid123` -> PERMISSION_DENIED.
8. Client-forged `createdAt` timestamp not equal to `request.time` -> PERMISSION_DENIED.
9. Updating immutable `uid` or `createdAt` on `/users/uid123` -> PERMISSION_DENIED.
10. Creating `/users/uid123/searches/s1` with `ownerId: "otherUid"` -> PERMISSION_DENIED.
11. Creating `/users/uid123/searches/s1` with invalid `mode: "invalid"` -> PERMISSION_DENIED.
12. Creating `/users/uid123/searches/bad$id` with invalid characters -> PERMISSION_DENIED.
