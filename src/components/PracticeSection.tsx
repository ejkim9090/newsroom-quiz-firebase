import React, { useMemo, useState } from 'react';
import {
  Award,
  ExternalLink,
  ImagePlus,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  POINT_RULES,
  REACTION_EMOJIS,
  type EmojiKey,
  type PracticeReaction,
  type PracticeSubmission,
  type PracticeTask,
  type Profile,
} from '../types';
import { formatKoreanDate, isSafeHttpUrl, resizeImageTo800px } from '../utils/helpers';

interface PracticeSectionProps {
  profile: Profile;
  isAdmin: boolean;
  tasks: PracticeTask[];
  submissions: PracticeSubmission[];
  reactions: PracticeReaction[];
  todayReactionsGiven: number;
  onCreateTask: (input: {
    title: string;
    description: string;
    topic: string;
    dateLabel: string;
  }) => Promise<void>;
  onCreateSubmission: (input: {
    taskId: string;
    imageDataUrl: string;
    linkUrl: string;
    caption: string;
  }) => Promise<void>;
  onDeleteSubmission: (submissionId: string) => Promise<void>;
  onReact: (submission: PracticeSubmission, emojiKey: EmojiKey) => Promise<void>;
  onToggleTeacherPick: (submission: PracticeSubmission) => Promise<void>;
}

