import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ExternalLink,
  Flag,
  MessageSquare,
  Pin,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import {
  POINT_RULES,
  type BoardCategory,
  type BoardComment,
  type BoardPost,
  type Profile,
} from '../types';
import { formatKoreanDate, isSafeHttpUrl } from '../utils/helpers';

const PAGE_SIZE = 20;

interface BoardSectionProps {
  profile: Profile;
  isAdmin: boolean;
  posts: BoardPost[];
  comments: BoardComment[];
  initialCategory?: BoardCategory;
  onCreatePost: (input: {
    category: BoardCategory;
    title: string;
    content: string;
    topic: string;
    linkUrl: string;
    isPinned?: boolean;
  }) => Promise<void>;
  onUpdatePost: (
    postId: string,
    input: { title: string; content: string; topic: string; linkUrl: string }
  ) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onCreateComment: (post: BoardPost, content: string) => Promise<void>;
  onDeleteComment: (post: BoardPost, commentId: string) => Promise<void>;
  onAcceptAnswer: (post: BoardPost, comment: BoardComment) => Promise<void>;
  onReportPost: (post: BoardPost, reason: string) => Promise<void>;
}

const CATEGORY_TABS: { key: BoardCategory; label: string; desc: string }[] = [
  { key: 'notice', label: '공지', desc: '선생님이 올리는 수업 안내와 상단 고정 공지' },
  { key: 'question', label: '질문', desc: '궁금한 점을 묻고 답변 채택 시 답변자 +5pt' },
  { key: 'resource', label: '자료 링크함', desc: '주제 태그로 정리하는 유용한 데이터·학습 링크' },
];

