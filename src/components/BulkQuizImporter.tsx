import React, { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardPaste, PlusCircle, Trash2, Upload } from 'lucide-react';
import type { ParsedBulkQuizRow, Quiz } from '../types';
import { parseBulkQuizzes } from '../utils/helpers';

interface BulkQuizImporterProps {
  existingQuizzes: Quiz[];
  onBulkCreate: (rows: ParsedBulkQuizRow[]) => Promise<number>;
  onDeleteQuiz: (quizId: string) => Promise<void>;
}

const SAMPLE_TSV = `번호\t주제\t문제\t보기\t정답\t힌트\t해설
11\tpandas\t데이터프레임의 상위 5개 행을 빠르게 미리 볼 때 사용하는 메서드는?\thead() | tail() | info() | shape\t1\t영어로 "머리"를 뜻하는 단어를 떠올려 보세요!\tdf.head()는 기본적으로 위에서 5개 행을 보여 주어 데이터 구조를 빠르게 파악할 때 자주 씁니다.
12\t시각화\t연속형 숫자의 분포(빈도)를 막대 모양으로 확인하기에 가장 알맞은 그래프는?\t원그래프 | 히스토그램 | 산점도 | 누적 영역 그래프\t2\t구간(bin)별로 값이 얼마나 몰려 있는지 보여 주는 그래프예요.\t히스토그램(Histogram)은 수치형 데이터를 여러 구간으로 나누어 분포 모양과 치우침을 확인하는 데 딱 좋아요.`;

