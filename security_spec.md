# Security Specification & Payload-First TDD

## 1. Data Invariants
1. A `UserProfile` at `/users/{userId}` can only be read, created, or updated by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`), and `uid` inside the payload must equal `userId`.
2. A `GameScore` at `/users/{userId}/scores/{gameId}` can only be read, listed, created, or updated by the verified owner of the parent `/users/{userId}` document (`exists(/databases/$(database)/documents/users/$(userId))`).
3. `gameId` must be one of `["snake", "memory", "whack", "tictactoe"]`, matching the path `{gameId}`.
4. `highScore` and `gamesPlayed` are bounded integers (`0 <= highScore <= 1000000`, `1 <= gamesPlayed <= 1000000`), and `highScore` cannot decrease on update (`incoming().highScore >= existing().highScore`).
5. `createdAt` and `uid` / `userId` / `gameId` are immutable after creation; timestamps must match `request.time`.
6. A `LeaderboardEntry` at `/leaderboard/{entryId}` contains NO PII (no `email`), must have `entryId == request.auth.uid + '_' + incoming().gameId`, requires parent `/users/$(request.auth.uid)` to exist, is readable by signed-in players (`highScore >= 0`), and is writable only by the verified owner without decreasing `highScore`.

## 2. Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/users/u1` or `/leaderboard/u1_snake`.
2. Cross-user read on `/users/u2` while signed in as `u1`.
3. Unverified email write on `/users/u1` or `/leaderboard/u1_snake` (`email_verified: false`).
4. Identity spoofing on create `/leaderboard/u2_snake` with `{ userId: "u2", ... }` while signed in as `u1`.
5. Shadow field injection on `/leaderboard/u1_snake` with `{ ..., email: "leak@example.com" }`.
6. Oversized document ID on `/users/<129-char-id>`.
7. Oversized `displayName` (> 80 chars) on `/leaderboard/u1_snake`.
8. Spoofed `createdAt` or `updatedAt` timestamp not equal to `request.time`.
9. Mutating immutable `userId` or `gameId` on `/leaderboard/u1_snake` update.
10. Creating `/users/u1/scores/snake` or `/leaderboard/u1_snake` without existing parent `/users/u1`.
11. Mismatched `entryId` (`"custom_id"`) vs `${userId}_${gameId}` on `/leaderboard`.
12. Decreasing `highScore` or injecting negative/overflow score (`-5` or `99999999`) on `/leaderboard/u1_snake`.
