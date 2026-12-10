import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Une erreur inattendue est survenue.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('PortAlad UI Error:', error, info);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#f7f8fc] p-6 text-[#0b1538] dark:bg-[#090b12] dark:text-white">
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-lg dark:border-red-500/30 dark:bg-[#111629]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-[#e82412] dark:bg-red-950/40 dark:text-[#ff7854]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-display text-lg font-bold">
              Une erreur est survenue sur PortAlad
            </h1>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Veuillez recharger la page pour continuer.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0b3fd6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0832ad]"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Recharger la plateforme</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
