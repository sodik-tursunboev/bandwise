'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, History, Smartphone, Monitor, Tablet, MapPin, RefreshCw, Lock } from '@/components/ui/icons';

function deviceIcon(device) {
  if (device === 'Mobile') return Smartphone;
  if (device === 'Tablet') return Tablet;
  return Monitor;
}

function formatWhen(iso) {
  const d = new Date(iso);
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86400000).toDateString();
  const time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === today) return `Today, ${time}`;
  if (d.toDateString() === yesterday) return `Yesterday, ${time}`;
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) + `, ${time}`;
}

export default function LoginHistoryPage() {
  const [unlocked, setUnlocked] = useState(false);
  const [secret, setSecret] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [logins, setLogins] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [debugInfo, setDebugInfo] = useState(null);

  // Try loading data immediately on mount — if a dev_auth cookie already
  // exists from an earlier visit, this succeeds without asking again.
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/login-history?t=${Date.now()}`, { cache: 'no-store' });
      if (res.status === 401) {
        setUnlocked(false);
        setLoading(false);
        return;
      }
      const data = await res.json();
      if (data.debug) setDebugInfo(data.debug);
      if (!res.ok) throw new Error(data.error);
      setLogins(data.logins || []);
      setUnlocked(true);
    } catch (err) {
      setError(err.message || 'Could not load login history.');
    } finally {
      setLoading(false);
    }
  };

  const unlock = async () => {
    if (!secret.trim()) return;
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await fetch('/api/dev-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: secret }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSecret('');
      await load();
    } catch (err) {
      setAuthError(err.message || 'Wrong password.');
    } finally {
      setAuthLoading(false);
    }
  };

  if (!unlocked) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-sm card p-6 text-center space-y-4">
          <Lock className="w-7 h-7 text-sub mx-auto" />
          <h1 className="h-display text-[18px] text-ink">Developer Access</h1>
          <p className="text-[13px] text-sub">This page is private. Enter the developer password to continue.</p>

          <input
            type="password"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && unlock()}
            placeholder="Developer password"
            className="input"
          />
          {authError && <p className="text-[13px] text-bad">{authError}</p>}

          <button
            onClick={unlock}
            disabled={authLoading}
            className="w-full rounded-full bg-ink text-white py-2.5 text-[15px] font-semibold hover:brightness-110 transition-all disabled:opacity-50"
          >
            {authLoading ? 'Checking…' : 'Unlock'}
          </button>

          <Link href="/" className="block text-[13px] text-sub hover:text-ink">
            ← Back to app
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-2xl mx-auto min-h-screen px-4 py-6 relative overflow-hidden">

      <div className="relative z-10 flex items-center justify-between mb-4">
        <Link href="/" className="inline-flex items-center gap-1.5 text-[15px] text-ink hover:text-ink">
          <ArrowLeft className="w-4 h-4" /> Back to app
        </Link>
        <button onClick={load} className="rounded-full bg-white p-2 text-sub hover:text-ink hover:bg-mist transition-colors">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="relative z-10 card p-5 text-center space-y-1 mb-4">
        <History className="w-6 h-6 text-brand mx-auto" />
        <h1 className="h-display text-xl text-ink">Login History</h1>
        <p className="text-[15px] text-sub">Every login — when, where, and on what device (developer only)</p>
        {error && <p className="text-[13px] text-bad pt-1">{error}</p>}
      </div>

      {debugInfo && (
        <div className="relative z-10 rounded-[20px] bg-ink text-white text-[13px] font-mono px-4 py-3 mb-4 space-y-1 break-all">
          <p>Connected to: {debugInfo.connectedTo}</p>
          <p>Rows returned: {debugInfo.rowsReturned}</p>
          <p>Fetched at: {debugInfo.fetchedAt}</p>
          {debugInfo.rpcError && <p>RPC error: {debugInfo.rpcError}</p>}
          <p className="text-white/50 pt-1">Compare the URL above to the Supabase project you ran SQL in — they must match exactly.</p>
        </div>
      )}

      <div className="relative z-10 space-y-2">
        {loading && <p className="text-[15px] text-sub animate-pulse text-center">Loading…</p>}

        {!loading && !error && logins.length === 0 && (
          <div className="card p-6 text-center">
            <p className="text-[15px] text-sub">No logins recorded yet — this fills in automatically from now on.</p>
          </div>
        )}

        {logins.map((l) => {
          const Icon = deviceIcon(l.device);
          return (
            <div key={l.id} className="rounded-[20px] card px-4 py-3 space-y-2 animate-rise">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-mist p-2.5 shrink-0">
                  <Icon className="w-5 h-5 text-brand" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-semibold text-ink">{formatWhen(l.created_at)}</p>
                  <p className="text-[13px] text-sub">
                    {l.browser || 'Unknown browser'}{l.browser_version ? ` ${l.browser_version}` : ''} · {l.os || 'Unknown OS'}{l.os_version ? ` ${l.os_version}` : ''} · {l.device || 'Unknown device'}
                  </p>
                </div>
                {(l.city || l.country) && (
                  <div className="flex items-center gap-1 text-[13px] text-sub shrink-0">
                    <MapPin className="w-3.5 h-3.5" />
                    {[l.city, l.country].filter(Boolean).join(', ')}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-sub pl-11">
                {l.ip && <span>IP: {l.ip}</span>}
              </div>
              {l.user_agent && (
                <p className="text-[13px] text-sub pl-11 break-all">{l.user_agent}</p>
              )}
            </div>
          );
        })}
      </div>

      <p className="relative z-10 text-[13px] text-sub italic text-center mt-4">
        Location is approximate, based on network location, not GPS. Shows your last 100 logins.
      </p>
    </main>
  );
}
