import React from 'react';
import { NasaqHourglassMark } from './NasaqLogo';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="h-[100dvh] w-full bg-[#050507] text-zinc-100 flex flex-col items-center justify-center p-6 text-center"
        >
          <div className="w-16 h-16 rounded-2xl bg-[#EC4899] flex items-center justify-center mb-5 shadow-lg shadow-pink-500/20">
            <NasaqHourglassMark className="w-11 h-11" />
          </div>
          <h1 className="text-xl font-bold mb-2">تعذر عرض هذه الشاشة مؤقتاً</h1>
          <p className="text-sm text-zinc-400 max-w-sm mb-6 leading-relaxed">
            بياناتك محفوظة بأمان في قاعدة البيانات المحلية. يمكنك استئناف الجلسة فوراً.
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              window.location.reload();
            }}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#EC4899] text-white font-semibold text-sm hover:bg-[#F472B6] transition-colors"
          >
            إعادة تحميل نَسَق
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
