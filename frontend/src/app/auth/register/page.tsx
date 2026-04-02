'use client';
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import api from '@/lib/api';
import { AuthProvider, useAuth } from '@/hooks/useAuth';

function RegisterForm() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'client' | 'worker'>('worker');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.register({ email, password, role });
      login(data.token, data.user);
      router.push(role === 'client' ? '/client' : '/worker');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="card w-full max-w-md p-8 animate-slide-up">
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-xl mx-auto mb-4 flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #00ff87, #00d4ff)' }}>
            <span className="text-xl">⚡</span>
          </div>
          <h1 className="text-2xl font-extrabold">Join UptimeChain</h1>
          <p className="text-slate-500 text-sm mt-1">Create your account to get started</p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg text-sm"
            style={{ background: 'rgba(255,59,48,0.1)', border: '1px solid rgba(255,59,48,0.3)', color: '#ff3b30' }}>
            {error}
          </div>
        )}

        {/* Role selector */}
        <div className="mb-5">
          <label className="block text-xs font-mono text-slate-400 mb-2 uppercase tracking-wider">I want to...</label>
          <div className="grid grid-cols-2 gap-2">
            {(['worker', 'client'] as const).map((r) => (
              <button key={r} type="button" onClick={() => setRole(r)}
                className={`p-3 rounded-lg border text-sm font-semibold transition-all ${
                  role === r
                    ? 'border-[#00d4ff] bg-[rgba(0,212,255,0.1)] text-[#00d4ff]'
                    : 'border-[var(--border)] text-slate-400 hover:border-slate-600'
                }`}>
                {r === 'worker' ? '⚙️ Earn ETH (Worker)' : '🌐 Monitor Site (Client)'}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1.5 uppercase tracking-wider">Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)}
              className="input-field" placeholder="you@example.com" required />
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1.5 uppercase tracking-wider">Password</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)}
              className="input-field" placeholder="Min. 8 characters" minLength={6} required />
          </div>
          <button type="submit" className="btn-primary w-full py-3 mt-2" disabled={loading}>
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-slate-500 text-sm mt-6">
          Already have an account?{' '}
          <Link href="/auth/login" className="text-[#00d4ff] hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return <AuthProvider><RegisterForm /></AuthProvider>;
}
