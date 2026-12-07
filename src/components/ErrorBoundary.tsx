import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || '알 수 없는 오류가 발생했어요.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendlyHint = '잠시 연결이 흔들렸거나 권한 확인이 필요해요.';
      if (this.state.errorMessage.includes('Quota exceeded')) {
        friendlyHint = '오늘의 무료 데이터베이스 사용량이 모두 찼어요. 내일 자동으로 초기화됩니다.';
      } else if (this.state.errorMessage.includes('Missing or insufficient permissions')) {
        friendlyHint = '접근 권한이 없는 항목을 불러오려 했어요. 다시 로그인하거나 새로고침해 주세요.';
      }

      return (
        <div className="min-h-screen bg-[#FAF8F3] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E5E0D5] rounded-xl p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold text-[#1C1917] mb-2">
              편집국 인쇄가 잠시 멈췄어요
            </h1>
            <p className="text-sm text-[#57534E] leading-relaxed mb-6">{friendlyHint}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              화면 다시 불러오기
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
