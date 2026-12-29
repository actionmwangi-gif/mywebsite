# Security Specification — FGCK Shiloh Nakuru

## 1. Data Invariants
1. **Single-Admin Authority**: Only the sole verified admin (`request.auth.token.email == 'actionmwangi@gmail.com'` with `email_verified == true`) may create, edit, feature, unpublish, or delete videos and announcements. No secondary admin delegation collection exists.
2. **Draft Isolation**: Visitors and non-admin signed-in users can read (`get` / `list`) ONLY documents in `/videos` and `/announcements` where `visibility == 'published'`. Drafts remain invisible to non-admins.
3. **Master Gate on Subcollections**: Comments (`/videos/{videoId}/comments/{commentId}`), Amens (`/videos/{videoId}/amens/{uid}`), and RSVPs (`/announcements/{announcementId}/rsvps/{uid}`) are only accessible/creatable when the parent document exists and is `published` (or by the admin).
4. **Atomic Counter Integrity**: `amenCount` on `/videos/{videoId}` and `rsvpCount` on `/announcements/{announcementId}` can only be incremented by `+1` by a verified signed-in user in an atomic batch that simultaneously creates `/amens/{uid}` or `/rsvps/{uid}` (`existsAfter` + `!exists`).
5. **Identity Integrity & Immutability**: `authorUid` and `createdAt` are immutable after creation. `createdAt` and `updatedAt` must equal `request.time`.
6. **Strict Schema & Size Guards**: Every document enforces `keys().hasAll(...)` and `keys().hasOnly(...)` and strict string `.size()` bounds matching `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: Signed in with `actionmwangi@gmail.com` where `email_verified == false` attempting to create `/videos/vid_1`.
2. **Non-Admin Video Create**: Signed in verified community member attempting to create `/videos/vid_2`.
3. **Shadow Field Injection on Video**: Admin creating `/videos/vid_3` with an extra shadow key `isOfficial: true`.
4. **Oversized ID Poisoning**: Attempting to create `/videos/<150-char-id>` or `/videos/bad$id`.
5. **Client Timestamp Spoof**: Admin creating `/videos/vid_4` with `createdAt` set to a past client timestamp instead of `request.time`.
6. **Non-Admin Draft Read**: Visitor or member running `get` or `list` on `/videos` with `visibility == 'draft'`.
7. **Direct Amen Count Inflation**: Verified member updating `/videos/vid_1` with `amenCount: existing + 10` without creating `/amens/{uid}`.
8. **Duplicate Amen Bypass**: Verified member attempting to increment `amenCount` twice for the same video.
9. **Comment Identity Spoof**: Verified member creating `/videos/vid_1/comments/c1` with `authorUid: "someone_else"`.
10. **Comment on Draft Video**: Verified member attempting to comment on a video whose parent `visibility == 'draft'`.
11. **Secondary Admin Creation Attempt**: Any user attempting to write `/admins/{theirUid}` (blocked by default deny).
12. **Announcement RSVP Inflation**: Verified member updating `rsvpCount` on `/announcements/ann_1` without creating `/announcements/ann_1/rsvps/{uid}`.
