import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  ADMIN_EMAIL,
  POINT_RULES,
  type BoardCategory,
  type BoardComment,
  type BoardPost,
  type DailyActivity,
  type EmojiKey,
  type ParsedBulkQuizRow,
  type PostReport,
  type PracticeReaction,
  type PracticeSubmission,
  type PracticeTask,
  type Profile,
  type Quiz,
  type QuizAnswer,
  type QuizAttempt,
  type UserPrivate,
} from '../types';
import {
  SEED_NOTICE,
  SEED_PRACTICE_SUBMISSIONS,
  SEED_PRACTICE_TASK,
  SEED_PUBLIC_QUIZZES,
  SEED_QUESTIONS,
} from '../data/seedClientData';
import { generateSafeId, getKstDateParts, isSafeHttpUrl } from '../utils/helpers';

export function isAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.toLowerCase() === ADMIN_EMAIL);
}

async function getAuthHeader(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('로그인이 필요해요.');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

// ============================================================
// Profiles & Onboarding & Daily Attendance
// ============================================================

export async function fetchMyProfile(uid: string): Promise<Profile | null> {
  const path = `profiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'profiles', uid));
    if (!snap.exists()) return null;
    return snap.data() as Profile;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createInitialProfile(
  uid: string,
  email: string,
  displayName: string,
  nickname: string,
  team: number
): Promise<Profile> {
  const cleanNick = nickname.trim().slice(0, 24);
  const cleanTeam = Math.min(5, Math.max(1, Math.round(team)));
  const cleanDisplay = (displayName || cleanNick).trim().slice(0, 100);
  const cleanEmail = email.trim().slice(0, 200);

  const batch = writeBatch(db);
  const profileRef = doc(db, 'profiles', uid);
  const privateRef = doc(db, 'user_private', uid);

  batch.set(profileRef, {
    uid,
    nickname: cleanNick,
    team: cleanTeam,
    points: 0,
    hideRank: false,
    solvedCount: 0,
    correctCount: 0,
    practiceCount: 0,
    questionCount: 0,
    answerCount: 0,
    lastAttendanceDate: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(privateRef, {
    uid,
    email: cleanEmail,
    displayName: cleanDisplay,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    const created = await fetchMyProfile(uid);
    if (!created) throw new Error('프로필 생성 후 확인에 실패했어요.');
    return created;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `profiles/${uid}`);
  }
}

export async function updateMyProfileSettings(
  uid: string,
  updates: { nickname: string; team: number; hideRank: boolean }
): Promise<void> {
  const path = `profiles/${uid}`;
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      nickname: updates.nickname.trim().slice(0, 24),
      team: Math.min(5, Math.max(1, Math.round(updates.team))),
      hideRank: Boolean(updates.hideRank),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchTodayDailyActivity(uid: string): Promise<DailyActivity | null> {
  const { compactKey } = getKstDateParts();
  const docId = `${uid}_${compactKey}`;
  const path = `daily_activity/${docId}`;
  try {
    const snap = await getDoc(doc(db, 'daily_activity', docId));
    if (!snap.exists()) return null;
    return snap.data() as DailyActivity;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function checkInDailyAttendance(profile: Profile): Promise<{ awarded: boolean; pointsAdded: number }> {
  const { dateKey, compactKey } = getKstDateParts();
  if (profile.lastAttendanceDate === dateKey) {
    return { awarded: false, pointsAdded: 0 };
  }

  const activityId = `${profile.uid}_${compactKey}`;
  const activityRef = doc(db, 'daily_activity', activityId);
  const profileRef = doc(db, 'profiles', profile.uid);

  try {
    const existingSnap = await getDoc(activityRef);
    const batch = writeBatch(db);

    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as DailyActivity;
      if (existingData.attended) {
        return { awarded: false, pointsAdded: 0 };
      }
      batch.update(activityRef, {
        attended: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(activityRef, {
        uid: profile.uid,
        dateKey,
        attended: true,
        reactionsGivenCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(profileRef, {
      points: profile.points + POINT_RULES.ATTENDANCE,
      lastAttendanceDate: dateKey,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return { awarded: true, pointsAdded: POINT_RULES.ATTENDANCE };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `daily_activity/${activityId}`);
  }
}

export async function fetchAllProfiles(): Promise<Profile[]> {
  const path = 'profiles';
  try {
    const q = query(collection(db, 'profiles'), where('team', '>=', 1), where('team', '<=', 5));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Profile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ============================================================
// Quizzes & Server-Only Answer Checking
// ============================================================

export async function fetchAllQuizzes(): Promise<Quiz[]> {
  const path = 'quizzes';
  try {
    const q = query(collection(db, 'quizzes'), where('number', '>=', 1));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Quiz, 'id'>) }))
      .sort((a, b) => b.number - a.number);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchMyQuizAttempts(uid: string): Promise<QuizAttempt[]> {
  const path = 'quiz_attempts';
  try {
    const q = query(collection(db, 'quiz_attempts'), where('uid', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuizAttempt, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export interface QuizCheckServerResponse {
  correct: boolean;
  correctIndex: number;
  correctText: string;
  explanation: string;
  checkedAt: string;
}

export async function submitQuizAnswer(
  profile: Profile,
  quiz: Quiz,
  selectedIndex: number,
  existingAttempt?: QuizAttempt
): Promise<{
  result: QuizCheckServerResponse;
  pointsEarned: number;
  removedFromWrongNote: boolean;
}> {
  // Step 1: Verify answer ONLY on server.ts!
  const headers = await getAuthHeader();
  const response = await fetch('/api/quiz/check', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      quizId: quiz.id,
      selectedIndex,
      sealedAnswer: quiz.sealedAnswer || '',
    }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.error || '정답 확인 중 문제가 생겼어요.');
  }

  const result = payload as QuizCheckServerResponse;
  const attemptId = `${profile.uid}_${quiz.id}`;
  const attemptRef = doc(db, 'quiz_attempts', attemptId);
  const profileRef = doc(db, 'profiles', profile.uid);

  let pointsEarned = 0;
  let removedFromWrongNote = false;

  try {
    const batch = writeBatch(db);

    if (!existingAttempt) {
      // First attempt on this quiz
      if (result.correct) {
        pointsEarned = POINT_RULES.QUIZ_FIRST_CORRECT;
      }

      batch.set(attemptRef, {
        uid: profile.uid,
        quizId: quiz.id,
        quizNumber: quiz.number,
        topic: quiz.topic.slice(0, 40),
        selectedIndex,
        isCorrect: result.correct,
        firstTryCorrect: result.correct,
        needsReview: !result.correct,
        attemptsCount: 1,
        wrongCount: result.correct ? 0 : 1,
        revealedCorrectIndex: result.correctIndex,
        revealedExplanation: result.explanation.slice(0, 1500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.update(profileRef, {
        points: profile.points + pointsEarned,
        solvedCount: profile.solvedCount + 1,
        correctCount: profile.correctCount + (result.correct ? 1 : 0),
        updatedAt: serverTimestamp(),
      });
    } else {
      // Retry (e.g., from Wrong Answer Note)
      const wasNeedingReview = existingAttempt.needsReview;
      const nowCleared = wasNeedingReview && result.correct;
      if (nowCleared) {
        pointsEarned = POINT_RULES.QUIZ_RETRY_CORRECT;
        removedFromWrongNote = true;
      }

      batch.update(attemptRef, {
        selectedIndex,
        isCorrect: result.correct || existingAttempt.isCorrect,
        needsReview: result.correct ? false : true,
        attemptsCount: existingAttempt.attemptsCount + 1,
        wrongCount: existingAttempt.wrongCount + (result.correct ? 0 : 1),
        revealedCorrectIndex: result.correctIndex,
        revealedExplanation: result.explanation.slice(0, 1500),
        updatedAt: serverTimestamp(),
      });

      if (pointsEarned > 0) {
        batch.update(profileRef, {
          points: profile.points + pointsEarned,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return { result, pointsEarned, removedFromWrongNote };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `quiz_attempts/${attemptId}`);
  }
}

export async function adminSyncAllAnswersToServer(): Promise<number> {
  const path = 'quiz_answers';
  try {
    const q = query(collection(db, 'quiz_answers'), where('number', '>=', 1));
    const snap = await getDocs(q);
    if (snap.empty) return 0;

    const answers = snap.docs.map((d) => {
      const data = d.data() as QuizAnswer;
      return {
        quizId: data.quizId || d.id,
        number: data.number,
        answerIndex: data.answerIndex,
        answerText: data.answerText,
        explanation: data.explanation,
      };
    });

    const headers = await getAuthHeader();
    const res = await fetch('/api/admin/sync-answers', {
      method: 'POST',
      headers,
      body: JSON.stringify({ answers }),
    });
    if (!res.ok) return 0;
    const data = await res.json();
    return Number(data?.syncedCount || 0);
  } catch (err) {
    console.warn('Admin answer sync warning:', err);
    return 0;
  }
}

export async function adminCreateQuizzesBulk(
  adminUid: string,
  rows: ParsedBulkQuizRow[]
): Promise<number> {
  const validRows = rows.filter((r) => !r.error);
  if (validRows.length === 0) throw new Error('등록할 수 있는 올바른 문제가 없어요.');

  const prepared = validRows.map((row) => ({
    quizId: `quiz_q${row.number}_${Date.now().toString(36).slice(-4)}`,
    row,
  }));

  // 1) Sync answers to server.ts first (and get optional sealed payloads)
  const headers = await getAuthHeader();
  const syncRes = await fetch('/api/admin/sync-answers', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      answers: prepared.map((p) => ({
        quizId: p.quizId,
        number: p.row.number,
        answerIndex: p.row.answerIndex,
        answerText: p.row.answerText,
        explanation: p.row.explanation,
      })),
    }),
  });
  if (!syncRes.ok) {
    const errJson = await syncRes.json().catch(() => ({}));
    throw new Error(errJson.error || '서버에 정답을 저장하지 못했어요.');
  }
  const syncData = await syncRes.json();
  const sealedMap: Record<string, string> = syncData?.sealedMap || {};

  // 2) Write public quiz docs + admin-only quiz_answers docs in Firestore batches
  try {
    const chunkSize = 150;
    for (let i = 0; i < prepared.length; i += chunkSize) {
      const chunk = prepared.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const publicDoc: Record<string, unknown> = {
          number: item.row.number,
          topic: item.row.topic.trim().slice(0, 40) || '데이터분석',
          question: item.row.question.trim().slice(0, 1000),
          options: item.row.options.slice(0, 5).map((o) => o.trim().slice(0, 300)),
          hint: item.row.hint.trim().slice(0, 500),
          createdBy: adminUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (sealedMap[item.quizId]) {
          publicDoc.sealedAnswer = sealedMap[item.quizId];
        }

        batch.set(doc(db, 'quizzes', item.quizId), publicDoc);
        batch.set(doc(db, 'quiz_answers', item.quizId), {
          quizId: item.quizId,
          number: item.row.number,
          answerIndex: item.row.answerIndex,
          answerText: item.row.answerText.trim().slice(0, 400),
          explanation: item.row.explanation.trim().slice(0, 1500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return prepared.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'quizzes');
  }
}

export async function adminDeleteQuiz(quizId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'quizzes', quizId));
    batch.delete(doc(db, 'quiz_answers', quizId));
    await batch.commit();

    const headers = await getAuthHeader();
    await fetch(`/api/admin/quiz-answer/${encodeURIComponent(quizId)}`, {
      method: 'DELETE',
      headers,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `quizzes/${quizId}`);
  }
}

// ============================================================
// Practice Gallery (Tasks, Submissions, Emoji Reactions, Teacher Pick)
// ============================================================

export async function fetchPracticeTasks(): Promise<PracticeTask[]> {
  try {
    const q = query(collection(db, 'practice_tasks'), where('isActive', 'in', [true, false]));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PracticeTask, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'practice_tasks');
  }
}

export async function adminCreatePracticeTask(
  adminUid: string,
  input: { title: string; description: string; topic: string; dateLabel: string }
): Promise<string> {
  const id = generateSafeId('task');
  try {
    await setDoc(doc(db, 'practice_tasks', id), {
      title: input.title.trim().slice(0, 120),
      description: input.description.trim().slice(0, 1000),
      topic: input.topic.trim().slice(0, 40) || '실습',
      dateLabel: input.dateLabel.trim().slice(0, 30) || getKstDateParts().dateKey,
      isActive: true,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `practice_tasks/${id}`);
  }
}

export async function fetchPracticeSubmissions(): Promise<PracticeSubmission[]> {
  try {
    const q = query(collection(db, 'practice_submissions'), where('totalReactions', '>=', 0));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PracticeSubmission, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'practice_submissions');
  }
}

export async function fetchPracticeReactions(): Promise<PracticeReaction[]> {
  try {
    const q = query(
      collection(db, 'practice_reactions'),
      where('emojiKey', 'in', ['like', 'learned', 'awesome', 'helpful', 'fun'])
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PracticeReaction, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'practice_reactions');
  }
}

export async function createPracticeSubmission(
  profile: Profile,
  input: { taskId: string; imageDataUrl: string; linkUrl: string; caption: string }
): Promise<string> {
  if (!isSafeHttpUrl(input.linkUrl)) {
    throw new Error('링크 주소는 http:// 또는 https:// 로 시작해야 해요.');
  }
  const id = generateSafeId('sub');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'practice_submissions', id), {
      taskId: input.taskId,
      authorUid: profile.uid,
      authorNickname: profile.nickname.slice(0, 24),
      authorTeam: profile.team,
      imageDataUrl: input.imageDataUrl,
      linkUrl: input.linkUrl.trim().slice(0, 500),
      caption: input.caption.trim().slice(0, 200),
      reactionCounts: { like: 0, learned: 0, awesome: 0, helpful: 0, fun: 0 },
      totalReactions: 0,
      rewardedReactionPoints: 0,
      teacherPick: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'profiles', profile.uid), {
      points: profile.points + POINT_RULES.PRACTICE_SUBMIT,
      practiceCount: profile.practiceCount + 1,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `practice_submissions/${id}`);
  }
}

export async function deletePracticeSubmission(submissionId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'practice_submissions', submissionId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `practice_submissions/${submissionId}`);
  }
}

export async function reactToPracticeSubmission(
  reactorProfile: Profile,
  submission: PracticeSubmission,
  emojiKey: EmojiKey
): Promise<{ reactorPointsAdded: number; authorPointsAdded: number }> {
  if (submission.authorUid === reactorProfile.uid) {
    throw new Error('내가 올린 결과물에는 이모지 반응을 남길 수 없어요.');
  }

  const reactionId = `${submission.id}_${reactorProfile.uid}_${emojiKey}`;
  const reactionRef = doc(db, 'practice_reactions', reactionId);

  try {
    const existingReaction = await getDoc(reactionRef);
    if (existingReaction.exists()) {
      throw new Error('이 결과물에 이미 같은 이모지로 응원했어요!');
    }

    const { dateKey, compactKey } = getKstDateParts();
    const activityId = `${reactorProfile.uid}_${compactKey}`;
    const activityRef = doc(db, 'daily_activity', activityId);
    const activitySnap = await getDoc(activityRef);
    const currentDailyCount = activitySnap.exists()
      ? (activitySnap.data() as DailyActivity).reactionsGivenCount
      : 0;

    const canReactorEarn = currentDailyCount < POINT_RULES.REACTION_GIVEN_DAILY_MAX;
    const reactorPointsAdded = canReactorEarn ? POINT_RULES.REACTION_GIVEN : 0;

    const canAuthorEarn =
      submission.rewardedReactionPoints < POINT_RULES.REACTION_RECEIVED_MAX_PER_SUBMISSION;
    let authorPointsAdded = 0;
    let authorProfileData: Profile | null = null;

    if (canAuthorEarn && !submission.authorUid.startsWith('sample_')) {
      const authorSnap = await getDoc(doc(db, 'profiles', submission.authorUid));
      if (authorSnap.exists()) {
        authorProfileData = authorSnap.data() as Profile;
        authorPointsAdded = POINT_RULES.REACTION_RECEIVED;
      }
    }

    const batch = writeBatch(db);

    batch.set(reactionRef, {
      submissionId: submission.id,
      taskId: submission.taskId,
      authorUid: submission.authorUid,
      reactorUid: reactorProfile.uid,
      emojiKey,
      createdAt: serverTimestamp(),
    });

    const nextCounts = {
      ...submission.reactionCounts,
      [emojiKey]: (submission.reactionCounts[emojiKey] || 0) + 1,
    };

    batch.update(doc(db, 'practice_submissions', submission.id), {
      reactionCounts: nextCounts,
      totalReactions: submission.totalReactions + 1,
      rewardedReactionPoints: Math.min(
        POINT_RULES.REACTION_RECEIVED_MAX_PER_SUBMISSION,
        submission.rewardedReactionPoints + (canAuthorEarn ? 1 : 0)
      ),
      updatedAt: serverTimestamp(),
    });

    if (canReactorEarn) {
      if (activitySnap.exists()) {
        batch.update(activityRef, {
          reactionsGivenCount: currentDailyCount + 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(activityRef, {
          uid: reactorProfile.uid,
          dateKey,
          attended: false,
          reactionsGivenCount: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.update(doc(db, 'profiles', reactorProfile.uid), {
        points: reactorProfile.points + reactorPointsAdded,
        updatedAt: serverTimestamp(),
      });
    }

    if (authorProfileData && authorPointsAdded > 0) {
      batch.update(doc(db, 'profiles', submission.authorUid), {
        points: authorProfileData.points + authorPointsAdded,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { reactorPointsAdded, authorPointsAdded };
  } catch (err) {
    if (err instanceof Error && (err.message.includes('이미 같은 이모지') || err.message.includes('내가 올린'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `practice_reactions/${reactionId}`);
  }
}

export async function adminToggleTeacherPick(submission: PracticeSubmission): Promise<boolean> {
  const nextPick = !submission.teacherPick;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'practice_submissions', submission.id), {
      teacherPick: nextPick,
      updatedAt: serverTimestamp(),
    });

    if (!submission.authorUid.startsWith('sample_')) {
      const authorSnap = await getDoc(doc(db, 'profiles', submission.authorUid));
      if (authorSnap.exists()) {
        const author = authorSnap.data() as Profile;
        const delta = nextPick ? POINT_RULES.TEACHER_PICK : -POINT_RULES.TEACHER_PICK;
        batch.update(doc(db, 'profiles', submission.authorUid), {
          points: Math.max(0, author.points + delta),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return nextPick;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `practice_submissions/${submission.id}`);
  }
}

// ============================================================
// Board Posts, Comments, Answer Acceptance, 3-Report Auto-Fold
// ============================================================

export async function fetchBoardPosts(): Promise<BoardPost[]> {
  try {
    const q = query(
      collection(db, 'board_posts'),
      where('category', 'in', ['notice', 'question', 'resource'])
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<BoardPost, 'id'>) }))
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0);
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'board_posts');
  }
}

export async function fetchBoardComments(): Promise<BoardComment[]> {
  try {
    const q = query(collection(db, 'board_comments'), where('isAccepted', 'in', [true, false]));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<BoardComment, 'id'>) }))
      .sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'board_comments');
  }
}

export async function createBoardPost(
  profile: Profile,
  isAdmin: boolean,
  input: {
    category: BoardCategory;
    title: string;
    content: string;
    topic: string;
    linkUrl: string;
    isPinned?: boolean;
  }
): Promise<string> {
  if (input.category === 'notice' && !isAdmin) {
    throw new Error('공지사항은 선생님만 작성할 수 있어요.');
  }
  if (!isSafeHttpUrl(input.linkUrl)) {
    throw new Error('링크 주소는 http:// 또는 https:// 로 시작해야 해요.');
  }

  const id = generateSafeId('post');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'board_posts', id), {
      category: input.category,
      title: input.title.trim().slice(0, 120),
      content: input.content.trim().slice(0, 3000),
      topic: input.topic.trim().slice(0, 40),
      linkUrl: input.linkUrl.trim().slice(0, 500),
      authorUid: profile.uid,
      authorNickname: profile.nickname.slice(0, 24),
      authorTeam: profile.team,
      isPinned: input.category === 'notice' ? Boolean(input.isPinned ?? true) : false,
      acceptedCommentId: '',
      commentCount: 0,
      reportCount: 0,
      isFolded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (input.category === 'question') {
      batch.update(doc(db, 'profiles', profile.uid), {
        questionCount: profile.questionCount + 1,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `board_posts/${id}`);
  }
}

export async function updateBoardPost(
  postId: string,
  input: { title: string; content: string; topic: string; linkUrl: string }
): Promise<void> {
  if (!isSafeHttpUrl(input.linkUrl)) {
    throw new Error('링크 주소는 http:// 또는 https:// 로 시작해야 해요.');
  }
  try {
    await updateDoc(doc(db, 'board_posts', postId), {
      title: input.title.trim().slice(0, 120),
      content: input.content.trim().slice(0, 3000),
      topic: input.topic.trim().slice(0, 40),
      linkUrl: input.linkUrl.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `board_posts/${postId}`);
  }
}

export async function deleteBoardPost(postId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'board_posts', postId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `board_posts/${postId}`);
  }
}

export async function createBoardComment(
  profile: Profile,
  post: BoardPost,
  content: string
): Promise<string> {
  const id = generateSafeId('cmt');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'board_comments', id), {
      postId: post.id,
      content: content.trim().slice(0, 1500),
      authorUid: profile.uid,
      authorNickname: profile.nickname.slice(0, 24),
      authorTeam: profile.team,
      isAccepted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'board_posts', post.id), {
      commentCount: post.commentCount + 1,
      updatedAt: serverTimestamp(),
    });

    if (post.category === 'question') {
      batch.update(doc(db, 'profiles', profile.uid), {
        answerCount: profile.answerCount + 1,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `board_comments/${id}`);
  }
}

export async function deleteBoardComment(post: BoardPost, commentId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'board_comments', commentId));
    batch.update(doc(db, 'board_posts', post.id), {
      commentCount: Math.max(0, post.commentCount - 1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `board_comments/${commentId}`);
  }
}

export async function acceptQuestionAnswer(
  post: BoardPost,
  comment: BoardComment
): Promise<void> {
  if (post.acceptedCommentId) {
    throw new Error('이미 채택된 답변이 있어요.');
  }
  if (comment.authorUid === post.authorUid) {
    throw new Error('본인의 답변은 채택할 수 없어요.');
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'board_posts', post.id), {
      acceptedCommentId: comment.id,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'board_comments', comment.id), {
      isAccepted: true,
      updatedAt: serverTimestamp(),
    });

    if (!comment.authorUid.startsWith('sample_')) {
      const answererSnap = await getDoc(doc(db, 'profiles', comment.authorUid));
      if (answererSnap.exists()) {
        const answerer = answererSnap.data() as Profile;
        batch.update(doc(db, 'profiles', comment.authorUid), {
          points: answerer.points + POINT_RULES.ANSWER_ACCEPTED,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `board_posts/${post.id}`);
  }
}

export async function reportBoardPost(
  reporterUid: string,
  post: BoardPost,
  reason: string
): Promise<{ foldedNow: boolean; newReportCount: number }> {
  if (post.authorUid === reporterUid) {
    throw new Error('본인 글은 신고할 수 없어요.');
  }

  const reportId = `${post.id}_${reporterUid}`;
  const reportRef = doc(db, 'post_reports', reportId);

  try {
    const existing = await getDoc(reportRef);
    if (existing.exists()) {
      throw new Error('이미 신고 접수한 글이에요.');
    }

    const newReportCount = post.reportCount + 1;
    const isFolded = newReportCount >= 3;

    const batch = writeBatch(db);
    batch.set(reportRef, {
      postId: post.id,
      reporterUid,
      reason: reason.trim().slice(0, 200) || '부적절한 내용',
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'board_posts', post.id), {
      reportCount: newReportCount,
      isFolded,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return { foldedNow: isFolded, newReportCount };
  } catch (err) {
    if (err instanceof Error && (err.message.includes('이미 신고') || err.message.includes('본인 글'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `post_reports/${reportId}`);
  }
}

export async function adminRestoreReportedPost(postId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'board_posts', postId), {
      reportCount: 0,
      isFolded: false,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `board_posts/${postId}`);
  }
}

// ============================================================
// Admin Analytics, Backup, and Automatic Seed Data
// ============================================================

export async function fetchAdminAnalyticsData(): Promise<{
  profiles: Profile[];
  privates: UserPrivate[];
  attempts: QuizAttempt[];
  reports: PostReport[];
}> {
  try {
    const [profilesSnap, privatesSnap, attemptsSnap, reportsSnap] = await Promise.all([
      getDocs(query(collection(db, 'profiles'), where('team', '>=', 1), where('team', '<=', 5))),
      getDocs(query(collection(db, 'user_private'), where('uid', '!=', ''))),
      getDocs(collection(db, 'quiz_attempts')),
      getDocs(collection(db, 'post_reports')),
    ]);

    return {
      profiles: profilesSnap.docs.map((d) => d.data() as Profile),
      privates: privatesSnap.docs.map((d) => d.data() as UserPrivate),
      attempts: attemptsSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<QuizAttempt, 'id'>),
      })),
      reports: reportsSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<PostReport, 'id'>),
      })),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_analytics');
  }
}

export async function fetchAdminFullBackup(): Promise<Record<string, unknown>> {
  try {
    const [
      profilesSnap,
      privatesSnap,
      quizzesSnap,
      answersSnap,
      attemptsSnap,
      tasksSnap,
      submissionsSnap,
      reactionsSnap,
      postsSnap,
      commentsSnap,
      reportsSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'profiles'), where('team', '>=', 1), where('team', '<=', 5))),
      getDocs(query(collection(db, 'user_private'), where('uid', '!=', ''))),
      getDocs(query(collection(db, 'quizzes'), where('number', '>=', 1))),
      getDocs(query(collection(db, 'quiz_answers'), where('number', '>=', 1))),
      getDocs(collection(db, 'quiz_attempts')),
      getDocs(query(collection(db, 'practice_tasks'), where('isActive', 'in', [true, false]))),
      getDocs(query(collection(db, 'practice_submissions'), where('totalReactions', '>=', 0))),
      getDocs(
        query(
          collection(db, 'practice_reactions'),
          where('emojiKey', 'in', ['like', 'learned', 'awesome', 'helpful', 'fun'])
        )
      ),
      getDocs(
        query(collection(db, 'board_posts'), where('category', 'in', ['notice', 'question', 'resource']))
      ),
      getDocs(query(collection(db, 'board_comments'), where('isAccepted', 'in', [true, false]))),
      getDocs(collection(db, 'post_reports')),
    ]);

    const mapSnap = (snap: { docs: { id: string; data: () => Record<string, unknown> }[] }) =>
      snap.docs.map((d) => ({ id: d.id, ...d.data() }));

    return {
      exportedAt: new Date().toISOString(),
      app: '편집국 퀴즈 배틀',
      collections: {
        profiles: mapSnap(profilesSnap),
        user_private: mapSnap(privatesSnap),
        quizzes: mapSnap(quizzesSnap),
        quiz_answers: mapSnap(answersSnap),
        quiz_attempts: mapSnap(attemptsSnap),
        practice_tasks: mapSnap(tasksSnap),
        practice_submissions: mapSnap(submissionsSnap),
        practice_reactions: mapSnap(reactionsSnap),
        board_posts: mapSnap(postsSnap),
        board_comments: mapSnap(commentsSnap),
        post_reports: mapSnap(reportsSnap),
      },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_backup');
  }
}

/**
 * Seeds the 10 example data-analysis quizzes, 1 notice, 2 questions (+ answers),
 * 1 Today's Practice card, and 2 example submissions into Firestore.
 * Admin-only! Fetches secret answers strictly from server.ts (/api/admin/seed-answers).
 */
export async function adminSeedExampleData(adminUid: string, adminNickname: string): Promise<void> {
  const headers = await getAuthHeader();
  const res = await fetch('/api/admin/seed-answers', { headers });
  if (!res.ok) {
    throw new Error('서버에서 예시 정답 데이터를 불러오지 못했어요.');
  }
  const { answers, sealedMap } = (await res.json()) as {
    answers: {
      quizId: string;
      number: number;
      answerIndex: number;
      answerText: string;
      explanation: string;
    }[];
    sealedMap: Record<string, string>;
  };

  try {
    // Batch 1: 10 quizzes + 10 secret quiz_answers + 1 notice + 2 questions + 1 practice task
    const batch1 = writeBatch(db);

    for (const q of SEED_PUBLIC_QUIZZES) {
      const publicDoc: Record<string, unknown> = {
        number: q.number,
        topic: q.topic,
        question: q.question,
        options: q.options,
        hint: q.hint,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (sealedMap && sealedMap[q.id]) {
        publicDoc.sealedAnswer = sealedMap[q.id];
      }
      batch1.set(doc(db, 'quizzes', q.id), publicDoc);
    }

    for (const a of answers) {
      batch1.set(doc(db, 'quiz_answers', a.quizId), {
        quizId: a.quizId,
        number: a.number,
        answerIndex: a.answerIndex,
        answerText: a.answerText,
        explanation: a.explanation,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch1.set(doc(db, 'board_posts', SEED_NOTICE.id), {
      category: 'notice',
      title: SEED_NOTICE.title,
      content: SEED_NOTICE.content,
      topic: SEED_NOTICE.topic,
      linkUrl: SEED_NOTICE.linkUrl,
      authorUid: adminUid,
      authorNickname: adminNickname || '편집장 선생님',
      authorTeam: 1,
      isPinned: true,
      acceptedCommentId: '',
      commentCount: 0,
      reportCount: 0,
      isFolded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const qPost of SEED_QUESTIONS) {
      batch1.set(doc(db, 'board_posts', qPost.id), {
        category: 'question',
        title: qPost.title,
        content: qPost.content,
        topic: qPost.topic,
        linkUrl: qPost.linkUrl,
        authorUid: qPost.authorUid,
        authorNickname: qPost.authorNickname,
        authorTeam: qPost.authorTeam,
        isPinned: false,
        acceptedCommentId: '',
        commentCount: 1,
        reportCount: 0,
        isFolded: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch1.set(doc(db, 'practice_tasks', SEED_PRACTICE_TASK.id), {
      title: SEED_PRACTICE_TASK.title,
      description: SEED_PRACTICE_TASK.description,
      topic: SEED_PRACTICE_TASK.topic,
      dateLabel: SEED_PRACTICE_TASK.dateLabel,
      isActive: true,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch1.commit();

    // Batch 2: Child documents that require parent exists() check in firestore.rules
    const batch2 = writeBatch(db);

    for (const qPost of SEED_QUESTIONS) {
      batch2.set(doc(db, 'board_comments', qPost.sampleAnswer.id), {
        postId: qPost.id,
        content: qPost.sampleAnswer.content,
        authorUid: qPost.sampleAnswer.authorUid,
        authorNickname: qPost.sampleAnswer.authorNickname,
        authorTeam: qPost.sampleAnswer.authorTeam,
        isAccepted: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const sub of SEED_PRACTICE_SUBMISSIONS) {
      batch2.set(doc(db, 'practice_submissions', sub.id), {
        taskId: sub.taskId,
        authorUid: sub.authorUid,
        authorNickname: sub.authorNickname,
        authorTeam: sub.authorTeam,
        imageDataUrl: sub.imageDataUrl,
        linkUrl: sub.linkUrl,
        caption: sub.caption,
        reactionCounts: sub.reactionCounts,
        totalReactions: sub.totalReactions,
        rewardedReactionPoints: sub.rewardedReactionPoints,
        teacherPick: sub.teacherPick,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch2.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'seed_example_data');
  }
}
