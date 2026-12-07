import React, { useState } from 'react';
import { Eye, EyeOff, LogOut, Save, X } from 'lucide-react';
import { TEAMS, type Profile } from '../types';

interface ProfileSettingsModalProps {
  profile: Profile;
  isAdmin: boolean;
  onClose: () => void;
  onSave: (updates: { nickname: string; team: number; hideRank: boolean }) => Promise<void>;
  onLogout: () => Promise<void>;
}

export const ProfileSettingsModal: React.FC<ProfileSettingsModalProps> = ({
  profile,
  isAdmin,
  onClose,
  onSave,
  onLogout,
}) => {
  const [nickname, setNickname] = useState(profile.nickname);
  const [team, setTeam] = useState(profile.team);
  const [hideRank, setHideRank] = useState(profile.hideRank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (trimmed.length < 1 || trimmed.length > 24) {
      setError('닉네임은 1자 이상 24자 이하로 입력해 주세요.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({ nickname: trimmed, team, hideRank });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '설정을 저장하지 못했어요.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="bg-white border border-[#E5E0D5] rounded-xl max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#E5E0D5]">
          <div>
            <h2 id="profile-modal-title" className="text-xl font-bold text-[#1C1917]">
              내 기자증 설정
            </h2>
            <p className="text-xs text-[#78716C] mt-0.5">
              {isAdmin ? '편집국 관리자 계정' : '다른 학생에게는 닉네임과 팀만 보여요'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="p-2 text-[#78716C] hover:text-[#1C1917] rounded-lg hover:bg-[#FAF8F3] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          <div>
            <label htmlFor="edit-nick" className="block text-sm font-semibold text-[#1C1917] mb-1.5">
              닉네임
            </label>
            <input
              id="edit-nick"
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={24}
              required
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#D6D0C4] rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
            />
          </div>

          <div>
            <span className="block text-sm font-semibold text-[#1C1917] mb-1.5">소속 팀</span>
            <div className="grid grid-cols-5 gap-2">
              {TEAMS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTeam(t)}
                  className={`py-2.5 text-sm font-semibold rounded-lg border transition-colors cursor-pointer ${
                    team === t
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-[#FAF8F3] text-[#44403C] border-[#E5E0D5] hover:border-[#1D4ED8]/50'
                  }`}
                >
                  {t}조
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[#FAF8F3] border border-[#E5E0D5] flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#1C1917]">내 순위 숨기기</p>
              <p className="text-xs text-[#78716C] mt-0.5">
                켜면 상위 10명 공개 순위표에 내 닉네임이 보이지 않아요.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHideRank((v) => !v)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                hideRank
                  ? 'bg-[#1C1917] text-white border-[#1C1917]'
                  : 'bg-white text-[#44403C] border-[#D6D0C4]'
              }`}
            >
              {hideRank ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{hideRank ? '숨김 중' : '공개 중'}</span>
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#78716C] hover:text-[#DC2626] rounded-lg hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>로그아웃</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? '저장 중...' : '변경 저장'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
