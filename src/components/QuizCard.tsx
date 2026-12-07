import React, { useState } from 'react';
import { CheckCircle2, HelpCircle, Send, XCircle } from 'lucide-react';
import type { Quiz, QuizAttempt } from '../types';
import type { QuizCheckServerResponse } from '../services/firestoreService';

interface QuizCardProps {
  quiz: Quiz;
  attempt?: QuizAttempt;
  reviewMode?: boolean;
  onSubmitAnswer: (
    quiz: Quiz,
    selectedIndex: number,
    existingAttempt?: QuizAttempt
  ) => Promise<{
    result: QuizCheckServerResponse;
    pointsEarned: number;
    removedFromWrongNote: boolean;
  }>;
}

const OPTION_LABELS = ['①', '②', '③', '④', '⑤'];

export const QuizCard: React.FC<QuizCardProps> = ({
  quiz,
  attempt,
  reviewMode = false,
  onSubmitAnswer,
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(
    !reviewMode && attempt ? attempt.selectedIndex : null
  );
  const [showHint, setShowHint] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [freshResult, setFreshResult] = useState<{
    result: QuizCheckServerResponse;
    pointsEarned: number;
    removedFromWrongNote: boolean;
  } | null>(null);

  const isSolvedInNormalMode = !reviewMode && Boolean(attempt);
  const showFeedback = Boolean(freshResult) || isSolvedInNormalMode;

  const displayedCorrectIndex = freshResult
    ? freshResult.result.correctIndex
    : attempt?.revealedCorrectIndex;
  const displayedExplanation = freshResult
    ? freshResult.result.explanation
    : attempt?.revealedExplanation;
  const displayedIsCorrect = freshResult ? freshResult.result.correct : attempt?.isCorrect;

  const handleSubmit = async () => {
    if (selectedIndex === null) return;
    setSubmitting(true);
    setError(null);
    try {
      const outcome = await onSubmitAnswer(quiz, selectedIndex, attempt);
      setFreshResult(outcome);
    } catch (err) {
      setError(err instanceof Error ? err.message : '정답 확인 중 문제가 생겼어요.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <article className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6 transition-colors">
      {/* Unboxed Editorial Kicker */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-[#F0ECE2]">
        <div className="flex items-center gap-2 text-xs text-[#57534E]">
          <span className="font-mono-num font-semibold text-[#1D4ED8] text-sm">
            Q{quiz.number}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-medium text-[#44403C]">{quiz.topic}</span>
          {attempt && !reviewMode && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={`font-semibold ${
                  attempt.needsReview ? 'text-[#B45309]' : 'text-[#15803D]'
                }`}
              >
                {attempt.needsReview ? '완료 (오답 노트 보관)' : '완료'}
              </span>
            </>
          )}
          {reviewMode && attempt && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#B45309]">
                오답 복습 ({attempt.wrongCount}회 오답)
              </span>
            </>
          )}
        </div>

        {quiz.hint && (
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{showHint ? '힌트 닫기' : '힌트 보기'}</span>
          </button>
        )}
      </div>

      {/* Question Text */}
      <h3 className="text-base sm:text-lg font-semibold text-[#1C1917] leading-relaxed mb-4">
        {quiz.question}
      </h3>

      {/* Optional Hint Box */}
      {showHint && quiz.hint && (
        <div className="mb-4 px-4 py-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-sm text-[#78350F] leading-relaxed">
          <span className="font-semibold mr-1.5">편집국 힌트:</span>
          {quiz.hint}
        </div>
      )}

      {/* Options */}
      <div className="space-y-2.5">
        {quiz.options.map((opt, idx) => {
          const isSelected = selectedIndex === idx;
          const isCorrectChoice = showFeedback && displayedCorrectIndex === idx;
          const isWrongSelected =
            showFeedback && isSelected && displayedCorrectIndex !== idx;

          let btnStyle =
            'bg-[#FAF8F3] border-[#E5E0D5] text-[#1C1917] hover:border-[#1D4ED8]/50 hover:bg-white';
          if (isCorrectChoice) {
            btnStyle = 'bg-emerald-50 border-emerald-500 text-emerald-950 font-medium';
          } else if (isWrongSelected) {
            btnStyle = 'bg-red-50 border-red-400 text-red-900';
          } else if (isSelected) {
            btnStyle = 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1E3A8A] font-medium';
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={showFeedback || submitting}
              onClick={() => setSelectedIndex(idx)}
              className={`w-full text-left px-4 py-3 rounded-lg border text-sm sm:text-[15px] leading-snug transition-colors flex items-start gap-3 ${btnStyle} ${
                showFeedback ? 'cursor-default' : 'cursor-pointer'
              }`}
            >
              <span className="font-mono-num shrink-0 mt-0.5 text-sm opacity-80">
                {OPTION_LABELS[idx] || `${idx + 1}.`}
              </span>
              <span className="flex-1">{opt}</span>
              {isCorrectChoice && (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              )}
              {isWrongSelected && (
                <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              )}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Submit Button (only before answer revealed) */}
      {!showFeedback && (
        <div className="mt-5 flex items-center justify-end">
          <button
            type="button"
            disabled={selectedIndex === null || submitting}
            onClick={handleSubmit}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#D6D0C4] disabled:text-[#78716C] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? '서버에서 채점 중...' : reviewMode ? '다시 풀고 채점하기' : '정답 확인하기'}</span>
          </button>
        </div>
      )}

      {/* Server-Verified Answer & Explanation (shown ONLY after solving!) */}
      {showFeedback && displayedExplanation && (
        <div
          className={`mt-5 p-4 rounded-lg border text-sm leading-relaxed ${
            displayedIsCorrect
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
              : 'bg-amber-50/70 border-amber-200 text-amber-950'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-semibold mb-1.5">
            <span className="inline-flex items-center gap-1.5">
              {displayedIsCorrect ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>
                    {freshResult?.removedFromWrongNote
                      ? '대단해요! 오답 노트에서 말끔히 정복했어요!'
                      : '정답이에요! 정말 잘 풀었어요!'}
                  </span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-amber-700" />
                  <span>아쉬워요! 오답 노트에 담아 두었으니 해설 보고 다시 도전해 봐요.</span>
                </>
              )}
            </span>
            {freshResult && freshResult.pointsEarned > 0 && (
              <span className="font-mono-num text-xs font-bold text-[#1D4ED8]">
                +{freshResult.pointsEarned} pt 획득
              </span>
            )}
          </div>
          {typeof displayedCorrectIndex === 'number' && quiz.options[displayedCorrectIndex] && (
            <p className="text-xs font-semibold mb-1.5 opacity-85">
              정답: {OPTION_LABELS[displayedCorrectIndex]} {quiz.options[displayedCorrectIndex]}
            </p>
          )}
          <p className="text-sm opacity-90">{displayedExplanation}</p>
        </div>
      )}
    </article>
  );
};
