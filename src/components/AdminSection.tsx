import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  DatabaseBackup,
  Download,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  BoardPost,
  ParsedBulkQuizRow,
  PostReport,
  PracticeSubmission,
  Profile,
  Quiz,
  QuizAttempt,
  UserPrivate,
} from '../types';
import {
  adminRestoreReportedPost,
  adminSyncAllAnswersToServer,
  fetchAdminAnalyticsData,
  fetchAdminFullBackup,
} from '../services/firestoreService';
import { downloadCsv, downloadJson, formatKoreanDate, getKstDateParts } from '../utils/helpers';
import { BulkQuizImporter } from './BulkQuizImporter';

interface AdminSectionProps {
  quizzes: Quiz[];
  submissions: PracticeSubmission[];
  posts: BoardPost[];
  onBulkCreateQuizzes: (rows: ParsedBulkQuizRow[]) => Promise<number>;
  onDeleteQuiz: (quizId: string) => Promise<void>;
  onToggleTeacherPick: (submission: PracticeSubmission) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onRefreshAll: () => Promise<void>;
  onSeedExampleData: () => Promise<void>;
}

type AdminTab = 'stats' | 'quizzes' | 'picks' | 'reports' | 'backup';

export const AdminSection: React.FC<AdminSectionProps> = ({
  quizzes,
  submissions,
  posts,
  onBulkCreateQuizzes,
  onDeleteQuiz,
  onToggleTeacherPick,
  onDeletePost,
  onRefreshAll,
  onSeedExampleData,
}) => {
  const [subTab, setSubTab] = useState<AdminTab>('stats');
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [privates, setPrivates] = useState<UserPrivate[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [reports, setReports] = useState<PostReport[]>([]);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const data = await fetchAdminAnalyticsData();
      setProfiles(data.profiles);
      setPrivates(data.privates);
      setAttempts(data.attempts);
      setReports(data.reports);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const emailByUid = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of privates) {
      map.set(p.uid, p.email);
    }
    return map;
  }, [privates]);

  const studentRows = useMemo(() => {
    return [...profiles]
      .sort((a, b) => b.points - a.points)
      .map((p) => {
        const accuracy =
          p.solvedCount > 0 ? Math.round((p.correctCount / p.solvedCount) * 100) : 0;
        return {
          ...p,
          email: emailByUid.get(p.uid) || '-',
          accuracy,
        };
      });
  }, [profiles, emailByUid]);

  const missedQuizStats = useMemo(() => {
    const map = new Map<
      string,
      { quizId: string; number: number; topic: string; question: string; total: number; wrong: number }
    >();
    for (const q of quizzes) {
      map.set(q.id, {
        quizId: q.id,
        number: q.number,
        topic: q.topic,
        question: q.question,
        total: 0,
        wrong: 0,
      });
    }
    for (const a of attempts) {
      const entry = map.get(a.quizId);
      if (entry) {
        entry.total += 1;
        if (!a.firstTryCorrect || a.wrongCount > 0) {
          entry.wrong += 1;
        }
      }
    }
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        wrongRate: item.total > 0 ? Math.round((item.wrong / item.total) * 100) : 0,
      }))
      .sort((a, b) => b.wrong - a.wrong || b.wrongRate - a.wrongRate);
  }, [quizzes, attempts]);

  const reportedPosts = useMemo(() => {
    return posts
      .filter((p) => p.reportCount > 0 || p.isFolded)
      .sort((a, b) => b.reportCount - a.reportCount);
  }, [posts]);

  const reportsByPost = useMemo(() => {
    const map = new Map<string, PostReport[]>();
    for (const r of reports) {
      const list = map.get(r.postId) || [];
      list.push(r);
      map.set(r.postId, list);
    }
    return map;
  }, [reports]);

  const overallAccuracy = useMemo(() => {
    const totalSolved = profiles.reduce((acc, p) => acc + p.solvedCount, 0);
    const totalCorrect = profiles.reduce((acc, p) => acc + p.correctCount, 0);
    return totalSolved > 0 ? Math.round((totalCorrect / totalSolved) * 100) : 0;
  }, [profiles]);

  const handleDownloadStudentCsv = () => {
    const { compactKey } = getKstDateParts();
    downloadCsv(
      `편집국_학생학습통계_${compactKey}.csv`,
      ['닉네임', '이메일', '팀', '포인트', '푼 문제 수', '첫 정답 수', '정답률(%)', '실습 수', '질문 수', '답변 수'],
      studentRows.map((s) => [
        s.nickname,
        s.email,
        `${s.team}조`,
        s.points,
        s.solvedCount,
        s.correctCount,
        s.accuracy,
        s.practiceCount,
        s.questionCount,
        s.answerCount,
      ])
    );
    setToast('학생별 학습 통계 CSV를 내려받았어요!');
  };

  const handleDownloadMissedCsv = () => {
    const { compactKey } = getKstDateParts();
    downloadCsv(
      `편집국_자주틀린문제_${compactKey}.csv`,
      ['문제번호', '주제', '문제내용', '응시학생수', '오답학생수', '오답률(%)'],
      missedQuizStats.map((m) => [`Q${m.number}`, m.topic, m.question, m.total, m.wrong, m.wrongRate])
    );
    setToast('자주 틀린 문제 통계 CSV를 내려받았어요!');
  };

  const handleFullBackup = async () => {
    setBusyMessage('전체 Firestore 데이터를 백업 파일로 묶는 중...');
    try {
      const backup = await fetchAdminFullBackup();
      const { compactKey } = getKstDateParts();
      downloadJson(`편집국_퀴즈배틀_전체백업_${compactKey}.json`, backup);
      setToast('전체 데이터 JSON 백업을 안전하게 내려받았어요!');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleResyncServer = async () => {
    setBusyMessage('정답 데이터를 채점 서버에 동기화하는 중...');
    try {
      const count = await adminSyncAllAnswersToServer();
      setToast(`총 ${count}개 문제의 정답이 채점 서버에 동기화되었어요!`);
    } finally {
      setBusyMessage(null);
    }
  };

  const handleSeedClick = async () => {
    setBusyMessage('예시 데이터(퀴즈 10개, 공지 1개, 질문 2개, 실습 1개·결과물 2개)를 저장하는 중...');
    try {
      await onSeedExampleData();
      await loadAdminData();
      setToast('예시 데이터가 깔끔하게 등록되었어요!');
    } finally {
      setBusyMessage(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Sub-Tabs */}
      <section className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#DC2626] mb-1">
              편집장 데스크 · 관리자 전용 (ej.kh.kim@gmail.com)
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1C1917]">관리자 화면</h2>
            <p className="text-sm text-[#57534E] mt-1">
              학생별 학습 현황, 오답 분석, 문제 일괄 등록, 선생님 픽 지정, 신고 글 처리, 전체 백업을 한곳에서 관리해요.
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await Promise.all([loadAdminData(), onRefreshAll()]);
              setToast('최신 데이터로 새로고침했어요.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-[#FAF8F3] border border-[#D6D0C4] hover:border-[#1C1917] rounded-lg cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>전체 새로고침</span>
          </button>
        </div>

        <div className="mt-5 pt-4 border-t border-[#F0ECE2] flex items-center gap-1.5 overflow-x-auto">
          {[
            { key: 'stats' as const, label: '학생·오답 통계' },
            { key: 'quizzes' as const, label: '문제 일괄 등록' },
            { key: 'picks' as const, label: `선생님 픽 (${submissions.length})` },
            { key: 'reports' as const, label: `신고 글 처리 (${reportedPosts.length})` },
            { key: 'backup' as const, label: '전체 백업 · 예시 데이터' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSubTab(tab.key)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === tab.key
                  ? 'bg-[#1C1917] text-white'
                  : 'bg-[#FAF8F3] text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {busyMessage && (
          <div className="mt-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900">
            {busyMessage}
          </div>
        )}
        {toast && (
          <div className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
            {toast}
          </div>
        )}
      </section>

      {/* Sub-Tab 1: Student Stats & Frequently Missed Quizzes */}
      {subTab === 'stats' && (
        <div className="space-y-6">
          {/* 4-column KPI strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5E0D5] rounded-xl p-4">
              <p className="text-xs text-[#78716C]">참여 학생 수</p>
              <p className="font-mono-num text-2xl font-bold text-[#1C1917] mt-1">
                {profiles.length}명
              </p>
            </div>
            <div className="bg-white border border-[#E5E0D5] rounded-xl p-4">
              <p className="text-xs text-[#78716C]">등록된 퀴즈</p>
              <p className="font-mono-num text-2xl font-bold text-[#1C1917] mt-1">
                {quizzes.length}문제
              </p>
            </div>
            <div className="bg-white border border-[#E5E0D5] rounded-xl p-4">
              <p className="text-xs text-[#78716C]">누적 풀이 기록</p>
              <p className="font-mono-num text-2xl font-bold text-[#1C1917] mt-1">
                {attempts.length}건
              </p>
            </div>
            <div className="bg-white border border-[#E5E0D5] rounded-xl p-4">
              <p className="text-xs text-[#78716C]">전체 평균 정답률</p>
              <p className="font-mono-num text-2xl font-bold text-[#1D4ED8] mt-1">
                {overallAccuracy}%
              </p>
            </div>
          </div>

          {/* Student Table */}
          <section className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-editorial text-xl font-bold text-[#1C1917]">
                  학생별 학습 현황
                </h3>
                <p className="text-xs text-[#78716C] mt-0.5">
                  이메일 주소는 관리자 화면에서만 안전하게 확인됩니다.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadStudentCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>학생 통계 CSV 내려받기</span>
              </button>
            </div>

            {loading ? (
              <p className="py-8 text-center text-sm text-[#78716C]">통계를 불러오는 중...</p>
            ) : (
              <div className="overflow-x-auto border border-[#E5E0D5] rounded-lg">
                <table className="w-full text-xs sm:text-sm text-left">
                  <thead className="bg-[#FAF8F3] text-[#57534E] border-b border-[#E5E0D5]">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold whitespace-nowrap">닉네임</th>
                      <th className="py-2.5 px-3 font-semibold whitespace-nowrap">이메일</th>
                      <th className="py-2.5 px-3 font-semibold whitespace-nowrap">팀</th>
                      <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">푼 문제</th>
                      <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">정답률</th>
                      <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">실습</th>
                      <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">질문</th>
                      <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">답변</th>
                      <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">포인트</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0ECE2]">
                    {studentRows.map((s) => (
                      <tr key={s.uid} className="hover:bg-[#FAF8F3]/60">
                        <td className="py-2.5 px-3 font-semibold text-[#1C1917] whitespace-nowrap">
                          {s.nickname}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-[#78716C] whitespace-nowrap">
                          {s.email}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">{s.team}조</td>
                        <td className="py-2.5 px-3 font-mono-num text-right">{s.solvedCount}</td>
                        <td className="py-2.5 px-3 font-mono-num text-right">{s.accuracy}%</td>
                        <td className="py-2.5 px-3 font-mono-num text-right">{s.practiceCount}</td>
                        <td className="py-2.5 px-3 font-mono-num text-right">{s.questionCount}</td>
                        <td className="py-2.5 px-3 font-mono-num text-right">{s.answerCount}</td>
                        <td className="py-2.5 px-3 font-mono-num text-right font-bold text-[#1D4ED8]">
                          {s.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Frequently Missed Questions */}
          <section className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-editorial text-xl font-bold text-[#1C1917]">
                  자주 틀린 문제 분석
                </h3>
                <p className="text-xs text-[#78716C] mt-0.5">
                  오답이 많은 문제부터 정렬해 수업 복습 포인트를 바로 파악할 수 있어요.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadMissedCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-[#FAF8F3] border border-[#D6D0C4] hover:border-[#1C1917] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>오답 통계 CSV</span>
              </button>
            </div>

            <div className="overflow-x-auto border border-[#E5E0D5] rounded-lg">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-[#FAF8F3] text-[#57534E] border-b border-[#E5E0D5]">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">번호</th>
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">주제</th>
                    <th className="py-2.5 px-3 font-semibold">문제</th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">응시</th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">오답</th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">오답률</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE2]">
                  {missedQuizStats.map((m) => (
                    <tr key={m.quizId}>
                      <td className="py-2.5 px-3 font-mono-num font-semibold text-[#1D4ED8] whitespace-nowrap">
                        Q{m.number}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">{m.topic}</td>
                      <td className="py-2.5 px-3 max-w-md truncate">{m.question}</td>
                      <td className="py-2.5 px-3 font-mono-num text-right">{m.total}</td>
                      <td className="py-2.5 px-3 font-mono-num text-right text-red-700 font-semibold">
                        {m.wrong}
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-right">{m.wrongRate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Sub-Tab 2: Bulk Quiz Import */}
      {subTab === 'quizzes' && (
        <BulkQuizImporter
          existingQuizzes={quizzes}
          onBulkCreate={onBulkCreateQuizzes}
          onDeleteQuiz={onDeleteQuiz}
        />
      )}

      {/* Sub-Tab 3: Teacher's Pick Management */}
      {subTab === 'picks' && (
        <section className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="font-editorial text-xl font-bold text-[#1C1917]">
              실습 결과물 선생님 픽 지정 (+10pt)
            </h3>
            <p className="text-xs text-[#78716C] mt-0.5">
              우수한 실습 결과물에 선생님 픽을 지정하면 작성 학생에게 즉시 +10pt가 지급됩니다.
            </p>
          </div>

          {submissions.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#78716C]">등록된 실습 결과물이 없어요.</p>
          ) : (
            <div className="divide-y divide-[#F0ECE2]">
              {submissions.map((sub) => (
                <div
                  key={sub.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={sub.imageDataUrl}
                      alt={sub.caption}
                      referrerPolicy="no-referrer"
                      className="w-16 h-12 object-cover rounded-md border border-[#E5E0D5] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1C1917] truncate">{sub.caption}</p>
                      <p className="text-xs text-[#78716C]">
                        {sub.authorTeam}조 {sub.authorNickname} · 반응 {sub.totalReactions} ·{' '}
                        {formatKoreanDate(sub.createdAt)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await onToggleTeacherPick(sub);
                      setToast(
                        sub.teacherPick
                          ? '선생님 픽을 해제했어요.'
                          : `${sub.authorNickname}님의 결과물을 선생님 픽(+10pt)으로 선정했어요!`
                      );
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                      sub.teacherPick
                        ? 'bg-[#DC2626] text-white border-[#DC2626]'
                        : 'bg-[#FAF8F3] text-[#1C1917] border-[#D6D0C4] hover:border-[#DC2626]'
                    }`}
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>{sub.teacherPick ? '선생님 픽 선정됨' : '선생님 픽 지정 (+10pt)'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Sub-Tab 4: Reported Posts Moderation */}
      {subTab === 'reports' && (
        <section className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#DC2626]" />
            <div>
              <h3 className="font-editorial text-xl font-bold text-[#1C1917]">신고된 글 처리</h3>
              <p className="text-xs text-[#78716C]">
                신고가 3회 누적된 글은 학생 화면에서 자동으로 접히며, 여기서 복구하거나 삭제할 수 있어요.
              </p>
            </div>
          </div>

          {reportedPosts.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#78716C]">
              현재 접수된 신고 글이 없어요. 평화로운 편집국이에요!
            </p>
          ) : (
            <div className="space-y-3">
              {reportedPosts.map((post) => {
                const postReportList = reportsByPost.get(post.id) || [];
                return (
                  <div
                    key={post.id}
                    className="p-4 rounded-xl border border-[#E5E0D5] bg-[#FAF8F3] space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-red-700">
                        신고 {post.reportCount}회 {post.isFolded ? '· 자동 접힘 상태' : ''}
                      </span>
                      <span className="text-[#78716C]">
                        작성자: {post.authorTeam}조 {post.authorNickname}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-[#1C1917]">{post.title}</h4>
                    <p className="text-xs text-[#44403C] whitespace-pre-wrap">{post.content}</p>
                    {postReportList.length > 0 && (
                      <p className="text-xs text-[#78716C]">
                        신고 사유: {postReportList.map((r) => r.reason).join(' / ')}
                      </p>
                    )}
                    <div className="flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await adminRestoreReportedPost(post.id);
                          await Promise.all([loadAdminData(), onRefreshAll()]);
                          setToast('신고를 초기화하고 글을 정상 복구했어요.');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#1C1917] bg-white border border-[#D6D0C4] hover:border-[#1C1917] rounded-md cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>접기 해제 · 복구</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeletePost(post.id);
                          await loadAdminData();
                          setToast('신고된 글을 삭제했어요.');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>글 삭제</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Sub-Tab 5: Full Backup & Seed Data */}
      {subTab === 'backup' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <section className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <DatabaseBackup className="w-6 h-6 text-[#1D4ED8] mb-3" />
              <h3 className="font-editorial text-xl font-bold text-[#1C1917] mb-2">
                전체 데이터 JSON 백업
              </h3>
              <p className="text-sm text-[#57534E] leading-relaxed">
                학생 프로필, 퀴즈 문제와 정답·해설, 풀이 기록, 실습 결과물, 게시판 글과 댓글까지 Firestore의 모든 데이터를 한 번에 JSON 파일로 내려받습니다.
              </p>
            </div>
            <button
              type="button"
              onClick={handleFullBackup}
              className="mt-5 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>전체 데이터 백업 내려받기</span>
            </button>
          </section>

          <section className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6 flex flex-col justify-between space-y-4">
            <div>
              <Sparkles className="w-6 h-6 text-[#D97706] mb-3" />
              <h3 className="font-editorial text-xl font-bold text-[#1C1917] mb-2">
                예시 데이터 불러오기 · 채점 서버 동기화
              </h3>
              <p className="text-sm text-[#57534E] leading-relaxed">
                수업 시연용 예시 퀴즈 10개(pandas, 결측치, 표본추출 등), 공지 1개, 질문 2개, 오늘의 실습 1개와 예시 결과물 2개를 Firestore에 등록하거나 채점 서버 캐시를 다시 동기화할 수 있어요.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={handleSeedClick}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#1C1917] hover:bg-[#292524] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                <span>예시 데이터 불러오기</span>
              </button>
              <button
                type="button"
                onClick={handleResyncServer}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#1C1917] bg-[#FAF8F3] border border-[#D6D0C4] hover:border-[#1C1917] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-4 h-4" />
                <span>채점 서버 동기화</span>
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
