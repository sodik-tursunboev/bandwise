'use client';

import { Component } from 'react';
import { RefreshCw, Sparkles } from '@/components/ui/icons';

/**
 * Without this, ANY uncaught error anywhere in the app (a bad API response,
 * an unexpected null, etc.) unmounts the entire React tree and leaves a
 * blank white screen with zero explanation — exactly the "blank/nothing
 * happens" symptom. This catches it, logs the real error to the console for
 * debugging, and shows a friendly recoverable screen instead of blank white.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    // This is the exact message to check in DevTools Console when the app
    // goes blank — it tells us definitively what actually broke.
    console.error('App crashed:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen flex items-center justify-center px-4">
          <div className="w-full max-w-sm card p-6 text-center space-y-4">
            <h1 className="h-display text-[18px] text-ink">Oops, something hiccuped!</h1>
            <p className="text-[15px] text-sub">
              Sara tripped over a wire! Tap below to reload — your progress is safely saved.
            </p>
            {this.state.error?.message && (
              <p className="text-[13px] text-sub font-mono break-all bg-white rounded-xl px-3 py-2">
                {this.state.error.message}
              </p>
            )}
            <button
              onClick={() => window.location.reload()}
              className="btn btn-primary inline-flex"
            >
              <RefreshCw className="w-4 h-4" /> Reload
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
