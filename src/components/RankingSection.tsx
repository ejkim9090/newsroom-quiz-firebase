import React, { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, RefreshCw, Trophy, Users } from 'lucide-react';
import { POINT_RULES, TEAMS, type Profile } from '../types';

interface RankingSectionProps {
  myProfile: Profile;
  profiles: Profile[];
  lastRefreshedAt: Date;
  onRefreshProfiles: () => Promise<void>;
  onToggleHideRank: (nextHide: boolean) => Promise<void>;
}

export const RankingSection: React.FC<RankingSectionProps> = ({
  myProfile,
  profiles,
  lastRefreshedAt,
  onRefreshProfiles,
  onToggleHideRank,
}) => {
  const [refreshing, setRefreshing] = useState(false);
  const [togglingHide, setTogglingHide] = useState(false);

  // Automatic 1-minute (60,000ms) ranking refresh
  useEffect(() => {
    const timer = window.setInterval(() => {
      onRefreshProfiles().catch(() => {});
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [onRefreshProfiles]);

  const sortedAll = useMemo(() => {
    return [...profiles].sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      return b.correctCount - a.correctCount;
    });
  }, [profiles]);

  const publicTopTen = useMemo(() => {
    return sortedAll.filter((p) => !p.hideRank).slice(0, 10);
  }, [sortedAll]);

  const myOverallRank = useMemo(() => {
    const idx = sortedAll.findIndex((p) => p.uid === myProfile.uid);
    return idx >= 0 ? idx + 1 : null;
  }, [sortedAll, myProfile.uid]);

  const teamRankings = useMemo(() => {
    const map = new Map<number, { team: number; totalPoints: number; memberCount: number }>();
    for (const t of TEAMS) {
      map.set(t, { team: t, totalPoints: 0, memberCount: 0 });
    }
    for (const p of profiles) {
      const entry = map.get(p.team);
      if (entry) {
        entry.totalPoints += p.points;
        entry.memberCount += 1;
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalPoints - a.totalPoints);
  }, [profiles]);

  const maxTeamPoints = Math.max(1, ...teamRankings.map((t) => t.totalPoints));

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshProfiles();
    } finally {
      setRefreshing(false);
    }
  };

  const handleHideToggle = async () => {
    setTogglingHide(true);
    try {
      await onToggleHideRank(!myProfile.hideRank);
    } finally {
      setTogglingHide(false);
    }
  };

  const refreshedTimeText = `${String(lastRefreshedAt.getHours()).padStart(2, '0')}:${String(
    lastRefreshedAt.getMinutes()
  ).padStart(2, '0')}:${String(lastRefreshedAt.getSeconds()).padStart(2, '0')}`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#D97706] mb-1">
              편집국 명예의 전당 · 1분마다 자동 새로고침
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1C1917]">포인트와 순위</h2>
            <p className="text-sm text-[#57534E] mt-1">
              서로 응원하며 함께 성장하는 편집국! 개인 순위는 상위 10명과 내 순위만 깔끔하게 보여 드려요.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-mono-num text-[#78716C]">
              갱신 {refreshedTimeText}
            </span>
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-[#FAF8F3] border border-[#D6D0C4] hover:border-[#1C1917] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>새로고침</span>
            </button>
          </div>
        </div>

        {/* My Rank Summary + Hide My Rank Toggle */}
        <div className="mt-5 pt-5 border-t border-[#E5E0D5] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <p className="text-xs text-[#78716C]">내 순위</p>
              <p className="font-mono-num text-2xl font-bold text-[#1D4ED8]">
                {myOverallRank ? `${myOverallRank}위` : '-'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#78716C]">내 누적 포인트</p>
              <p className="font-mono-num text-2xl font-bold text-[#1C1917]">
                {myProfile.points} pt
              </p>
            </div>
            <div>
              <p className="text-xs text-[#78716C]">소속</p>
              <p className="text-base font-semibold text-[#1C1917]">
                {myProfile.team}조 · {myProfile.nickname}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleHideToggle}
            disabled={togglingHide}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap self-start sm:self-center ${
              myProfile.hideRank
                ? 'bg-[#1C1917] text-white border-[#1C1917]'
                : 'bg-white text-[#44403C] border-[#D6D0C4] hover:border-[#1C1917]'
            }`}
          >
            {myProfile.hideRank ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span>내 순위 숨기는 중 (클릭해 공개)</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span>내 순위 숨기기</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Two-Column Editorial Split: Individual Top 10 & Team Battle */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Individual Top 10 */}
        <section className="lg:col-span-7 bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#F0ECE2]">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#D97706]" />
              <h3 className="font-editorial text-xl font-bold text-[#1C1917]">
                개인 포인트 TOP 10
              </h3>
            </div>
            <span className="text-xs text-[#78716C]">순위 숨김 학생 제외</span>
          </div>

          {publicTopTen.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#78716C]">
              아직 공개 순위에 등록된 기자가 없어요. 퀴즈를 풀어 첫 번째 주인공이 되어 보세요!
            </p>
          ) : (
            <div className="divide-y divide-[#F0ECE2]">
              {publicTopTen.map((p, idx) => {
                const isMe = p.uid === myProfile.uid;
                return (
                  <div
                    key={p.uid}
                    className={`py-3 px-2.5 flex items-center justify-between gap-3 rounded-lg ${
                      isMe ? 'bg-[#EFF6FF]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 text-center font-mono-num text-sm font-bold shrink-0 ${
                          idx === 0
                            ? 'text-[#D97706]'
                            : idx === 1
                            ? 'text-[#57534E]'
                            : idx === 2
                            ? 'text-[#B45309]'
                            : 'text-[#78716C]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#1C1917] truncate">
                          {p.nickname}
                          {isMe && (
                            <span className="ml-1.5 text-xs font-semibold text-[#1D4ED8]">
                              (나)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#78716C]">
                          {p.team}조 · 풀이 {p.solvedCount}문제 · 실습 {p.practiceCount}회
                        </p>
                      </div>
                    </div>
                    <span className="font-mono-num text-sm font-bold text-[#1C1917] shrink-0">
                      {p.points} pt
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Team Ranking (1~5조) + Point Guide */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#F0ECE2]">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#1D4ED8]" />
                <h3 className="font-editorial text-xl font-bold text-[#1C1917]">
                  팀별 합계 순위 (1~5조)
                </h3>
              </div>
              <span className="text-xs text-[#78716C]">팀원 포인트 합산</span>
            </div>

            <div className="space-y-4">
              {teamRankings.map((t, idx) => {
                const widthPct = Math.round((t.totalPoints / maxTeamPoints) * 100);
                const isMyTeam = t.team === myProfile.team;
                return (
                  <div key={t.team} className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-semibold text-[#1C1917]">
                        <span className="font-mono-num text-xs text-[#78716C] mr-2">
                          {idx + 1}위
                        </span>
                        {t.team}조{isMyTeam ? ' (우리 팀)' : ''}
                        <span className="ml-1.5 text-xs font-normal text-[#78716C]">
                          {t.memberCount}명
                        </span>
                      </span>
                      <span className="font-mono-num font-bold text-[#1C1917]">
                        {t.totalPoints} pt
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-[#F0ECE2] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isMyTeam ? 'bg-[#1D4ED8]' : 'bg-[#78716C]'
                        }`}
                        style={{ width: `${Math.max(t.totalPoints > 0 ? 6 : 0, widthPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="bg-white border border-[#E5E0D5] rounded-xl p-5 sm:p-6">
            <h3 className="font-editorial text-lg font-bold text-[#1C1917] mb-3">
              포인트 적립 안내
            </h3>
            <dl className="divide-y divide-[#F0ECE2] text-xs sm:text-sm">
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-[#57534E]">매일 출석 도장 (1일 1회)</dt>
                <dd className="font-mono-num font-semibold text-[#1D4ED8]">
                  +{POINT_RULES.ATTENDANCE} pt
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-[#57534E]">퀴즈 첫 정답 / 오답 재도전 정답</dt>
                <dd className="font-mono-num font-semibold text-[#1D4ED8]">
                  +{POINT_RULES.QUIZ_FIRST_CORRECT} / +{POINT_RULES.QUIZ_RETRY_CORRECT} pt
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-[#57534E]">실습 결과물 올리기</dt>
                <dd className="font-mono-num font-semibold text-[#1D4ED8]">
                  +{POINT_RULES.PRACTICE_SUBMIT} pt
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-[#57534E]">받은 이모지 1개당 (결과물당 최대 +20)</dt>
                <dd className="font-mono-num font-semibold text-[#1D4ED8]">
                  +{POINT_RULES.REACTION_RECEIVED} pt
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-[#57534E]">친구 실습에 이모지 남기기 (하루 10개까지)</dt>
                <dd className="font-mono-num font-semibold text-[#1D4ED8]">
                  +{POINT_RULES.REACTION_GIVEN} pt
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-[#57534E]">선생님 픽 선정</dt>
                <dd className="font-mono-num font-semibold text-[#DC2626]">
                  +{POINT_RULES.TEACHER_PICK} pt
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-[#57534E]">질문 게시판 답변 채택</dt>
                <dd className="font-mono-num font-semibold text-[#15803D]">
                  +{POINT_RULES.ANSWER_ACCEPTED} pt
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
};
