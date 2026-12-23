'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { KeyRound, ArrowLeft, Sparkles } from '@/components/ui/icons';
import RobotMascot from '@/components/RobotMascot';

export default function SettingsPage() {
  const [currentUsername, setCurrentUsername] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('bandwise_username');
    if (stored) setCurrentUsername(stored);
  }, []);

  const submit = async () => {
    setError('');
    setSuccess(false);
    if (!currentUsername || !currentPassword || !newUsername || !newPassword) {
      setError('Please fill in all fields.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/change', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentUser: currentUsername, currentPass: currentPassword, newUser: newUsername, newPass: newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      localStorage.setItem('bandwise_username', newUsername);
      setSuccess(true);
      setCurrentUsername(newUsername);
      setCurrentPassword('');
      setNewUsername('');
      setNewPassword('');
    } catch (err) {
      setError(err.message || 'Could not update.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="max-w-md mx-auto min-h-screen px-4 py-6 relative overflow-hidden">

      <Link href="/" className="relative z-10 inline-flex items-center gap-1.5 text-[15px] text-ink hover:text-ink mb-4">
        <ArrowLeft className="w-4 h-4" /> Back
      </Link>

      <div className="relative z-10 card p-6 space-y-4">
        <div className="text-center space-y-1">
          <h1 className="h-display text-[18px] text-ink flex items-center gap-2 justify-center">
            <KeyRound className="w-5 h-5" /> Account Settings
          </h1>
          <p className="text-[13px] text-sub">Update your username & password</p>
        </div>

        <div className="space-y-2">
          <p className="text-[13px] font-semibold text-ink">Current login</p>
          <input
            value={currentUsername}
            onChange={(e) => setCurrentUsername(e.target.value)}
            placeholder="Current username"
            className="input"
          />
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="input"
          />
        </div>

        <div className="space-y-2">
          <p className="text-[13px] font-semibold text-ink">New login</p>
          <input
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            placeholder="New username"
            className="input"
          />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password"
            className="input"
          />
        </div>

        {error && <p className="text-[13px] text-bad text-center">{error}</p>}
        {success && <p className="text-[13px] text-ink text-center font-semibold">Updated! Use your new login next time</p>}

        <button
          onClick={submit}
          disabled={loading}
          className="btn btn-primary w-full"
        >
          {loading ? 'Saving…' : 'Save changes'}
        </button>
      </div>
      <RobotMascot />
    </main>
  );
}