export const BoardSection: React.FC<BoardSectionProps> = ({
  profile,
  isAdmin,
  posts,
  comments,
  initialCategory = 'notice',
  onCreatePost,
  onUpdatePost,
  onDeletePost,
  onCreateComment,
  onDeleteComment,
  onAcceptAnswer,
  onReportPost,
}) => {
  const [category, setCategory] = useState<BoardCategory>(initialCategory);
  const [topicFilter, setTopicFilter] = useState<string>('전체');
  const [page, setPage] = useState<number>(1);
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [showWriteForm, setShowWriteForm] = useState(false);

  // Write / Edit form
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [topic, setTopic] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [isPinned, setIsPinned] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Comment input
  const [commentText, setCommentText] = useState('');
  const [commenting, setCommenting] = useState(false);

  // Report UI
  const [reportingPostId, setReportingPostId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('주제와 무관한 내용');
  const [toast, setToast] = useState<string | null>(null);

  const categoryPosts = useMemo(() => {
    const filtered = posts.filter((p) => {
      if (p.category !== category) return false;
      if (category === 'resource' && topicFilter !== '전체' && p.topic !== topicFilter) {
        return false;
      }
      return true;
    });
    return filtered.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0);
    });
  }, [posts, category, topicFilter]);

  const resourceTopics = useMemo(() => {
    const set = new Set<string>();
    posts
      .filter((p) => p.category === 'resource' && p.topic)
      .forEach((p) => set.add(p.topic));
    return ['전체', ...Array.from(set)];
  }, [posts]);

  const totalPages = Math.max(1, Math.ceil(categoryPosts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedPosts = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return categoryPosts.slice(start, start + PAGE_SIZE);
  }, [categoryPosts, safePage]);

  const commentsByPost = useMemo(() => {
    const map = new Map<string, BoardComment[]>();
    for (const c of comments) {
      const list = map.get(c.postId) || [];
      list.push(c);
      map.set(c.postId, list);
    }
    return map;
  }, [comments]);

  const canWriteCurrentCategory = category !== 'notice' || isAdmin;

  const resetForm = () => {
    setEditingPostId(null);
    setTitle('');
    setContent('');
    setTopic('');
    setLinkUrl('');
    setIsPinned(true);
    setFormError(null);
    setShowWriteForm(false);
  };

  const openEditForm = (post: BoardPost) => {
    setEditingPostId(post.id);
    setTitle(post.title);
    setContent(post.content);
    setTopic(post.topic);
    setLinkUrl(post.linkUrl);
    setIsPinned(post.isPinned);
    setFormError(null);
    setShowWriteForm(true);
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2 || content.trim().length < 2) {
      setFormError('제목과 내용을 2자 이상 입력해 주세요.');
      return;
    }
    if (!isSafeHttpUrl(linkUrl)) {
      setFormError('링크 주소는 http:// 또는 https:// 로 시작해야 해요.');
      return;
    }
    if (category === 'resource' && !linkUrl.trim()) {
      setFormError('자료 링크함에는 공유할 웹 링크 주소를 꼭 입력해 주세요.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      if (editingPostId) {
        await onUpdatePost(editingPostId, {
          title: title.trim(),
          content: content.trim(),
          topic: topic.trim(),
          linkUrl: linkUrl.trim(),
        });
        setToast('글을 수정했어요.');
      } else {
        await onCreatePost({
          category,
          title: title.trim(),
          content: content.trim(),
          topic: topic.trim() || (category === 'notice' ? '공지' : '일반'),
          linkUrl: linkUrl.trim(),
          isPinned: category === 'notice' ? isPinned : false,
        });
        setToast('새 글을 올렸어요!');
      }
      resetForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '글 저장 중 문제가 생겼어요.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitComment = async (post: BoardPost) => {
    if (!commentText.trim()) return;
    setCommenting(true);
    try {
      await onCreateComment(post, commentText.trim());
      setCommentText('');
      setToast(post.category === 'question' ? '따뜻한 답변을 남겼어요!' : '댓글을 등록했어요.');
    } catch (err) {
      setToast(err instanceof Error ? err.message : '댓글 등록에 실패했어요.');
    } finally {
      setCommenting(false);
    }
  };

  const handleAccept = async (post: BoardPost, comment: BoardComment) => {
    try {
      await onAcceptAnswer(post, comment);
      setToast(`${comment.authorNickname}님의 답변을 채택했어요! (+${POINT_RULES.ANSWER_ACCEPTED}pt 지급)`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : '답변 채택 중 문제가 생겼어요.');
    }
  };

  const handleReportSubmit = async (post: BoardPost) => {
    try {
      await onReportPost(post, reportReason);
      setReportingPostId(null);
      setToast('신고가 접수되었어요. 신고가 3회 모이면 글이 자동으로 접힙니다.');
    } catch (err) {
      setToast(err instanceof Error ? err.message : '신고 처리 중 문제가 생겼어요.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Category Tabs */}
      <section className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#1D4ED8] mb-1">편집국 소통 게시판</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1C1917]">
              공지 · 질문 · 자료 링크함
            </h2>
            <p className="text-sm text-[#57534E] mt-1">
              {CATEGORY_TABS.find((t) => t.key === category)?.desc}
            </p>
          </div>

          {canWriteCurrentCategory && (
            <button
              type="button"
              onClick={() => {
                if (showWriteForm) {
                  resetForm();
                } else {
                  setEditingPostId(null);
                  setShowWriteForm(true);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>
                {showWriteForm
                  ? '작성 닫기'
                  : category === 'notice'
                  ? '새 공지 쓰기'
                  : category === 'question'
                  ? '질문 올리기'
                  : '자료 링크 공유하기'}
              </span>
            </button>
          )}
        </div>

        {/* Category Switcher */}
        <div className="mt-5 pt-4 border-t border-[#F0ECE2] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#FAF8F3] border border-[#E5E0D5] rounded-lg">
            {CATEGORY_TABS.map((tab) => {
              const count = posts.filter((p) => p.category === tab.key).length;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setCategory(tab.key);
                    setPage(1);
                    setTopicFilter('전체');
                    resetForm();
                  }}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    category === tab.key
                      ? 'bg-white text-[#1C1917] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>

          {category === 'resource' && resourceTopics.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {resourceTopics.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTopicFilter(t);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    topicFilter === t
                      ? 'bg-[#1C1917] text-white'
                      : 'bg-[#FAF8F3] text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>

        {toast && (
          <div className="mt-4 p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-medium text-[#1E3A8A]">
            {toast}
          </div>
        )}

        {/* Write / Edit Post Form */}
        {showWriteForm && (
          <form onSubmit={handleSavePost} className="mt-5 pt-5 border-t border-[#E5E0D5] space-y-3.5">
            <h3 className="text-sm font-bold text-[#1C1917]">
              {editingPostId
                ? '게시글 수정하기'
                : category === 'notice'
                ? '새 공지 작성 (관리자 전용)'
                : category === 'question'
                ? '새 질문 작성하기'
                : '유용한 자료 링크 공유하기'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                required
                placeholder="제목을 입력하세요"
                className="sm:col-span-3 px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                maxLength={40}
                placeholder="주제 태그 (예: pandas)"
                className="px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>

            {category === 'resource' && (
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                maxLength={500}
                required
                placeholder="공유할 링크 주소 (https://...)"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            )}

            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={4}
              maxLength={3000}
              required
              placeholder={
                category === 'question'
                  ? '어떤 부분이 궁금한가요? 코드나 상황을 자세히 적어 주면 친구들이 더 잘 도와줄 수 있어요!'
                  : category === 'resource'
                  ? '이 자료가 어떤 점에서 도움이 되었는지 한두 줄로 소개해 주세요.'
                  : '학생들에게 전할 공지 내용을 입력해 주세요.'
              }
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
            />

            {category === 'notice' && isAdmin && !editingPostId && (
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#44403C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                />
                <span>공지사항 상단에 고정하기</span>
              </label>
            )}

            {formError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {formError}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 text-xs font-medium text-[#57534E] cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg cursor-pointer"
              >
                {submitting ? '저장 중...' : editingPostId ? '수정 완료' : '게시하기'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Posts List (20 per page) */}
      {pagedPosts.length === 0 ? (
        <div className="bg-white border border-[#E5E0D5] rounded-xl p-10 text-center text-sm text-[#57534E]">
          아직 등록된 글이 없어요. 첫 번째 글을 남겨 보세요!
        </div>
      ) : (
        <div className="space-y-3">
          {pagedPosts.map((post) => {
            const isExpanded = expandedPostId === post.id;
            const postComments = commentsByPost.get(post.id) || [];
            const isMine = post.authorUid === profile.uid;

            if (post.isFolded && !isAdmin) {
              return (
                <article
                  key={post.id}
                  className="bg-[#F5F2EB] border border-[#E5E0D5] rounded-xl px-5 py-4 text-xs text-[#78716C] flex items-center justify-between"
                >
                  <span>신고가 3회 누적되어 잠시 접어 둔 글이에요. (선생님 확인 대기 중)</span>
                  <span className="font-mono-num">{formatKoreanDate(post.createdAt)}</span>
                </article>
              );
            }

            return (
              <article
                key={post.id}
                className="bg-white border border-[#E5E0D5] rounded-xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedPostId(isExpanded ? null : post.id)}
                  className="w-full text-left p-5 hover:bg-[#FAF8F3]/60 transition-colors cursor-pointer"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C] mb-1.5">
                    {post.isPinned && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#DC2626]">
                        <Pin className="w-3 h-3" />
                        상단 고정
                      </span>
                    )}
                    {post.topic && (
                      <>
                        {post.isPinned && <span aria-hidden="true">·</span>}
                        <span className="font-medium text-[#1D4ED8]">{post.topic}</span>
                      </>
                    )}
                    {post.category === 'question' && post.acceptedCommentId && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-emerald-700">답변 채택 완료</span>
                      </>
                    )}
                    {post.isFolded && isAdmin && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-red-700">
                          신고 {post.reportCount}회 자동 접힘 (관리자 열람)
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-start justify-between gap-4">
                    <h3 className="text-base font-semibold text-[#1C1917] leading-snug">
                      {post.title}
                    </h3>
                    <span className="inline-flex items-center gap-1 text-xs font-mono-num text-[#78716C] shrink-0">
                      <MessageSquare className="w-3.5 h-3.5" />
                      {postComments.length}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#78716C]">
                    <span>
                      {post.category === 'notice'
                        ? post.authorNickname
                        : `${post.authorTeam}조 ${post.authorNickname}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatKoreanDate(post.createdAt)}</span>
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-5 pb-5 pt-2 border-t border-[#F0ECE2] space-y-4">
                    <p className="text-sm text-[#292524] whitespace-pre-wrap leading-relaxed">
                      {post.content}
                    </p>

                    {post.linkUrl && isSafeHttpUrl(post.linkUrl) && (
                      <a
                        href={post.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline break-all"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span>{post.linkUrl}</span>
                      </a>
                    )}

                    {/* Post Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#F5F2EB]">
                      <div className="flex items-center gap-3">
                        {(isMine || isAdmin) && (
                          <>
                            {isMine && (
                              <button
                                type="button"
                                onClick={() => openEditForm(post)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#57534E] hover:text-[#1D4ED8] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>수정</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeletePost(post.id)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#57534E] hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>삭제</span>
                            </button>
                          </>
                        )}
                      </div>

                      {!isMine && post.category !== 'notice' && (
                        <button
                          type="button"
                          onClick={() =>
                            setReportingPostId(reportingPostId === post.id ? null : post.id)
                          }
                          className="inline-flex items-center gap-1 text-xs text-[#78716C] hover:text-red-600 cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          <span>신고하기 ({post.reportCount}/3)</span>
                        </button>
                      )}
                    </div>

                    {/* Inline Report Form */}
                    {reportingPostId === post.id && (
                      <div className="p-3.5 rounded-lg bg-red-50/60 border border-red-200 flex flex-wrap items-center gap-2">
                        <select
                          value={reportReason}
                          onChange={(e) => setReportReason(e.target.value)}
                          className="px-2.5 py-1.5 text-xs bg-white border border-red-200 rounded-md"
                        >
                          <option value="주제와 무관한 내용">주제와 무관한 내용</option>
                          <option value="부적절하거나 공격적인 표현">부적절하거나 공격적인 표현</option>
                          <option value="스팸 또는 중복 도배">스팸 또는 중복 도배</option>
                          <option value="기타 신고 사유">기타 신고 사유</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleReportSubmit(post)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                        >
                          신고 접수
                        </button>
                        <button
                          type="button"
                          onClick={() => setReportingPostId(null)}
                          className="px-2 py-1.5 text-xs text-[#57534E] cursor-pointer"
                        >
                          취소
                        </button>
                      </div>
                    )}

                    {/* Comments / Q&A Answers */}
                    <div className="pt-3 border-t border-[#F0ECE2] space-y-3">
                      <p className="text-xs font-semibold text-[#57534E]">
                        {post.category === 'question' ? '답변 목록' : '댓글'} ({postComments.length})
                      </p>

                      {postComments.map((cmt) => {
                        const canAccept =
                          post.category === 'question' &&
                          !post.acceptedCommentId &&
                          (isMine || isAdmin) &&
                          cmt.authorUid !== post.authorUid;

                        return (
                          <div
                            key={cmt.id}
                            className={`p-3.5 rounded-lg border text-sm ${
                              cmt.isAccepted
                                ? 'bg-emerald-50/70 border-emerald-300'
                                : 'bg-[#FAF8F3] border-[#ECE7DC]'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#78716C] mb-1.5">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-[#1C1917]">
                                  {cmt.authorTeam}조 {cmt.authorNickname}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{formatKoreanDate(cmt.createdAt)}</span>
                                {cmt.isAccepted && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      채택된 답변 (+{POINT_RULES.ANSWER_ACCEPTED}pt)
                                    </span>
                                  </>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                {canAccept && (
                                  <button
                                    type="button"
                                    onClick={() => handleAccept(post, cmt)}
                                    className="px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-white border border-emerald-400 hover:bg-emerald-600 hover:text-white rounded-md transition-colors cursor-pointer whitespace-nowrap"
                                  >
                                    답변 채택 (+{POINT_RULES.ANSWER_ACCEPTED}pt)
                                  </button>
                                )}
                                {(cmt.authorUid === profile.uid || isAdmin) && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteComment(post, cmt.id)}
                                    className="text-[#78716C] hover:text-red-600 cursor-pointer"
                                    title="댓글 삭제"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="text-sm text-[#1C1917] whitespace-pre-wrap leading-relaxed">
                              {cmt.content}
                            </p>
                          </div>
                        );
                      })}

                      {/* New Comment Input */}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value)}
                          maxLength={1500}
                          placeholder={
                            post.category === 'question'
                              ? '도움이 되는 답변을 남겨 보세요 (채택 시 +5pt!)'
                              : '따뜻한 댓글을 남겨 보세요'
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              handleSubmitComment(post);
                            }
                          }}
                          className="flex-1 px-3.5 py-2 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
                        />
                        <button
                          type="button"
                          disabled={commenting || !commentText.trim()}
                          onClick={() => handleSubmitComment(post)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1C1917] hover:bg-[#292524] disabled:opacity-40 rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>등록</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination (20 per page) */}
      {totalPages > 1 && (
        <nav
          aria-label="게시판 페이지 이동"
          className="flex items-center justify-center gap-2 pt-2"
        >
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="p-2 rounded-lg border border-[#E5E0D5] bg-white disabled:opacity-40 hover:border-[#1C1917] cursor-pointer"
            aria-label="이전 페이지"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
            <button
              key={pNum}
              type="button"
              onClick={() => setPage(pNum)}
              className={`w-9 h-9 text-xs font-mono-num font-semibold rounded-lg border transition-colors cursor-pointer ${
                safePage === pNum
                  ? 'bg-[#1C1917] text-white border-[#1C1917]'
                  : 'bg-white text-[#44403C] border-[#E5E0D5] hover:border-[#1C1917]'
              }`}
            >
              {pNum}
            </button>
          ))}

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="p-2 rounded-lg border border-[#E5E0D5] bg-white disabled:opacity-40 hover:border-[#1C1917] cursor-pointer"
            aria-label="다음 페이지"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </nav>
      )}
    </div>
  );
};