export const BulkQuizImporter: React.FC<BulkQuizImporterProps> = ({
  existingQuizzes,
  onBulkCreate,
  onDeleteQuiz,
}) => {
  const nextNumber = useMemo(() => {
    const maxNum = existingQuizzes.reduce((acc, q) => Math.max(acc, q.number), 0);
    return maxNum + 1;
  }, [existingQuizzes]);

  const [mode, setMode] = useState<'bulk' | 'single'>('bulk');
  const [rawText, setRawText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Single quiz form state
  const [sNum, setSNum] = useState(nextNumber);
  const [sTopic, setSTopic] = useState('pandas');
  const [sQuestion, setSQuestion] = useState('');
  const [sOptions, setSOptions] = useState(['', '', '', '']);
  const [sAnswerIndex, setSAnswerIndex] = useState(0);
  const [sHint, setSHint] = useState('');
  const [sExplanation, setSExplanation] = useState('');

  const parsedRows = useMemo(
    () => parseBulkQuizzes(rawText, nextNumber),
    [rawText, nextNumber]
  );

  const validCount = parsedRows.filter((r) => !r.error).length;
  const errorCount = parsedRows.filter((r) => Boolean(r.error)).length;

  const handleBulkSubmit = async () => {
    if (validCount === 0) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const count = await onBulkCreate(parsedRows);
      setFeedback(`${count}개의 문제를 Firestore와 채점 서버에 한꺼번에 등록했어요!`);
      setRawText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '문제 등록 중 오류가 발생했어요.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedOptions = sOptions.map((o) => o.trim()).filter(Boolean);
    if (cleanedOptions.length < 2) {
      setError('보기를 최소 2개 이상 입력해 주세요.');
      return;
    }
    if (sAnswerIndex >= cleanedOptions.length) {
      setError('정답 번호가 입력된 보기 개수보다 큽니다.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const row: ParsedBulkQuizRow = {
        number: Number(sNum) || nextNumber,
        topic: sTopic.trim() || '데이터분석',
        question: sQuestion.trim(),
        options: cleanedOptions,
        answerIndex: sAnswerIndex,
        answerText: cleanedOptions[sAnswerIndex],
        hint: sHint.trim(),
        explanation: sExplanation.trim() || '정답 해설을 확인해 보세요.',
      };
      await onBulkCreate([row]);
      setFeedback(`Q${row.number} 문제가 등록되었어요!`);
      setSNum(row.number + 1);
      setSQuestion('');
      setSOptions(['', '', '', '']);
      setSHint('');
      setSExplanation('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '문제 등록 중 오류가 발생했어요.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-[#F0ECE2]">
          <div>
            <h3 className="font-editorial text-xl font-bold text-[#1C1917]">
              퀴즈 문제 등록 (정답은 서버·관리자 전용으로 안전하게 분리 저장)
            </h3>
            <p className="text-xs text-[#78716C] mt-1">
              현재 마지막 번호는 Q{nextNumber - 1}입니다. 다음 추천 번호: Q{nextNumber}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#FAF8F3] border border-[#E5E0D5] rounded-lg">
            <button
              type="button"
              onClick={() => setMode('bulk')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'bulk' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
              }`}
            >
              표/CSV 일괄 등록
            </button>
            <button
              type="button"
              onClick={() => {
                setSNum(nextNumber);
                setMode('single');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'single' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
              }`}
            >
              1문제 직접 입력
            </button>
          </div>
        </div>

        {feedback && (
          <div className="mb-4 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
        {error && (
          <div className="mb-4 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        {mode === 'bulk' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
              <span>
                형식: <strong>번호, 주제, 문제, 보기(| 또는 ; 구분), 정답(1~4 또는 텍스트), 힌트, 해설</strong> (엑셀·구글 시트 복사 붙여넣기 지원)
              </span>
              <button
                type="button"
                onClick={() => setRawText(SAMPLE_TSV)}
                className="inline-flex items-center gap-1 text-[#1D4ED8] font-semibold hover:underline cursor-pointer whitespace-nowrap"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>예시 표 채워 보기</span>
              </button>
            </div>

            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              rows={7}
              placeholder={`번호\t주제\t문제\t보기\t정답\t힌트\t해설\n${nextNumber}\tpandas\t문제 내용을 입력하세요\t보기1 | 보기2 | 보기3 | 보기4\t1\t힌트\t해설`}
              className="w-full p-3.5 text-xs font-mono bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
            />

            {parsedRows.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#1C1917]">
                    미리보기: 총 {parsedRows.length}행 (등록 가능 {validCount}개 · 오류 {errorCount}개)
                  </span>
                  <button
                    type="button"
                    disabled={validCount === 0 || submitting}
                    onClick={handleBulkSubmit}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{submitting ? '등록 중...' : `${validCount}개 문제 일괄 등록하기`}</span>
                  </button>
                </div>

                <div className="overflow-x-auto border border-[#E5E0D5] rounded-lg">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#FAF8F3] text-[#57534E] border-b border-[#E5E0D5]">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold whitespace-nowrap">번호</th>
                        <th className="py-2.5 px-3 font-semibold whitespace-nowrap">주제</th>
                        <th className="py-2.5 px-3 font-semibold">문제</th>
                        <th className="py-2.5 px-3 font-semibold whitespace-nowrap">정답</th>
                        <th className="py-2.5 px-3 font-semibold whitespace-nowrap">상태</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0ECE2]">
                      {parsedRows.map((row, i) => (
                        <tr key={i} className={row.error ? 'bg-red-50/50' : ''}>
                          <td className="py-2 px-3 font-mono-num font-semibold">Q{row.number}</td>
                          <td className="py-2 px-3 whitespace-nowrap">{row.topic}</td>
                          <td className="py-2 px-3 max-w-xs truncate">{row.question}</td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            {row.answerIndex >= 0 ? `${row.answerIndex + 1}번 (${row.answerText})` : '-'}
                          </td>
                          <td className="py-2 px-3">
                            {row.error ? (
                              <span className="text-red-700 font-medium">{row.error}</span>
                            ) : (
                              <span className="text-emerald-700 font-medium">정상</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSingleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">번호 (Q)</label>
                <input
                  type="number"
                  min={1}
                  value={sNum}
                  onChange={(e) => setSNum(Number(e.target.value))}
                  required
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg"
                />
              </div>
              <div className="col-span-1 sm:col-span-3">
                <label className="block text-xs font-semibold text-[#44403C] mb-1">주제 태그</label>
                <input
                  type="text"
                  value={sTopic}
                  onChange={(e) => setSTopic(e.target.value)}
                  maxLength={40}
                  placeholder="예: pandas, 결측치, 표본추출"
                  required
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#44403C] mb-1">문제</label>
              <textarea
                value={sQuestion}
                onChange={(e) => setSQuestion(e.target.value)}
                rows={2}
                required
                className="w-full px-3 py-2 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {sOptions.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="single-answer"
                    checked={sAnswerIndex === idx}
                    onChange={() => setSAnswerIndex(idx)}
                    aria-label={`${idx + 1}번을 정답으로 선택`}
                  />
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => {
                      const next = [...sOptions];
                      next[idx] = e.target.value;
                      setSOptions(next);
                    }}
                    placeholder={`보기 ${idx + 1}${idx < 2 ? ' (필수)' : ''}`}
                    required={idx < 2}
                    className="flex-1 px-3 py-2 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">힌트</label>
                <input
                  type="text"
                  value={sHint}
                  onChange={(e) => setSHint(e.target.value)}
                  maxLength={500}
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">해설 (푼 뒤 공개)</label>
                <input
                  type="text"
                  value={sExplanation}
                  onChange={(e) => setSExplanation(e.target.value)}
                  maxLength={1500}
                  required
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>{submitting ? '등록 중...' : '문제 등록하기'}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Existing Quiz Quick List */}
      <div className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6">
        <h4 className="text-sm font-bold text-[#1C1917] mb-3">
          등록된 전체 문제 ({existingQuizzes.length}개)
        </h4>
        <div className="divide-y divide-[#F0ECE2] max-h-72 overflow-y-auto">
          {existingQuizzes.map((q) => (
            <div key={q.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
              <div className="min-w-0 flex items-center gap-2">
                <span className="font-mono-num text-xs font-semibold text-[#1D4ED8] shrink-0">
                  Q{q.number}
                </span>
                <span className="text-xs text-[#78716C] shrink-0">{q.topic}</span>
                <span className="truncate text-[#1C1917]">{q.question}</span>
              </div>
              <button
                type="button"
                onClick={() => onDeleteQuiz(q.id)}
                title="문제 삭제"
                className="p-1.5 text-[#78716C] hover:text-red-600 rounded hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