export const PracticeSection: React.FC<PracticeSectionProps> = ({
  profile,
  isAdmin,
  tasks,
  submissions,
  reactions,
  todayReactionsGiven,
  onCreateTask,
  onCreateSubmission,
  onDeleteSubmission,
  onReact,
  onToggleTeacherPick,
}) => {
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [showSubmitForm, setShowSubmitForm] = useState(false);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [activeSubmissionId, setActiveSubmissionId] = useState<string | null>(null);

  // Submission form state
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [imageInfo, setImageInfo] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Admin task form state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskTopic, setTaskTopic] = useState('pandas');
  const [taskDateLabel, setTaskDateLabel] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [creatingTask, setCreatingTask] = useState(false);

  // Reaction busy state
  const [reactingKey, setReactingKey] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const currentTaskId = selectedTaskId || tasks[0]?.id || '';
  const currentTask = tasks.find((t) => t.id === currentTaskId) || tasks[0];

  const taskSubmissions = useMemo(
    () => submissions.filter((s) => s.taskId === currentTask?.id),
    [submissions, currentTask?.id]
  );

  const topThreeSubmissions = useMemo(() => {
    return [...taskSubmissions]
      .sort((a, b) => {
        if (b.totalReactions !== a.totalReactions) return b.totalReactions - a.totalReactions;
        return (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0);
      })
      .slice(0, 3);
  }, [taskSubmissions]);

  const myReactionSet = useMemo(() => {
    const set = new Set<string>();
    for (const r of reactions) {
      if (r.reactorUid === profile.uid) {
        set.add(`${r.submissionId}_${r.emojiKey}`);
      }
    }
    return set;
  }, [reactions, profile.uid]);

  const activeSubmission = useMemo(
    () => submissions.find((s) => s.id === activeSubmissionId) || null,
    [submissions, activeSubmissionId]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    try {
      const resized = await resizeImageTo800px(file);
      setImageDataUrl(resized);
      const kb = Math.round((resized.length * 3) / 4 / 1024);
      setImageInfo(`가로 최대 800px 자동 축소 완료 (약 ${kb}KB)`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '이미지를 처리하지 못했어요.');
    }
  };

  const handleSubmitPractice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTask) return;
    if (!imageDataUrl) {
      setFormError('화면 캡처 이미지를 1장 올려 주세요.');
      return;
    }
    if (!isSafeHttpUrl(linkUrl)) {
      setFormError('링크는 http:// 또는 https:// 로 시작해야 해요.');
      return;
    }
    if (caption.trim().length < 1) {
      setFormError('한 줄 설명을 적어 주세요.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await onCreateSubmission({
        taskId: currentTask.id,
        imageDataUrl,
        linkUrl: linkUrl.trim(),
        caption: caption.trim(),
      });
      setImageDataUrl('');
      setImageInfo('');
      setLinkUrl('');
      setCaption('');
      setShowSubmitForm(false);
      setActionToast(`실습 결과물이 올라갔어요! (+${POINT_RULES.PRACTICE_SUBMIT}pt)`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '업로드 중 문제가 생겼어요.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || !taskDesc.trim()) return;
    setCreatingTask(true);
    try {
      await onCreateTask({
        title: taskTitle.trim(),
        description: taskDesc.trim(),
        topic: taskTopic.trim() || '실습',
        dateLabel: taskDateLabel.trim() || '오늘의 실습',
      });
      setTaskTitle('');
      setTaskDesc('');
      setTaskDateLabel('');
      setShowTaskForm(false);
      setActionToast('새 오늘의 실습 카드가 발행되었어요!');
    } finally {
      setCreatingTask(false);
    }
  };

  const handleEmojiClick = async (submission: PracticeSubmission, emojiKey: EmojiKey) => {
    if (submission.authorUid === profile.uid) return;
    if (myReactionSet.has(`${submission.id}_${emojiKey}`)) return;
    setReactingKey(`${submission.id}_${emojiKey}`);
    setActionToast(null);
    try {
      await onReact(submission, emojiKey);
    } catch (err) {
      setActionToast(err instanceof Error ? err.message : '반응을 남기지 못했어요.');
    } finally {
      setReactingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Task Selector */}
      <section className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#DC2626] mb-1">
              편집국 포토 데스크 · 화면 캡처 공유
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1C1917]">실습 갤러리</h2>
            <p className="text-sm text-[#57534E] mt-1.5">
              오늘 만든 그래프나 코드 캡처를 올리면 <strong>+{POINT_RULES.PRACTICE_SUBMIT}pt</strong>!
              친구 작품에 이모지 응원을 남기면 하루 10회까지 <strong>+1pt</strong>를 드려요.
              <span className="ml-1.5 font-mono-num text-xs text-[#1D4ED8] font-semibold">
                (오늘 응원 {todayReactionsGiven}/{POINT_RULES.REACTION_GIVEN_DAILY_MAX})
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowTaskForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-[#FAF8F3] border border-[#D6D0C4] hover:border-[#1C1917] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>오늘의 실습 만들기</span>
              </button>
            )}
            {currentTask && (
              <button
                type="button"
                onClick={() => setShowSubmitForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-4 h-4" />
                <span>{showSubmitForm ? '올리기 닫기' : '내 결과물 올리기'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Task Selector Tabs */}
        {tasks.length > 1 && (
          <div className="mt-4 pt-4 border-t border-[#F0ECE2] flex items-center gap-2 overflow-x-auto">
            {tasks.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => setSelectedTaskId(task.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  currentTask?.id === task.id
                    ? 'bg-[#1C1917] text-white'
                    : 'bg-[#FAF8F3] text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {task.dateLabel} · {task.topic}
              </button>
            ))}
          </div>
        )}

        {actionToast && (
          <div className="mt-4 p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-medium text-[#1E3A8A]">
            {actionToast}
          </div>
        )}

        {/* Admin New Practice Task Form */}
        {isAdmin && showTaskForm && (
          <form
            onSubmit={handleCreateTask}
            className="mt-5 pt-5 border-t border-[#E5E0D5] space-y-3"
          >
            <h3 className="text-sm font-bold text-[#1C1917]">새 오늘의 실습 카드 발행</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="실습 제목 (예: 오늘의 실습 #2: 결측치 정제하기)"
                maxLength={120}
                required
                className="sm:col-span-2 px-3.5 py-2 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg"
              />
              <input
                type="text"
                value={taskTopic}
                onChange={(e) => setTaskTopic(e.target.value)}
                placeholder="주제 (예: pandas · 시각화)"
                maxLength={40}
                required
                className="px-3.5 py-2 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={taskDateLabel}
                onChange={(e) => setTaskDateLabel(e.target.value)}
                placeholder="회차/날짜 표시 (예: 2회차 실습)"
                maxLength={30}
                className="px-3.5 py-2 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg"
              />
              <input
                type="text"
                value={taskDesc}
                onChange={(e) => setTaskDesc(e.target.value)}
                placeholder="학생들에게 안내할 실습 설명을 적어 주세요"
                maxLength={1000}
                required
                className="sm:col-span-2 px-3.5 py-2 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTaskForm(false)}
                className="px-4 py-2 text-xs font-medium text-[#57534E] cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={creatingTask}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1C1917] hover:bg-[#292524] rounded-lg cursor-pointer"
              >
                {creatingTask ? '발행 중...' : '실습 카드 발행하기'}
              </button>
            </div>
          </form>
        )}

        {/* Current Task Card Info */}
        {currentTask && (
          <div className="mt-5 pt-5 border-t border-[#E5E0D5]">
            <div className="flex items-center gap-2 text-xs text-[#78716C] mb-1">
              <span className="font-semibold text-[#1D4ED8]">{currentTask.dateLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{currentTask.topic}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">제출 {taskSubmissions.length}건</span>
            </div>
            <h3 className="text-lg font-bold text-[#1C1917]">{currentTask.title}</h3>
            <p className="text-sm text-[#57534E] mt-1 leading-relaxed">{currentTask.description}</p>
          </div>
        )}

        {/* Student Practice Submission Form */}
        {showSubmitForm && currentTask && (
          <form
            onSubmit={handleSubmitPractice}
            className="mt-5 pt-5 border-t border-[#E5E0D5] space-y-4"
          >
            <h4 className="text-sm font-bold text-[#1C1917]">내 실습 화면 캡처 올리기</h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1.5">
                  화면 캡처 1장 (가로 800px 자동 축소)
                </label>
                <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-[#D6D0C4] hover:border-[#1D4ED8] rounded-lg bg-[#FAF8F3] cursor-pointer transition-colors text-center">
                  <ImagePlus className="w-6 h-6 text-[#57534E] mb-1.5" />
                  <span className="text-xs font-semibold text-[#1C1917]">
                    {imageDataUrl ? '다른 캡처 이미지로 바꾸기' : '클릭해서 캡처 이미지 선택'}
                  </span>
                  <span className="text-[11px] text-[#78716C] mt-0.5">
                    PNG, JPG, WebP 지원 · 자동 리사이즈 저장
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                {imageInfo && (
                  <p className="text-[11px] text-emerald-700 font-medium mt-1.5">{imageInfo}</p>
                )}
              </div>

              {imageDataUrl && (
                <div className="rounded-lg overflow-hidden border border-[#E5E0D5] bg-[#FAF8F3] aspect-[4/3]">
                  <img
                    src={imageDataUrl}
                    alt="업로드 미리보기"
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#44403C] mb-1">
                한 줄 설명 (필수, 최대 200자)
              </label>
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                maxLength={200}
                required
                placeholder="예: groupby로 요일별 기사 조회수를 집계해서 막대그래프로 그려 봤어요!"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#44403C] mb-1">
                참고 링크 (선택 · Colab, GitHub, Notion 등 https:// 주소)
              </label>
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                maxLength={500}
                placeholder="https://colab.research.google.com/..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {formError}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSubmitForm(false)}
                className="px-4 py-2 text-xs font-medium text-[#57534E] cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg cursor-pointer"
              >
                {submitting ? '올리는 중...' : `실습 결과물 올리기 (+${POINT_RULES.PRACTICE_SUBMIT}pt)`}
              </button>
            </div>
          </form>
        )}
      </section>

      {!currentTask ? (
        <div className="bg-white border border-[#E5E0D5] rounded-xl p-10 text-center text-sm text-[#57534E]">
          아직 등록된 오늘의 실습 카드가 없어요. 선생님이 실습 미션을 열면 이곳에 표시됩니다!
        </div>
      ) : taskSubmissions.length === 0 ? (
        <div className="bg-white border border-[#E5E0D5] rounded-xl p-10 text-center">
          <p className="font-editorial text-lg font-bold text-[#1C1917] mb-1">
            아직 첫 번째 실습 결과물을 기다리고 있어요!
          </p>
          <p className="text-sm text-[#57534E]">
            가장 먼저 캡처를 올려 친구들에게 멋진 영감을 나눠 주세요.
          </p>
        </div>
      ) : (
        <>
          {/* Top 3 Highlighted Submissions */}
          {topThreeSubmissions.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h3 className="font-editorial text-xl font-bold text-[#1C1917]">
                  반응이 뜨거운 우수 실습 TOP {topThreeSubmissions.length}
                </h3>
                <span className="text-xs text-[#78716C]">누르면 크게 볼 수 있어요</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {topThreeSubmissions.map((sub, rankIdx) => (
                  <article
                    key={`top_${sub.id}`}
                    className="bg-white border border-[#E5E0D5] rounded-xl overflow-hidden flex flex-col hover:border-[#1D4ED8]/60 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveSubmissionId(sub.id)}
                      className="text-left flex-1 flex flex-col cursor-pointer"
                    >
                      <div className="relative aspect-[4/3] w-full bg-[#F5F2EB] overflow-hidden border-b border-[#F0ECE2]">
                        <img
                          src={sub.imageDataUrl}
                          alt={`${sub.authorNickname}님의 실습 캡처`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2 text-xs text-[#78716C] mb-1.5">
                            <span className="font-semibold text-[#1D4ED8]">
                              인기 {rankIdx + 1}위
                              {sub.teacherPick ? ' · 선생님 픽' : ''}
                            </span>
                            <span className="font-mono-num">반응 {sub.totalReactions}</span>
                          </div>
                          <p className="text-sm font-medium text-[#1C1917] line-clamp-2 leading-snug">
                            {sub.caption}
                          </p>
                        </div>
                        <p className="text-xs text-[#78716C] mt-3">
                          {sub.authorTeam}조 {sub.authorNickname} · {formatKoreanDate(sub.createdAt)}
                        </p>
                      </div>
                    </button>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Full Compact Thumbnail Gallery */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h3 className="font-editorial text-xl font-bold text-[#1C1917]">
                전체 실습 결과물 ({taskSubmissions.length})
              </h3>
              <span className="text-xs text-[#78716C]">작은 미리보기를 누르면 확대 & 응원하기</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {taskSubmissions.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setActiveSubmissionId(sub.id)}
                  className="bg-white border border-[#E5E0D5] hover:border-[#1D4ED8] rounded-xl overflow-hidden text-left transition-colors flex flex-col cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full bg-[#F5F2EB] overflow-hidden border-b border-[#F0ECE2]">
                    <img
                      src={sub.imageDataUrl}
                      alt={`${sub.authorNickname}님의 실습 미리보기`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-3 flex-1 flex flex-col justify-between">
                    <p className="text-xs font-medium text-[#1C1917] line-clamp-2 leading-snug">
                      {sub.caption}
                    </p>
                    <div className="mt-2 pt-2 border-t border-[#F5F2EB] flex items-center justify-between text-[11px] text-[#78716C]">
                      <span className="truncate">
                        {sub.authorTeam}조 {sub.authorNickname}
                      </span>
                      <span className="font-mono-num shrink-0 ml-1">
                        {sub.teacherPick ? '★ ' : ''}반응 {sub.totalReactions}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </>
      )}

      {/* Large Lightbox Modal */}
      {activeSubmission && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveSubmissionId(null)}
        >
          <div
            className="bg-white border border-[#E5E0D5] rounded-xl max-w-3xl w-full max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E5E0D5]">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-[#78716C]">
                  <span className="font-semibold text-[#1C1917]">
                    {activeSubmission.authorTeam}조 {activeSubmission.authorNickname}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatKoreanDate(activeSubmission.createdAt)}</span>
                  {activeSubmission.teacherPick && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#DC2626]">선생님 픽 선정 (+10pt)</span>
                    </>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveSubmissionId(null)}
                aria-label="닫기"
                className="p-2 text-[#78716C] hover:text-[#1C1917] rounded-lg hover:bg-[#FAF8F3] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#FAF8F3] border-b border-[#E5E0D5] p-3 sm:p-4 flex justify-center">
              <img
                src={activeSubmission.imageDataUrl}
                alt={`${activeSubmission.authorNickname}님의 실습 캡처 크게 보기`}
                referrerPolicy="no-referrer"
                className="max-h-[55vh] w-auto object-contain rounded-lg border border-[#E5E0D5] bg-white"
              />
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              <div>
                <p className="text-base font-medium text-[#1C1917] leading-relaxed">
                  {activeSubmission.caption}
                </p>
                {activeSubmission.linkUrl && isSafeHttpUrl(activeSubmission.linkUrl) && (
                  <a
                    href={activeSubmission.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 mt-2.5 text-xs font-semibold text-[#1D4ED8] hover:underline break-all"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>{activeSubmission.linkUrl}</span>
                  </a>
                )}
              </div>

              {/* Emoji Reaction Bar */}
              <div className="pt-4 border-t border-[#F0ECE2]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-semibold text-[#44403C]">
                    {activeSubmission.authorUid === profile.uid
                      ? '내가 올린 결과물이에요 (내 글에는 이모지 반응을 남길 수 없어요)'
                      : '친구에게 따뜻한 이모지 응원을 남겨 주세요 (같은 이모지 1회)'}
                  </span>
                  <span className="text-xs font-mono-num text-[#78716C]">
                    받은 반응 포인트 {activeSubmission.rewardedReactionPoints}/
                    {POINT_RULES.REACTION_RECEIVED_MAX_PER_SUBMISSION}pt
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {REACTION_EMOJIS.map((item) => {
                    const count = activeSubmission.reactionCounts[item.key] || 0;
                    const isMine = activeSubmission.authorUid === profile.uid;
                    const alreadyPressed = myReactionSet.has(
                      `${activeSubmission.id}_${item.key}`
                    );
                    const isBusy = reactingKey === `${activeSubmission.id}_${item.key}`;
                    const disabled = isMine || alreadyPressed || isBusy;

                    return (
                      <button
                        key={item.key}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleEmojiClick(activeSubmission, item.key)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                          alreadyPressed
                            ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8] cursor-default'
                            : isMine
                            ? 'bg-[#FAF8F3] border-[#E5E0D5] text-[#78716C] cursor-default'
                            : 'bg-white border-[#D6D0C4] text-[#1C1917] hover:border-[#1D4ED8] hover:bg-[#EFF6FF]/40 cursor-pointer'
                        }`}
                      >
                        <span aria-hidden="true">{item.emoji}</span>
                        <span>{item.label}</span>
                        <span className="font-mono-num ml-0.5">{count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Author / Admin Actions */}
              {(activeSubmission.authorUid === profile.uid || isAdmin) && (
                <div className="pt-4 border-t border-[#F0ECE2] flex flex-wrap items-center justify-between gap-3">
                  {isAdmin ? (
                    <button
                      type="button"
                      onClick={() => onToggleTeacherPick(activeSubmission)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                        activeSubmission.teacherPick
                          ? 'bg-[#DC2626] text-white border-[#DC2626]'
                          : 'bg-[#FAF8F3] text-[#1C1917] border-[#D6D0C4] hover:border-[#DC2626]'
                      }`}
                    >
                      <Award className="w-3.5 h-3.5" />
                      <span>
                        {activeSubmission.teacherPick ? '선생님 픽 해제' : '선생님 픽 지정 (+10pt)'}
                      </span>
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteSubmission(activeSubmission.id);
                      setActiveSubmissionId(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#78716C] hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>결과물 삭제</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
