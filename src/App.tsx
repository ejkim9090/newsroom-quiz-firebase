import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  BookOpen,
  Image as ImageIcon,
  MessageSquareText,
  RotateCcw,
  ShieldCheck,
  Trophy,
  User as UserIcon,
} from 'lucide-react';
import { auth, googleProvider } from './firebase';
import {
  type AppTab,
  type BoardCategory,
  type BoardComment,
  type BoardPost,
  type EmojiKey,
  type ParsedBulkQuizRow,
  type PracticeReaction,
  type PracticeSubmission,
  type PracticeTask,
  type Profile,
  type Quiz,
  type QuizAttempt,
} from './types';
import {
  acceptQuestionAnswer,
  adminCreatePracticeTask,
  adminCreateQuizzesBulk,
  adminDeleteQuiz,
  adminSeedExampleData,
  adminSyncAllAnswersToServer,
  adminToggleTeacherPick,
  checkInDailyAttendance,
  createBoardComment,
  createBoardPost,
  createInitialProfile,
  createPracticeSubmission,
  deleteBoardComment,
  deleteBoardPost,
  deletePracticeSubmission,
  fetchAllProfiles,
  fetchAllQuizzes,
  fetchBoardComments,
  fetchBoardPosts,
  fetchMyProfile,
  fetchMyQuizAttempts,
  fetchPracticeReactions,
  fetchPracticeSubmissions,
  fetchPracticeTasks,
  fetchTodayDailyActivity,
  isAdminEmail,
  reactToPracticeSubmission,
  reportBoardPost,
  submitQuizAnswer,
  updateBoardPost,
  updateMyProfileSettings,
} from './services/firestoreService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { OnboardingModal } from './components/OnboardingModal';
import { ProfileSettingsModal } from './components/ProfileSettingsModal';
import { QuizSection } from './components/QuizSection';
import { WrongNoteSection } from './components/WrongNoteSection';
import { PracticeSection } from './components/PracticeSection';
import { BoardSection } from './components/BoardSection';
import { RankingSection } from './components/RankingSection';
import { AdminSection } from './components/AdminSection';

function MainApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('quiz');
  const [boardInitialCategory, setBoardInitialCategory] = useState<BoardCategory>('notice');

  // Classroom Data States
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [tasks, setTasks] = useState<PracticeTask[]>([]);
  const [submissions, setSubmissions] = useState<PracticeSubmission[]>([]);
  const [reactions, setReactions] = useState<PracticeReaction[]>([]);
  const [posts, setPosts] = useState<BoardPost[]>([]);
  const [comments, setComments] = useState<BoardComment[]>([]);
  const [todayReactionsGiven, setTodayReactionsGiven] = useState(0);
  const [lastRankingRefresh, setLastRankingRefresh] = useState<Date>(new Date());
  const [dataLoading, setDataLoading] = useState(false);

  const [globalToast, setGlobalToast] = useState<string | null>(null);
  const autoSeedAttemptedRef = useRef(false);

  const isAdmin = Boolean(user?.emailVerified && isAdminEmail(user?.email));

  const showToast = useCallback((msg: string) => {
    setGlobalToast(msg);
    window.setTimeout(() => {
      setGlobalToast((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
      }
    });
    return () => unsub();
  }, []);

  // Load user profile when signed in
  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;
    setProfileLoading(true);
    fetchMyProfile(user.uid)
      .then((p) => {
        if (!cancelled) setProfile(p);
      })
      .catch((err) => {
        console.error('Failed to fetch profile:', err);
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Load all classroom data after onboarding profile exists
  const loadAllClassroomData = useCallback(async () => {
    if (!user) return;
    setDataLoading(true);
    try {
      const [
        myProf,
        quizList,
        attemptList,
        allProfs,
        taskList,
        subList,
        reactList,
        postList,
        cmtList,
        todayAct,
      ] = await Promise.all([
        fetchMyProfile(user.uid),
        fetchAllQuizzes(),
        fetchMyQuizAttempts(user.uid),
        fetchAllProfiles(),
        fetchPracticeTasks(),
        fetchPracticeSubmissions(),
        fetchPracticeReactions(),
        fetchBoardPosts(),
        fetchBoardComments(),
        fetchTodayDailyActivity(user.uid),
      ]);

      if (myProf) setProfile(myProf);
      setQuizzes(quizList);
      setAttempts(attemptList);
      setProfiles(allProfs);
      setTasks(taskList);
      setSubmissions(subList);
      setReactions(reactList);
      setPosts(postList);
      setComments(cmtList);
      setTodayReactionsGiven(todayAct?.reactionsGivenCount || 0);
      setLastRankingRefresh(new Date());

      // Admin auto-setup: if admin signs in and quizzes are empty, seed the example classroom data once!
      if (
        isAdmin &&
        myProf &&
        quizList.length === 0 &&
        !autoSeedAttemptedRef.current
      ) {
        autoSeedAttemptedRef.current = true;
        await adminSeedExampleData(user.uid, myProf.nickname);
        const [seededQuizzes, seededTasks, seededSubs, seededPosts, seededCmts] =
          await Promise.all([
            fetchAllQuizzes(),
            fetchPracticeTasks(),
            fetchPracticeSubmissions(),
            fetchBoardPosts(),
            fetchBoardComments(),
          ]);
        setQuizzes(seededQuizzes);
        setTasks(seededTasks);
        setSubmissions(seededSubs);
        setPosts(seededPosts);
        setComments(seededCmts);
        showToast('수업 예시 데이터(퀴즈 10개, 공지·질문·실습)가 자동으로 준비되었어요!');
      } else if (isAdmin && quizList.length > 0) {
        // Silently ensure server.ts has all admin quiz answers synced
        adminSyncAllAnswersToServer().catch(() => {});
      }
    } finally {
      setDataLoading(false);
    }
  }, [user, isAdmin, showToast]);

  useEffect(() => {
    if (user && profile && !profileLoading) {
      loadAllClassroomData();
    }
    // Only trigger initial full load when profile uid first becomes ready
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, profile?.uid]);

  const attemptsMap = useMemo(() => {
    const map = new Map<string, QuizAttempt>();
    for (const a of attempts) {
      map.set(a.quizId, a);
    }
    return map;
  }, [attempts]);

  const wrongNoteCount = useMemo(
    () => attempts.filter((a) => a.needsReview).length,
    [attempts]
  );

  const pinnedNotice = useMemo(
    () => posts.find((p) => p.category === 'notice' && p.isPinned && !p.isFolded),
    [posts]
  );

  // Handlers
  const handleGoogleLogin = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message = err instanceof Error ? err.message : '로그인을 완료하지 못했어요.';
      if (message.includes('popup-closed-by-user')) {
        setAuthError('로그인 창이 닫혔어요. 버튼을 다시 눌러 Google 계정으로 입장해 주세요.');
      } else {
        setAuthError('Google 로그인 중 문제가 생겼어요. 팝업 차단을 해제한 뒤 다시 시도해 주세요.');
      }
    }
  };

  const handleOnboardingSubmit = async (nickname: string, team: number) => {
    if (!user || !user.email) throw new Error('로그인 정보를 확인할 수 없어요.');
    const created = await createInitialProfile(
      user.uid,
      user.email,
      user.displayName || nickname,
      nickname,
      team
    );
    setProfile(created);
    showToast(`${team}조 ${nickname} 기자님, 편집국에 오신 것을 환영해요!`);
  };

  const handleSaveProfileSettings = async (updates: {
    nickname: string;
    team: number;
    hideRank: boolean;
  }) => {
    if (!user) return;
    await updateMyProfileSettings(user.uid, updates);
    const [freshMy, freshAll] = await Promise.all([
      fetchMyProfile(user.uid),
      fetchAllProfiles(),
    ]);
    if (freshMy) setProfile(freshMy);
    setProfiles(freshAll);
    showToast('내 기자증 설정을 저장했어요.');
  };

  const handleLogout = async () => {
    await signOut(auth);
    setShowProfileModal(false);
    setActiveTab('quiz');
  };

  const handleAttendance = async () => {
    if (!profile) return;
    const res = await checkInDailyAttendance(profile);
    if (res.awarded) {
      const [freshMy, freshAll] = await Promise.all([
        fetchMyProfile(profile.uid),
        fetchAllProfiles(),
      ]);
      if (freshMy) setProfile(freshMy);
      setProfiles(freshAll);
      showToast(`오늘 출석 도장 완료! (+${res.pointsAdded}pt) 오늘도 힘차게 시작해 봐요!`);
    }
  };

  const handleSubmitQuizAnswer = async (
    quiz: Quiz,
    selectedIndex: number,
    existingAttempt?: QuizAttempt
  ) => {
    if (!profile) throw new Error('프로필 정보를 불러오는 중이에요.');
    const outcome = await submitQuizAnswer(profile, quiz, selectedIndex, existingAttempt);
    const [freshMy, freshAttempts, freshAll] = await Promise.all([
      fetchMyProfile(profile.uid),
      fetchMyQuizAttempts(profile.uid),
      fetchAllProfiles(),
    ]);
    if (freshMy) setProfile(freshMy);
    setAttempts(freshAttempts);
    setProfiles(freshAll);

    if (outcome.removedFromWrongNote) {
      showToast(`멋져요! Q${quiz.number}을 정복해서 오답 노트에서 비웠어요! (+${outcome.pointsEarned}pt)`);
    } else if (outcome.result.correct && outcome.pointsEarned > 0) {
      showToast(`Q${quiz.number} 정답! +${outcome.pointsEarned}pt가 적립되었어요!`);
    }
    return outcome;
  };

  const handleRefreshRankings = useCallback(async () => {
    if (!user) return;
    const [freshMy, freshAll] = await Promise.all([
      fetchMyProfile(user.uid),
      fetchAllProfiles(),
    ]);
    if (freshMy) setProfile(freshMy);
    setProfiles(freshAll);
    setLastRankingRefresh(new Date());
  }, [user]);

  const handleToggleHideRank = async (nextHide: boolean) => {
    if (!profile) return;
    await updateMyProfileSettings(profile.uid, {
      nickname: profile.nickname,
      team: profile.team,
      hideRank: nextHide,
    });
    await handleRefreshRankings();
    showToast(nextHide ? '내 순위를 공개 순위표에서 숨겼어요.' : '내 순위를 다시 공개했어요.');
  };

  // Loading & Auth Gates
  if (!authReady || (user && profileLoading)) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] flex items-center justify-center p-6">
        <div className="text-center">
          <p className="font-editorial text-2xl font-bold text-[#1C1917]">편집국 퀴즈 배틀</p>
          <p className="text-sm text-[#78716C] mt-2">오늘의 편집국을 여는 중이에요...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onLogin={handleGoogleLogin} error={authError} />;
  }

  if (!profile) {
    return (
      <OnboardingModal
        defaultName={user.displayName || ''}
        isAdmin={isAdmin}
        onSubmit={handleOnboardingSubmit}
      />
    );
  }

  const navItems: { key: AppTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { key: 'quiz', label: '퀴즈', icon: <BookOpen className="w-4 h-4" /> },
    {
      key: 'wrong',
      label: '오답노트',
      icon: <RotateCcw className="w-4 h-4" />,
      badge: wrongNoteCount > 0 ? wrongNoteCount : undefined,
    },
    { key: 'practice', label: '실습', icon: <ImageIcon className="w-4 h-4" /> },
    { key: 'board', label: '게시판', icon: <MessageSquareText className="w-4 h-4" /> },
    { key: 'ranking', label: '순위', icon: <Trophy className="w-4 h-4" /> },
  ];

  if (isAdmin) {
    navItems.push({
      key: 'admin',
      label: '관리자',
      icon: <ShieldCheck className="w-4 h-4" />,
    });
  }

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1C1917] flex flex-col pb-20 md:pb-0">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FAF8F3]/95 backdrop-blur-xs border-b border-[#E5E0D5]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('quiz')}
            className="font-editorial text-xl font-bold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 cursor-pointer"
          >
            편집국 퀴즈 배틀
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="주요 메뉴"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57534E]"
          >
            {navItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#1C1917] font-semibold border-[#1D4ED8]'
                      : 'border-transparent hover:text-[#1C1917]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="ml-1 font-mono-num text-xs text-[#DC2626] font-bold">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Profile Action */}
          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-white border border-[#D6D0C4] hover:border-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserIcon className="w-3.5 h-3.5 text-[#1D4ED8]" />
            <span className="max-w-[110px] truncate">{profile.nickname}</span>
            <span className="font-mono-num text-[#1D4ED8]">{profile.points}pt</span>
          </button>
        </div>
      </header>

      {/* Global Toast */}
      {globalToast && (
        <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4">
          <div className="px-4 py-3 rounded-lg bg-[#1C1917] text-white text-xs sm:text-sm font-medium flex items-center justify-between gap-3">
            <span>{globalToast}</span>
            <button
              type="button"
              onClick={() => setGlobalToast(null)}
              className="text-xs text-[#D6D0C4] hover:text-white cursor-pointer shrink-0"
            >
              닫기
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex-1">
        {dataLoading && quizzes.length === 0 ? (
          <div className="bg-white border border-[#E5E0D5] rounded-xl p-10 text-center text-sm text-[#78716C]">
            오늘의 편집국 자료를 불러오는 중이에요...
          </div>
        ) : (
          <>
            {activeTab === 'quiz' && (
              <QuizSection
                profile={profile}
                quizzes={quizzes}
                attemptsMap={attemptsMap}
                pinnedNotice={pinnedNotice}
                onCheckInAttendance={handleAttendance}
                onSubmitAnswer={handleSubmitQuizAnswer}
                onOpenNoticeBoard={() => {
                  setBoardInitialCategory('notice');
                  setActiveTab('board');
                }}
              />
            )}

            {activeTab === 'wrong' && (
              <WrongNoteSection
                quizzes={quizzes}
                attemptsMap={attemptsMap}
                onSubmitAnswer={handleSubmitQuizAnswer}
                onGoToQuiz={() => setActiveTab('quiz')}
              />
            )}

            {activeTab === 'practice' && (
              <PracticeSection
                profile={profile}
                isAdmin={isAdmin}
                tasks={tasks}
                submissions={submissions}
                reactions={reactions}
                todayReactionsGiven={todayReactionsGiven}
                onCreateTask={async (input) => {
                  await adminCreatePracticeTask(user.uid, input);
                  setTasks(await fetchPracticeTasks());
                }}
                onCreateSubmission={async (input) => {
                  await createPracticeSubmission(profile, input);
                  const [freshSubs, freshMy, freshAll] = await Promise.all([
                    fetchPracticeSubmissions(),
                    fetchMyProfile(profile.uid),
                    fetchAllProfiles(),
                  ]);
                  setSubmissions(freshSubs);
                  if (freshMy) setProfile(freshMy);
                  setProfiles(freshAll);
                  showToast('실습 결과물을 올렸어요! +5pt 획득!');
                }}
                onDeleteSubmission={async (subId) => {
                  await deletePracticeSubmission(subId);
                  setSubmissions(await fetchPracticeSubmissions());
                  showToast('실습 결과물을 삭제했어요.');
                }}
                onReact={async (sub, emojiKey: EmojiKey) => {
                  const res = await reactToPracticeSubmission(profile, sub, emojiKey);
                  const [freshSubs, freshReacts, freshMy, freshAll, freshAct] = await Promise.all([
                    fetchPracticeSubmissions(),
                    fetchPracticeReactions(),
                    fetchMyProfile(profile.uid),
                    fetchAllProfiles(),
                    fetchTodayDailyActivity(profile.uid),
                  ]);
                  setSubmissions(freshSubs);
                  setReactions(freshReacts);
                  if (freshMy) setProfile(freshMy);
                  setProfiles(freshAll);
                  setTodayReactionsGiven(freshAct?.reactionsGivenCount || 0);
                  if (res.reactorPointsAdded > 0) {
                    showToast('따뜻한 이모지 응원을 남겼어요! (+1pt)');
                  } else {
                    showToast('응원을 남겼어요! (오늘의 응원 포인트 10회를 모두 채웠어요)');
                  }
                }}
                onToggleTeacherPick={async (sub) => {
                  const nextPick = await adminToggleTeacherPick(sub);
                  const [freshSubs, freshAll] = await Promise.all([
                    fetchPracticeSubmissions(),
                    fetchAllProfiles(),
                  ]);
                  setSubmissions(freshSubs);
                  setProfiles(freshAll);
                  showToast(nextPick ? '선생님 픽(+10pt)으로 선정했어요!' : '선생님 픽을 해제했어요.');
                }}
              />
            )}

            {activeTab === 'board' && (
              <BoardSection
                key={boardInitialCategory}
                profile={profile}
                isAdmin={isAdmin}
                posts={posts}
                comments={comments}
                initialCategory={boardInitialCategory}
                onCreatePost={async (input) => {
                  await createBoardPost(profile, isAdmin, input);
                  const [freshPosts, freshMy] = await Promise.all([
                    fetchBoardPosts(),
                    fetchMyProfile(profile.uid),
                  ]);
                  setPosts(freshPosts);
                  if (freshMy) setProfile(freshMy);
                }}
                onUpdatePost={async (postId, input) => {
                  await updateBoardPost(postId, input);
                  setPosts(await fetchBoardPosts());
                }}
                onDeletePost={async (postId) => {
                  await deleteBoardPost(postId);
                  setPosts(await fetchBoardPosts());
                  showToast('게시글을 삭제했어요.');
                }}
                onCreateComment={async (post, text) => {
                  await createBoardComment(profile, post, text);
                  const [freshPosts, freshCmts, freshMy] = await Promise.all([
                    fetchBoardPosts(),
                    fetchBoardComments(),
                    fetchMyProfile(profile.uid),
                  ]);
                  setPosts(freshPosts);
                  setComments(freshCmts);
                  if (freshMy) setProfile(freshMy);
                }}
                onDeleteComment={async (post, commentId) => {
                  await deleteBoardComment(post, commentId);
                  const [freshPosts, freshCmts] = await Promise.all([
                    fetchBoardPosts(),
                    fetchBoardComments(),
                  ]);
                  setPosts(freshPosts);
                  setComments(freshCmts);
                }}
                onAcceptAnswer={async (post, comment) => {
                  await acceptQuestionAnswer(post, comment);
                  const [freshPosts, freshCmts, freshAll] = await Promise.all([
                    fetchBoardPosts(),
                    fetchBoardComments(),
                    fetchAllProfiles(),
                  ]);
                  setPosts(freshPosts);
                  setComments(freshCmts);
                  setProfiles(freshAll);
                }}
                onReportPost={async (post, reason) => {
                  await reportBoardPost(profile.uid, post, reason);
                  setPosts(await fetchBoardPosts());
                }}
              />
            )}

            {activeTab === 'ranking' && (
              <RankingSection
                myProfile={profile}
                profiles={profiles}
                lastRefreshedAt={lastRankingRefresh}
                onRefreshProfiles={handleRefreshRankings}
                onToggleHideRank={handleToggleHideRank}
              />
            )}

            {activeTab === 'admin' && isAdmin && (
              <AdminSection
                quizzes={quizzes}
                submissions={submissions}
                posts={posts}
                onBulkCreateQuizzes={async (rows: ParsedBulkQuizRow[]) => {
                  const count = await adminCreateQuizzesBulk(user.uid, rows);
                  setQuizzes(await fetchAllQuizzes());
                  return count;
                }}
                onDeleteQuiz={async (quizId) => {
                  await adminDeleteQuiz(quizId);
                  setQuizzes(await fetchAllQuizzes());
                  showToast('문제를 삭제했어요.');
                }}
                onToggleTeacherPick={async (sub) => {
                  await adminToggleTeacherPick(sub);
                  const [freshSubs, freshAll] = await Promise.all([
                    fetchPracticeSubmissions(),
                    fetchAllProfiles(),
                  ]);
                  setSubmissions(freshSubs);
                  setProfiles(freshAll);
                }}
                onDeletePost={async (postId) => {
                  await deleteBoardPost(postId);
                  setPosts(await fetchBoardPosts());
                }}
                onRefreshAll={loadAllClassroomData}
                onSeedExampleData={async () => {
                  await adminSeedExampleData(user.uid, profile.nickname);
                  await loadAllClassroomData();
                }}
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Navigation (Compact, < 15% mobile sticky cap combined with header) */}
      <nav
        aria-label="모바일 하단 메뉴"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E5E0D5] px-1 py-1.5"
      >
        <div
          className="grid gap-0.5"
          style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
        >
          {navItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={`mob_${item.key}`}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-[#1D4ED8] font-semibold bg-[#EFF6FF]/60' : 'text-[#57534E]'
                }`}
              >
                <span className="relative">
                  {item.icon}
                  {item.badge !== undefined && (
                    <span className="absolute -top-1.5 -right-2.5 font-mono-num text-[10px] font-bold text-[#DC2626]">
                      {item.badge}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Profile Settings Modal */}
      {showProfileModal && (
        <ProfileSettingsModal
          profile={profile}
          isAdmin={isAdmin}
          onClose={() => setShowProfileModal(false)}
          onSave={handleSaveProfileSettings}
          onLogout={handleLogout}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
