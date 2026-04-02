'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import StatusBadge from '@/components/StatusBadge';
import UptimeBar from '@/components/UptimeBar';
import { AuthProvider } from '@/hooks/useAuth';

interface Website {
  id: number;
  url: string;
  name: string;
  status: string;
  uptime_percent: number;
  last_checked_at: string | null;
  is_default: boolean;
}

function HomePage() {
  const [websites, setWebsites] = useState<Website[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ total: 0, up: 0, down: 0 });

  useEffect(() => {
    api.getAllWebsites()
      .then((data) => {
        setWebsites(data);
        const up = data.filter((w: Website) => w.status === 'up').length;
        const down = data.filter((w: Website) => w.status === 'down').length;
        setStats({ total: data.length, up, down });
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 animate-fade-in">
      {/* Hero */}
      <div className="text-center mb-16">
        <div className="inline-flex items-center gap-2 mb-6 px-4 py-1.5 rounded-full text-xs font-mono"
          style={{ background: 'rgba(0,212,255,0.08)', border: '1px solid rgba(0,212,255,0.2)', color: '#00d4ff' }}>
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute h-full w-full rounded-full bg-[#00d4ff] opacity-50" />
            <span className="relative h-2 w-2 rounded-full bg-[#00d4ff]" />
          </span>
          Decentralized • Trustless • Rewarded
        </div>

        <h1 className="text-5xl sm:text-7xl font-extrabold tracking-tight mb-6 leading-none">
          <span className="text-white">Monitor websites.</span>
          <br />
          <span style={{
            background: 'linear-gradient(90deg, #00d4ff, #9b59ff)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
          }}>
            Earn ETH.
          </span>
        </h1>

        <p className="text-slate-400 text-lg max-w-xl mx-auto mb-10 leading-relaxed">
          UptimeChain is a decentralized uptime monitoring network. Website owners deposit ETH,
          workers ping sites and get rewarded. Zero trust. All on-chain.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link href="/auth/register?role=worker" className="btn-green text-base px-8 py-3">
            Start Earning →
          </Link>
          <Link href="/auth/register?role=client" className="btn-outline text-base px-8 py-3">
            Monitor My Site
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-12">
        {[
          { label: 'Monitored Sites', value: stats.total, color: '#00d4ff' },
          { label: 'Sites Online',    value: stats.up,    color: '#00ff87' },
          { label: 'Sites Down',      value: stats.down,  color: '#ff3b30' },
        ].map(({ label, value, color }) => (
          <div key={label} className="card p-6 text-center">
            <div className="text-3xl font-extrabold font-mono mb-1" style={{ color }}>{value}</div>
            <div className="text-xs text-slate-500 uppercase tracking-widest font-mono">{label}</div>
          </div>
        ))}
      </div>

      {/* Website table */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <h2 className="font-bold text-lg">Live Monitor Feed</h2>
          <Link href="/worker" className="text-sm text-[#00d4ff] hover:underline">
            Start Pinging →
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500">
            <div className="animate-spin mr-3 w-5 h-5 border-2 border-[#00d4ff] border-t-transparent rounded-full" />
            Loading monitor data...
          </div>
        ) : websites.length === 0 ? (
          <div className="py-16 text-center text-slate-500">No websites registered yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Website</th>
                  <th>Status</th>
                  <th>Uptime</th>
                  <th>Last Check</th>
                </tr>
              </thead>
              <tbody>
                {websites.map((site) => (
                  <tr key={site.id}>
                    <td>
                      <div className="flex flex-col">
                        <span className="text-white font-medium" style={{ fontFamily: 'Syne, sans-serif' }}>
                          {site.name || site.url}
                        </span>
                        <span className="text-slate-500 text-xs">{site.url}</span>
                      </div>
                    </td>
                    <td><StatusBadge status={site.status} /></td>
                    <td className="min-w-[140px]">
                      <UptimeBar percent={parseFloat(String(site.uptime_percent)) || 100} />
                    </td>
                    <td className="text-slate-500">
                      {site.last_checked_at
                        ? new Date(site.last_checked_at).toLocaleTimeString()
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* How it works */}
      <div className="mt-20 mb-4 text-center">
        <h2 className="text-3xl font-extrabold mb-12">How It Works</h2>
        <div className="grid sm:grid-cols-3 gap-6">
          {[
            { step: '01', icon: '🌐', title: 'Register Website', desc: 'Add your URL and deposit ETH to fund monitoring rewards.' },
            { step: '02', icon: '⚡', title: 'Workers Ping', desc: 'Decentralized workers ping your site from around the world and submit results.' },
            { step: '03', icon: '💰', title: 'Earn Rewards', desc: 'Valid pings earn ETH. Backend validates via majority vote. Workers claim on-chain.' },
          ].map(({ step, icon, title, desc }) => (
            <div key={step} className="card p-6 text-left relative overflow-hidden">
              <div className="absolute top-4 right-4 font-mono text-4xl font-extrabold"
                style={{ color: 'rgba(0,212,255,0.06)' }}>{step}</div>
              <div className="text-3xl mb-3">{icon}</div>
              <h3 className="font-bold text-base mb-2">{title}</h3>
              <p className="text-slate-400 text-sm leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function HomePageWithProvider() {
  return <AuthProvider><HomePage /></AuthProvider>;
}
