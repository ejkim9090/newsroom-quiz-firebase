import type { Timestamp } from 'firebase/firestore';

export const ADMIN_EMAIL = 'ej.kh.kim@gmail.com';
export const TEAMS = [1, 2, 3, 4, 5] as const;

export const ASSETS = {
  newsroomHero: '/src/assets/images/newsroom_hero_banner_1796184267635.jpg',
  samplePracticePandas: '/src/assets/images/sample_practice_pandas_1796184267714.jpg',
  samplePracticeMissing: '/src/assets/images/sample_practice_missing_1796184268592.jpg',
} as const;

export type EmojiKey = 'like' | 'learned' | 'awesome' | 'helpful' | 'fun';

export const REACTION_EMOJIS: { key: EmojiKey; emoji: string; label: string }[] = [
  { key: 'like', emoji: '👍', label: '좋아요' },
  { key: 'learned', emoji: '💡', label: '배웠어요' },
  { key: 'awesome', emoji: '🔥', label: '멋져요' },
  { key: 'helpful', emoji: '🙌', label: '도움됐어요' },
  { key: 'fun', emoji: '😄', label: '재밌어요' },
];

export const POINT_RULES = {
  QUIZ_FIRST_CORRECT: 5,
  QUIZ_RETRY_CORRECT: 2,
  ATTENDANCE: 3,
  PRACTICE_SUBMIT: 5,
  REACTION_RECEIVED: 1,
  REACTION_RECEIVED_MAX_PER_SUBMISSION: 20,
  REACTION_GIVEN: 1,
  REACTION_GIVEN_DAILY_MAX: 10,
  TEACHER_PICK: 10,
  ANSWER_ACCEPTED: 5,
} as const;

export type AppTab = 'quiz' | 'wrong' | 'practice' | 'board' | 'ranking' | 'admin';
export type BoardCategory = 'notice' | 'question' | 'resource';

export interface Profile {
  uid: string;
  nickname: string;
  team: number;
  points: number;
  hideRank: boolean;
  solvedCount: number;
  correctCount: number;
  practiceCount: number;
  questionCount: number;
  answerCount: number;
  lastAttendanceDate: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPrivate {
  uid: string;
  email: string;
  displayName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DailyActivity {
  uid: string;
  dateKey: string;
  attended: boolean;
  reactionsGivenCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Quiz {
  id: string;
  number: number;
  topic: string;
  question: string;
  options: string[];
  hint: string;
  sealedAnswer?: string;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface QuizAnswer {
  quizId: string;
  number: number;
  answerIndex: number;
  answerText: string;
  explanation: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface QuizAttempt {
  id: string;
  uid: string;
  quizId: string;
  quizNumber: number;
  topic: string;
  selectedIndex: number;
  isCorrect: boolean;
  firstTryCorrect: boolean;
  needsReview: boolean;
  attemptsCount: number;
  wrongCount: number;
  revealedCorrectIndex: number;
  revealedExplanation: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ReactionCounts {
  like: number;
  learned: number;
  awesome: number;
  helpful: number;
  fun: number;
}

export interface PracticeTask {
  id: string;
  title: string;
  description: string;
  topic: string;
  dateLabel: string;
  isActive: boolean;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PracticeSubmission {
  id: string;
  taskId: string;
  authorUid: string;
  authorNickname: string;
  authorTeam: number;
  imageDataUrl: string;
  linkUrl: string;
  caption: string;
  reactionCounts: ReactionCounts;
  totalReactions: number;
  rewardedReactionPoints: number;
  teacherPick: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PracticeReaction {
  id: string;
  submissionId: string;
  taskId: string;
  authorUid: string;
  reactorUid: string;
  emojiKey: EmojiKey;
  createdAt?: Timestamp;
}

export interface BoardPost {
  id: string;
  category: BoardCategory;
  title: string;
  content: string;
  topic: string;
  linkUrl: string;
  authorUid: string;
  authorNickname: string;
  authorTeam: number;
  isPinned: boolean;
  acceptedCommentId: string;
  commentCount: number;
  reportCount: number;
  isFolded: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BoardComment {
  id: string;
  postId: string;
  content: string;
  authorUid: string;
  authorNickname: string;
  authorTeam: number;
  isAccepted: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PostReport {
  id: string;
  postId: string;
  reporterUid: string;
  reason: string;
  createdAt?: Timestamp;
}

export interface ParsedBulkQuizRow {
  number: number;
  topic: string;
  question: string;
  options: string[];
  answerIndex: number;
  answerText: string;
  hint: string;
  explanation: string;
  error?: string;
}
