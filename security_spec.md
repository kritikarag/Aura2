# Aura Wall — Security Spec & Threat Model

## 1. Data Invariants
1. **No PII on the Wall**: `WallPost` and `WallReply` documents store only `authorId` (Firebase UID) and a random anonymous `alias` (e.g. `Quiet Fern`). Emails, real names, and phone numbers are never stored or exposed.
2. **Ownership & Take-Back**: Only the original author (`authorId == request.auth.uid`) or a verified admin can delete their own post or reply.
3. **Immutable Identity & Timestamps**: `authorId`, `alias`, `text`, `topic`, `seeking`, and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must equal `request.time`.
4. **Fixed Reaction & Topic Allowlists**: Topics, seeking choices, reaction kinds (`been_there`, `warmth`, `listening`, `not_alone`), and report reasons are strictly enumerated.
5. **Auto-Hide at 3 Reports**: Each user can submit at most one report doc at `/wallPosts/{postId}/reports/{uid}`. Creating it must atomically increment `reportCount` by exactly `1` on the parent post; when `reportCount >= 3`, `status` must transition to `'hidden'`.
6. **Terminal Hidden State**: Once `status == 'hidden'`, non-admins cannot react, reply, or report on that post, and `list` queries return only `status == 'visible'` documents.
7. **Atomic Interaction Sync**:
   - Reaction writes must match `existsAfter` / `getAfter` on the parent post (`reactionCounts` changes by `±1` per reaction doc change).
   - Reply creates must atomically increment parent `replyCount` by `1`.
   - Reply `beenThere` toggles must atomically change reply `beenThereCount` by `±1`.
8. **Query Enforcement**: `allow list` on `/wallPosts` strictly checks `resource.data.status == 'visible'` (or admin). Clients must query with `where('status', '==', 'visible')`.
9. **Path ID Hardening**: Single-document operations validate `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoofing on Post Create**: `{ authorId: "other-uid", alias: "Quiet Fern", ... }` → DENIED (`authorId == request.auth.uid`).
2. **Shadow / Ghost Field Injection**: `{ ...validPost, isVerified: true }` → DENIED (`keys().hasOnly(...)`).
3. **Unverified Email Write**: Valid post payload sent when `email_verified == false` → DENIED (`isVerifiedUser()`).
4. **Forged Timestamp**: `{ ...validPost, createdAt: "2020-01-01T00:00:00Z" }` → DENIED (`createdAt == request.time`).
5. **Oversized Post Text (DoW)**: `{ ...validPost, text: "a".repeat(2000) }` → DENIED (`text.size() <= 800`).
6. **Pre-inflated Counters on Create**: `{ ...validPost, reportCount: 0, replyCount: 99 }` → DENIED (`replyCount == 0 && reportCount == 0`).
7. **Invalid Reaction Kind**: Reaction doc `{ userId: uid, kind: "laughing" }` → DENIED (allowlist enum check).
8. **Poisoned Post Document ID**: Create `/wallPosts/bad$id!!<1500 chars>` → DENIED (`isValidId(postId)`).
9. **Sneaky Text Edit via React Update**: Updating `text` alongside `reactionCounts` → DENIED (`affectedKeys().hasOnly(['reactionCounts', 'updatedAt'])`).
10. **Duplicate Report Spam**: Creating `/wallPosts/{postId}/reports/{uid}` when it already exists or bumping `reportCount` by `+3` at once → DENIED (`reportCount == existing().reportCount + 1` and single-doc ID = `uid`).
11. **Interacting with Hidden Post**: Replying to or reacting on a post where `status == 'hidden'` → DENIED (terminal state gate).
12. **Blanket List Scraping of Hidden Posts**: Listing `/wallPosts` without `where('status', '==', 'visible')` → DENIED (`resource.data.status == 'visible'`).
