import React, { useState } from 'react';
import { BookOpenCheck, Image as ImageIcon, LogIn, Trophy } from 'lucide-react';
import { ASSETS } from '../types';
import { getKstDateParts } from '../utils/helpers';

interface LoginScreenProps {
  onLogin: () => Promise<void>;
  error: string | null;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin, error }) => {
  const [loading, setLoading] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const { koreanLabel } = getKstDateParts();

  const handleClick = async () => {
    setLoading(true);
    try {
      await onLogin();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1C1917] flex flex-col">
      {/* Masthead */}
      <header className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-8 pb-4">
        <div className="flex items-center justify-between text-xs text-[#57534E] pb-3 border-b border-[#E5E0D5]">
          <span>데이터 저널리즘 수업 일간지</span>
          <span className="tabular-nums">{koreanLabel}</span>
        </div>
        <div className="py-5 text-center border-b-2 border-[#1C1917]">
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#1C1917]">
            편집국 퀴즈 배틀
          </h1>
          <p className="mt-2 text-sm text-[#57534E]">
            매일 한 문제씩 쌓아 가는 우리 반 데이터 분석 복습 · 실습 · 소통 공간
          </p>
        </div>
      </header>

      {/* Editorial Hero Split */}
      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 flex-1 flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch w-full">
          <div className="lg:col-span-7 bg-white border border-[#E5E0D5] rounded-xl overflow-hidden flex flex-col">
            <div className="relative w-full aspect-[16/9] bg-[#F2EFE9] overflow-hidden">
              {!imgFailed ? (
                <img
                  src={ASSETS.newsroomHero}
                  alt="햇살 가득한 편집국 책상 위 데이터 분석 차트와 기사 원고 일러스트"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F4EFE6] to-[#E8E2D5]">
                  <BookOpenCheck className="w-10 h-10 text-[#1D4ED8] mb-3" />
                  <p className="font-editorial text-xl font-bold text-[#1C1917]">편집국 퀴즈 배틀</p>
                </div>
              )}
            </div>
            <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold text-[#1D4ED8] tracking-wide mb-2">
                  오늘의 1면 특집 · 매일 자라는 데이터 문해력
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#1C1917] leading-snug mb-3">
                  수습기자 여러분, 오늘의 데이터 복습을 시작해 볼까요?
                </h2>
                <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
                  어렵게만 느껴졌던 데이터 분석 용어도 매일 조금씩 풀어 보면 금세 내 것이 됩니다.
                  틀려도 괜찮아요! 오답 노트가 차근차근 다시 연습할 수 있게 챙겨 드릴게요.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-4 pt-6 mt-6 border-t border-[#E5E0D5] text-sm">
                <div>
                  <BookOpenCheck className="w-4 h-4 text-[#1D4ED8] mb-1.5" />
                  <p className="font-semibold text-[#1C1917]">누적 복습 퀴즈</p>
                  <p className="text-xs text-[#78716C] mt-0.5">힌트·오답노트 지원</p>
                </div>
                <div>
                  <ImageIcon className="w-4 h-4 text-[#DC2626] mb-1.5" />
                  <p className="font-semibold text-[#1C1917]">실습 갤러리</p>
                  <p className="text-xs text-[#78716C] mt-0.5">캡처 공유 & 이모지 응원</p>
                </div>
                <div>
                  <Trophy className="w-4 h-4 text-[#D97706] mb-1.5" />
                  <p className="font-semibold text-[#1C1917]">팀별 퀴즈 배틀</p>
                  <p className="text-xs text-[#78716C] mt-0.5">1~5조 합계 순위</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E5E0D5] rounded-xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs text-[#78716C] mb-2">편집국 출입증 발급</p>
              <h2 className="text-2xl font-bold text-[#1C1917] mb-3">
                Google 계정으로 가볍게 출근해요
              </h2>
              <p className="text-sm text-[#57534E] leading-relaxed mb-6">
                처음 로그인하면 사용할 <strong>닉네임</strong>과 <strong>팀(1~5조)</strong>을 고르게 됩니다.
                친구들에게는 닉네임과 소속 팀만 공개되니 안심하고 참여하세요!
              </p>

              <div className="space-y-3 py-5 border-y border-[#E5E0D5] text-sm text-[#44403C]">
                <div className="flex items-start justify-between gap-4">
                  <span>매일 출석 도장</span>
                  <span className="font-mono-num font-semibold text-[#1D4ED8]">+3 pt</span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span>퀴즈 첫 정답 / 오답 재도전</span>
                  <span className="font-mono-num font-semibold text-[#1D4ED8]">+5 / +2 pt</span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span>오늘의 실습 결과물 올리기</span>
                  <span className="font-mono-num font-semibold text-[#1D4ED8]">+5 pt</span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span>선생님 픽 선정 · 질문 답변 채택</span>
                  <span className="font-mono-num font-semibold text-[#DC2626]">+10 / +5 pt</span>
                </div>
              </div>
            </div>

            <div className="mt-8">
              {error && (
                <div className="mb-4 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed">
                  {error}
                </div>
              )}
              <button
                type="button"
                onClick={handleClick}
                disabled={loading}
                className="w-full flex items-center justify-center gap-2.5 px-5 py-3.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">
                  {loading ? 'Google 로그인 창을 여는 중...' : 'Google 계정으로 편집국 입장하기'}
                </span>
              </button>
              <p className="mt-3 text-xs text-center text-[#78716C]">
                팝업이 차단되어 있다면 브라우저 상단에서 팝업 허용을 눌러 주세요.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 border-t border-[#E5E0D5] text-xs text-[#78716C] flex flex-wrap items-center justify-between gap-2">
        <span>편집국 퀴즈 배틀 · 매일 성장하는 데이터 분석 교실</span>
        <span>모든 학습 기록은 안전하게 저장됩니다</span>
      </footer>
    </div>
  );
};
