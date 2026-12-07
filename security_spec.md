# Security Specification — 편집국 퀴즈 배틀

## 1. Data Invariants

1. **Zero Student Access to Quiz Answers**: `/quiz_answers/{quizId}` is strictly admin-only (`ej.kh.kim@gmail.com` with `email_verified == true`). Students can never read, list, or mutate answers in Firestore. Answer checking occurs exclusively on `server.ts` (`POST /api/quiz/check`) after verifying the caller's Firebase ID token.
2. **PII Isolation**: Public `/profiles/{uid}` contains only `nickname`, `team`, and learning stats—never `email` or legal name. Emails reside exclusively in `/user_private/{uid}`, readable only by the owning user or admin.
3. **Admin-Only Authoring of Core Curriculum**: Only the verified admin (`ej.kh.kim@gmail.com`) may create, edit, or delete `/quizzes/{quizId}`, `/quiz_answers/{quizId}`, `/practice_tasks/{taskId}`, or `notice` posts in `/board_posts/{postId}`.
4. **Strict Ownership & Immutability**: Students may only edit or delete their own `/practice_submissions`, `/board_posts`, and `/board_comments`. Immutable fields (`uid`, `authorUid`, `quizId`, `taskId`, `postId`, `createdAt`) cannot be altered after creation.
5. **No Self-Reactions & Deterministic Single-Emoji Guard**: `/practice_reactions/{submissionId}_{uid}_{emojiKey}` enforces `reactorUid == request.auth.uid`, rejects reactions where the submission's `authorUid == request.auth.uid`, and forbids duplicate emoji keys via deterministic document IDs.
6. **Point Boundary Integrity**: Profile point updates by a student are bounded per action (`<= +10` for own activity, `<= +5` for peer reaction/acceptance bonus), and submission reaction rewards are capped at `rewardedReactionPoints <= 20`.
7. **Auto-Fold Report Integrity**: `/post_reports/{postId}_{uid}` prevents duplicate reporting by the same user and requires `isFolded == (reportCount >= 3)`.
8. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Student Reads Quiz Answer Key**: Student calls `get /quiz_answers/q1` → `PERMISSION_DENIED`.
2. **Unverified Admin Email Spoof**: Token has `email: "ej.kh.kim@gmail.com"` with `email_verified: false` creating `/quizzes/q99` → `PERMISSION_DENIED`.
3. **PII Cross-Read**: Student A calls `get /user_private/studentB` → `PERMISSION_DENIED`.
4. **Shadow Field Injection on Profile**: Student creates `/profiles/{uid}` with extra field `isAdmin: true` → `PERMISSION_DENIED`.
5. **Point Inflation Attack**: Student updates own `/profiles/{uid}` jumping `points` from `10` to `9999` → `PERMISSION_DENIED`.
6. **Student Publishes Official Notice**: Student creates `/board_posts/p1` with `category: "notice"` or `isPinned: true` → `PERMISSION_DENIED`.
7. **Self-Reaction Exploit**: Student A creates `/practice_reactions/subA_studentA_like` on their own submission `subA` → `PERMISSION_DENIED`.
8. **Reaction Reward Cap Bypass**: Peer updates `/practice_submissions/subA` setting `rewardedReactionPoints: 25` → `PERMISSION_DENIED`.
9. **Peer Tampering with Submission Content**: Student B attempts to update `caption` or `teacherPick` on Student A's submission → `PERMISSION_DENIED`.
10. **Answer Acceptance Replay (Terminal State Bypass)**: Question author attempts to change `acceptedCommentId` after an answer was already accepted → `PERMISSION_DENIED`.
11. **Path ID Poisoning**: Attacker writes document with 200-char/invalid-symbol ID `/board_posts/../../../evil` → `PERMISSION_DENIED`.
12. **Client Timestamp Spoofing**: Attacker submits `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` → `PERMISSION_DENIED`.
