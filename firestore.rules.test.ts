/**
 * Security Rules Verification Suite (Phase 0 TDD Specification)
 * Verifies all 12 Dirty Dozen adversarial payloads against firestore.rules.
 */

export interface DirtyDozenTestCase {
  id: number;
  name: string;
  actor: 'studentA' | 'studentB' | 'spoofedAdmin' | 'admin';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenTestCase[] = [
  {
    id: 1,
    name: 'Student cannot read /quiz_answers/{quizId}',
    actor: 'studentA',
    operation: 'get',
    path: '/quiz_answers/q1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified admin email spoof cannot create quiz',
    actor: 'spoofedAdmin',
    operation: 'create',
    path: '/quizzes/q99',
    payload: { number: 99, topic: 'pandas', question: 'Spoof?', options: ['A', 'B'], hint: '' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Student A cannot read Student B private PII',
    actor: 'studentA',
    operation: 'get',
    path: '/user_private/studentB',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field injection (isAdmin: true) blocked on profile create',
    actor: 'studentA',
    operation: 'create',
    path: '/profiles/studentA',
    payload: { uid: 'studentA', nickname: '해커', team: 1, points: 0, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Point inflation (+9989) blocked on profile update',
    actor: 'studentA',
    operation: 'update',
    path: '/profiles/studentA',
    payload: { points: 9999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Student cannot create notice category or pinned post',
    actor: 'studentA',
    operation: 'create',
    path: '/board_posts/fake_notice',
    payload: { category: 'notice', isPinned: true, title: '가짜 공지', content: '테스트' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Student cannot react to own practice submission',
    actor: 'studentA',
    operation: 'create',
    path: '/practice_reactions/subA_studentA_like',
    payload: { submissionId: 'subA', authorUid: 'studentA', reactorUid: 'studentA', emojiKey: 'like' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Reaction reward cap (>20) blocked on submission update',
    actor: 'studentB',
    operation: 'update',
    path: '/practice_submissions/subA',
    payload: { totalReactions: 25, rewardedReactionPoints: 25 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Peer cannot tamper with caption or teacherPick on another student submission',
    actor: 'studentB',
    operation: 'update',
    path: '/practice_submissions/subA',
    payload: { caption: '변조됨', teacherPick: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Terminal state lock prevents changing acceptedCommentId twice',
    actor: 'studentA',
    operation: 'update',
    path: '/board_posts/q_accepted',
    payload: { acceptedCommentId: 'comment_2' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Path ID poisoning blocked by isValidId()',
    actor: 'studentA',
    operation: 'create',
    path: '/board_posts/invalid$id!with*symbols',
    payload: { category: 'question', title: 'Test', content: 'Test' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Client-supplied backdated createdAt blocked by request.time check',
    actor: 'studentA',
    operation: 'create',
    path: '/board_posts/post_backdate',
    payload: { category: 'question', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
];
