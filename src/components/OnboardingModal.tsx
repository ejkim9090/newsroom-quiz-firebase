import React, { useState } from 'react';
import { Check, UserCheck } from 'lucide-react';
import { TEAMS } from '../types';

interface OnboardingModalProps {
  defaultName: string;
  isAdmin: boolean;
  onSubmit: (nickname: string, team: number) => Promise<void>;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  defaultName,
  isAdmin,
  onSubmit,
}) => {
  const [nickname, setNickname] = useState(
    isAdmin ? '편집장 선생님' : (defaultName || '').slice(0, 12)
  );
  const [team, setTeam] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (trimmed.length < 1 || trimmed.length > 24) {
      setError('닉네임은 1자 이상 24자 이하로 입력해 주세요.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(trimmed, team);
    } catch (err) {
      setError(err instanceof Error ? err.message : '프로필 저장 중 문제가 생겼어요.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-lg w-full bg-white border border-[#E5E0D5] rounded-xl p-6 sm:p-8">
        <div className="pb-5 mb-6 border-b border-[#E5E0D5]">
          <p className="text-xs font-semibold text-[#1D4ED8] mb-1.5">
            {isAdmin ? '편집국 관리자 등록' : '신입 기자 첫 출근 등록'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1C1917]">
            편집국에서 부를 이름을 정해 주세요!
          </h1>
          <p className="text-sm text-[#57534E] mt-2 leading-relaxed">
            다른 학생들에게는 이메일이나 실명 대신 아래에 적은 <strong>닉네임과 소속 팀</strong>만 보여집니다.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="onboard-nick" className="block text-sm font-semibold text-[#1C1917] mb-2">
              편집국 닉네임
            </label>
            <input
              id="onboard-nick"
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={24}
              placeholder="예: 데이터탐험가, 차트요정"
              required
              className="w-full px-4 py-3 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:bg-white transition-colors"
            />
            <p className="mt-1.5 text-xs text-[#78716C]">
              언제든지 오른쪽 위 내 프로필에서 바꿀 수 있어요. ({nickname.trim().length}/24자)
            </p>
          </div>

          <div>
            <span className="block text-sm font-semibold text-[#1C1917] mb-2">
              소속 팀 선택 (1조 ~ 5조)
            </span>
            <div className="grid grid-cols-5 gap-2">
              {TEAMS.map((t) => {
                const active = team === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTeam(t)}
                    className={`py-3 text-sm font-semibold rounded-lg border transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                      active
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'bg-[#FAF8F3] text-[#44403C] border-[#E5E0D5] hover:border-[#1D4ED8]/50'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                    <span>{t}조</span>
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            <UserCheck className="w-4 h-4" />
            <span>{submitting ? '등록 중이에요...' : '등록 완료하고 편집국 들어가기'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
