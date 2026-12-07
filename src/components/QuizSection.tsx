import React, { useMemo, useState } from 'react';
import { CalendarCheck2, CheckCircle2, Filter, Megaphone, Sparkles } from 'lucide-react';
import { POINT_RULES, type BoardPost, type Profile, type Quiz, type QuizAttempt } from '../types';
import type { QuizCheckServerResponse } from '../services/firestoreService';
import { getKstDateParts } from '../utils/helpers';
import { QuizCard } from './QuizCard';

interface QuizSectionProps {
  profile: Profile;
  quizzes: Quiz[];
  attemptsMap: Map<string, QuizAttempt>;
  pinnedNotice?: BoardPost;
  onCheckInAttendance: () => Promise<void>;
  onSubmitAnswer: (
    quiz: Quiz,
    selectedIndex: number,
    existingAttempt?: QuizAttempt
  ) => Promise<{
    result: QuizCheckServerResponse;
    pointsEarned: number;
    removedFromWrongNote: boolean;
  }>;
  onOpenNoticeBoard: () => void;
}

export const QuizSection: React.FC<QuizSectionProps> = ({
  profile,
  quizzes,
  attemptsMap,
  pinnedNotice,
  onCheckInAttendance,
  onSubmitAnswer,
  onOpenNoticeBoard,
}) => {
  const [onlyNew, setOnlyNew] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<string>('전체');
  const [checkingIn, setCheckingIn] = useState(false);

  const { dateKey, koreanLabel } = getKstDateParts();
  const attendedToday = profile.lastAttendanceDate === dateKey;

  const topics = useMemo(() => {
    const set = new Set<string>();
    quizzes.forEach((q) => set.add(q.topic));
    return ['전체', ...Array.from(set)];
  }, [quizzes]);

  const filteredQuizzes = useMemo(() => {
    return quizzes.filter((q) => {
      if (onlyNew && attemptsMap.has(q.id)) return false;
      if (selectedTopic !== '전체' && q.topic !== selectedTopic) return false;
      return true;
    });
  }, [quizzes, attemptsMap, onlyNew, selectedTopic]);

  const solvedCount = quizzes.filter((q) => attemptsMap.has(q.id)).length;
  const unsolvedCount = Math.max(0, quizzes.length - solvedCount);

  const handleAttendance = async () => {
    if (attendedToday || checkingIn) return;
    setCheckingIn(true);
    try {
      await onCheckInAttendance();
    } finally {
      setCheckingIn(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Pinned Notice Headline Strip */}
      {pinnedNotice && (
        <div className="bg-white border border-[#E5E0D5] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <Megaphone className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5 sm:mt-0" />
            <div className="min-w-0">
              <span className="text-xs font-semibold text-[#DC2626] mr-2">편집국 공지</span>
              <span className="text-sm font-medium text-[#1C1917] break-words">
                {pinnedNotice.title}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenNoticeBoard}
            className="text-xs font-semibold text-[#1D4ED8] hover:underline shrink-0 self-end sm:self-center cursor-pointer whitespace-nowrap"
          >
            공지 자세히 보기
          </button>
        </div>
      )}

      {/* Editorial Front-Page Daily Briefing + Attendance */}
      <section className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <p className="text-xs text-[#78716C] mb-1">
              {koreanLabel} · {profile.team}조 {profile.nickname} 기자님
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1C1917]">
              오늘의 누적 복습 퀴즈
            </h2>
            <p className="text-sm text-[#57534E] mt-1.5">
              최신 문제가 맨 위에 올라와요. {unsolvedCount > 0 ? `아직 안 푼 새 문제가 ${unsolvedCount}개 기다리고 있어요!` : '지금까지 올라온 문제를 모두 완주했어요. 정말 멋져요!'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="text-left sm:text-right">
              <p className="text-xs text-[#78716C]">내 누적 진도</p>
              <p className="font-mono-num text-lg font-bold text-[#1C1917]">
                {solvedCount} / {quizzes.length}문제
              </p>
            </div>
            <button
              type="button"
              onClick={handleAttendance}
              disabled={attendedToday || checkingIn}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                attendedToday
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default'
                  : 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white cursor-pointer'
              }`}
            >
              {attendedToday ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>오늘 출석 완료</span>
                </>
              ) : (
                <>
                  <CalendarCheck2 className="w-4 h-4" />
                  <span>
                    {checkingIn ? '출석 처리 중...' : `오늘 출석 도장 (+${POINT_RULES.ATTENDANCE}pt)`}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="mt-5 pt-4 border-t border-[#F0ECE2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <Filter className="w-3.5 h-3.5 text-[#78716C] shrink-0 mr-1" />
            {topics.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => setSelectedTopic(topic)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedTopic === topic
                    ? 'bg-[#1C1917] text-white'
                    : 'bg-[#FAF8F3] text-[#57534E] hover:text-[#1C1917] hover:bg-[#F0ECE2]'
                }`}
              >
                {topic}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setOnlyNew((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto ${
              onlyNew
                ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
                : 'bg-white border-[#D6D0C4] text-[#44403C] hover:border-[#1C1917]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>새 문제만 보기 ({unsolvedCount})</span>
          </button>
        </div>
      </section>

      {/* Quiz List */}
      {filteredQuizzes.length === 0 ? (
        <div className="bg-white border border-[#E5E0D5] rounded-xl p-10 text-center">
          <p className="font-editorial text-xl font-bold text-[#1C1917] mb-2">
            {onlyNew ? '안 푼 새 문제를 모두 완료했어요!' : '아직 등록된 퀴즈가 없어요.'}
          </p>
          <p className="text-sm text-[#57534E]">
            {onlyNew
              ? '전체 문제 보기로 전환하면 이전에 푼 문제의 해설도 언제든 다시 읽을 수 있어요.'
              : '선생님이 오늘의 문제를 올리면 이곳에 최신 순으로 표시됩니다.'}
          </p>
          {onlyNew && (
            <button
              type="button"
              onClick={() => setOnlyNew(false)}
              className="mt-4 px-4 py-2 text-sm font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
            >
              전체 문제 보기
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredQuizzes.map((quiz) => (
            <QuizCard
              key={quiz.id}
              quiz={quiz}
              attempt={attemptsMap.get(quiz.id)}
              onSubmitAnswer={onSubmitAnswer}
            />
          ))}
        </div>
      )}
    </div>
  );
};
