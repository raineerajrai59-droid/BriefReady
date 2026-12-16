import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error('BriefReady ErrorBoundary caught:', error, info);
    }
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetDraftAndReload = () => {
    try {
      window.localStorage.removeItem('briefready_active_draft_v1');
    } catch {
      // ignore storage issues
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-screen items-center justify-center bg-[#F8F8FB] p-6 text-[#181826]"
        >
          <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-7 text-center shadow-sm">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-lg font-bold text-[#181826]">
              Something went wrong in BriefReady
            </h1>
            <p className="mt-2 text-sm text-[#475569]">
              {this.state.errorMessage ||
                'The interface encountered an unexpected error. Your saved projects remain intact.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B39E6]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Reload Workspace
              </button>
              <button
                type="button"
                onClick={this.handleResetDraftAndReload}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#181826] hover:bg-[#F8F8FB]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Unsaved Draft &amp; Reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
