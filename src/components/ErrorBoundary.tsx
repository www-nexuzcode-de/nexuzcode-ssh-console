import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
      errorMessage: error?.message || 'Unbekannter Anwendungsfehler',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#06080f] text-slate-100 flex items-center justify-center p-6 neon-grid-bg">
          <div className="max-w-lg w-full bg-[#0d1220] border border-pink-500/40 rounded-xl p-6 shadow-[0_0_28px_-6px_rgba(255,42,133,0.3)]">
            <div className="flex items-center gap-3 mb-3 text-pink-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="font-display text-xl font-semibold text-slate-100">
                Unerwarteter Fehler aufgetreten
              </h1>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed mb-4">
              Beim Zugriff auf die Sitzung oder Datenbank ist ein Fehler aufgetreten. Bitte lade die Oberfläche neu.
            </p>
            <pre className="text-xs font-mono bg-[#06080f] border border-white/10 rounded-lg p-3 text-pink-300 overflow-auto max-h-40 mb-5">
              {this.state.errorMessage}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Neu laden
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
