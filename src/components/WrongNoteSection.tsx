import React from 'react';
import { BookOpenCheck, CheckCircle2 } from 'lucide-react';
import { POINT_RULES, type Quiz, type QuizAttempt } from '../types';
import type { QuizCheckServerResponse } from '../services/firestoreService';
import { QuizCard } from './QuizCard';

interface WrongNoteSectionProps {
  quizzes: Quiz[];
  attemptsMap: Map<string, QuizAttempt>;
  onSubmitAnswer: (
    quiz: Quiz,
    selectedIndex: number,
    existingAttempt?: QuizAttempt
  ) => Promise<{
    result: QuizCheckServerResponse;
    pointsEarned: number;
    removedFromWrongNote: boolean;
  }>;
  onGoToQuiz: () => void;
}

export const WrongNoteSection: React.FC<WrongNoteSectionProps> = ({
  quizzes,
  attemptsMap,
  onSubmitAnswer,
  onGoToQuiz,
}) => {
  const wrongQuizzes = quizzes.filter((q) => {
    const attempt = attemptsMap.get(q.id);
    return Boolean(attempt && attempt.needsReview);
  });

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6">
        <p className="text-xs text-[#B45309] font-semibold mb-1">
          나만의 맞춤 복습 수첩
        </p>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1C1917]">오답 노트</h2>
            <p className="text-sm text-[#57534E] mt-1.5">
              틀렸던 문제를 다시 풀고 맞히면 오답 노트에서 자동으로 사라지고{' '}
              <strong className="text-[#1D4ED8]">+{POINT_RULES.QUIZ_RETRY_CORRECT}pt</strong>를 드려요!
            </p>
          </div>
          <p className="font-mono-num text-sm font-semibold text-[#1C1917]">
            복습할 문제 {wrongQuizzes.length}개
          </p>
        </div>
      </section>

      {wrongQuizzes.length === 0 ? (
        <div className="bg-white border border-[#E5E0D5] rounded-xl p-10 text-center">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="font-editorial text-xl font-bold text-[#1C1917] mb-2">
            오답 노트가 깔끔하게 비어 있어요!
          </h3>
          <p className="text-sm text-[#57534E] max-w-md mx-auto leading-relaxed">
            지금까지 푼 문제들을 완벽하게 소화했거나 아직 틀린 문제가 없어요. 새로운 누적 퀴즈에 도전해 볼까요?
          </p>
          <button
            type="button"
            onClick={onGoToQuiz}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
          >
            <BookOpenCheck className="w-4 h-4" />
            <span>누적 복습 퀴즈 풀러 가기</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {wrongQuizzes.map((quiz) => (
            <QuizCard
              key={`wrong_${quiz.id}_${attemptsMap.get(quiz.id)?.attemptsCount || 0}`}
              quiz={quiz}
              attempt={attemptsMap.get(quiz.id)}
              reviewMode
              onSubmitAnswer={onSubmitAnswer}
            />
          ))}
        </div>
      )}
    </div>
  );
};
