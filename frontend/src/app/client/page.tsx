'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import StatusBadge from '@/components/StatusBadge';
import UptimeBar from '@/components/UptimeBar';

interface Website {
  id: number;
  url: string;
  name: string;
  status: string;
  uptime_percent: number;
  eth_balance: string;
  reward_per_ping: string;
  last_checked_at: string | null;
  total_pings: number;
}

function ClientDashboard() {
  const { user, isClient } = useAuth();
  const router = useRouter();
  const [websites, setWebsites] = useState<Website[]>([]);
  const [loading, setLoading] = useState(true);
  const [addUrl, setAddUrl] = useState('');
  const [addName, setAddName] = useState('');
  const [addError, setAddError] = useState('');
  const [addLoading, setAddLoading] = useState(false);
  const [depositAmount, setDepositAmount] = useState<Record<number, string>>({});
  const [depositLoading, setDepositLoading] = useState<Record<number, boolean>>({});
  const [selectedLogs, setSelectedLogs] = useState<number | null>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!user) { router.push('/auth/login'); return; }
    if (!isClient) { router.push('/worker'); return; }
    fetchSites();
  }, [user]);

  const fetchSites = async () => {
    try {
      const data = await api.getMyWebsites();
      setWebsites(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    setAddLoading(true);
    try {
      await api.addWebsite({ url: addUrl, name: addName });
      setAddUrl('');
      setAddName('');
      showToast('✅ Website added!');
      fetchSites();
    } catch (err: any) {
      setAddError(err.message);
    } finally {
      setAddLoading(false);
    }
  };

  const handleDeposit = async (id: number) => {
    const amount = depositAmount[id];
    if (!amount || isNaN(parseFloat(amount))) return;
    setDepositLoading(prev => ({ ...prev, [id]: true }));
    try {
      await api.depositEth(id, amount);
      showToast(`✅ Deposited ${amount} ETH`);
      fetchSites();
    } catch (err: any) {
      showToast('❌ ' + err.message);
    } finally {
      setDepositLoading(prev => ({ ...prev, [id]: false }));
    }
  };

  const handleViewLogs = async (id: number) => {
    if (selectedLogs === id) { setSelectedLogs(null); return; }
    setSelectedLogs(id);
    setLogsLoading(true);
    try {
      const data = await api.getWebsiteLogs(id);
      setLogs(data);
    } catch { setLogs([]); }
    finally { setLogsLoading(false); }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 animate-fade-in">
      {/* Toast */}
      {toast && (
        <div className="fixed top-20 right-4 z-50 px-4 py-3 rounded-lg font-mono text-sm animate-slide-up"
          style={{ background: '#0f1729', border: '1px solid rgba(0,212,255,0.3)', color: '#00d4ff' }}>
          {toast}
        </div>
      )}

      <div className="mb-8">
        <h1 className="text-3xl font-extrabold mb-1">Client Dashboard</h1>
        <p className="text-slate-500 text-sm font-mono">{user?.email}</p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Add Website */}
        <div className="card p-6 lg:col-span-1 h-fit">
          <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
            <span style={{ color: '#00d4ff' }}>+</span> Add Website
          </h2>
          {addError && (
            <div className="mb-3 p-2.5 rounded-lg text-xs"
              style={{ background: 'rgba(255,59,48,0.1)', color: '#ff3b30', border: '1px solid rgba(255,59,48,0.3)' }}>
              {addError}
            </div>
          )}
          <form onSubmit={handleAdd} className="space-y-3">
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1 uppercase tracking-wider">URL *</label>
              <input value={addUrl} onChange={e => setAddUrl(e.target.value)}
                className="input-field" placeholder="https://yoursite.com" required />
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1 uppercase tracking-wider">Display Name</label>
              <input value={addName} onChange={e => setAddName(e.target.value)}
                className="input-field" placeholder="My Website" />
            </div>
            <button type="submit" className="btn-primary w-full" disabled={addLoading}>
              {addLoading ? 'Adding...' : 'Add Website'}
            </button>
          </form>
        </div>

        {/* Website Table */}
        <div className="lg:col-span-2">
          <div className="card overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--border)]">
              <h2 className="font-bold text-lg">My Websites</h2>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-12 text-slate-500">
                <div className="animate-spin mr-3 w-5 h-5 border-2 border-[#00d4ff] border-t-transparent rounded-full" />
                Loading...
              </div>
            ) : websites.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-sm">
                No websites yet. Add your first site →
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Website</th>
                      <th>Status</th>
                      <th>Uptime</th>
                      <th>Balance (ETH)</th>
                      <th>Deposit</th>
                      <th>Logs</th>
                    </tr>
                  </thead>
                  <tbody>
                    {websites.map((site) => (
                      <>
                        <tr key={site.id}>
                          <td>
                            <div>
                              <div className="text-white font-medium" style={{ fontFamily: 'Syne, sans-serif' }}>
                                {site.name || site.url}
                              </div>
                              <div className="text-slate-500 text-xs truncate max-w-[180px]">{site.url}</div>
                            </div>
                          </td>
                          <td><StatusBadge status={site.status} /></td>
                          <td className="min-w-[120px]">
                            <UptimeBar percent={parseFloat(String(site.uptime_percent)) || 100} />
                          </td>
                          <td>
                            <span className="font-mono" style={{ color: '#00ff87' }}>
                              {parseFloat(String(site.eth_balance)).toFixed(5)}
                            </span>
                          </td>
                          <td>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number" step="0.001" min="0.001"
                                placeholder="0.01"
                                value={depositAmount[site.id] || ''}
                                onChange={e => setDepositAmount(prev => ({ ...prev, [site.id]: e.target.value }))}
                                className="input-field w-20 py-1.5 text-xs"
                              />
                              <button
                                onClick={() => handleDeposit(site.id)}
                                disabled={depositLoading[site.id]}
                                className="btn-green text-xs py-1.5 px-3 whitespace-nowrap">
                                {depositLoading[site.id] ? '...' : 'Deposit'}
                              </button>
                            </div>
                          </td>
                          <td>
                            <button onClick={() => handleViewLogs(site.id)}
                              className="btn-outline text-xs py-1.5 px-3">
                              {selectedLogs === site.id ? 'Hide' : 'Logs'}
                            </button>
                          </td>
                        </tr>
                        {selectedLogs === site.id && (
                          <tr key={`logs-${site.id}`}>
                            <td colSpan={6} className="bg-[var(--dark-700)] p-4">
                              {logsLoading ? (
                                <div className="text-slate-500 text-xs">Loading logs...</div>
                              ) : logs.length === 0 ? (
                                <div className="text-slate-500 text-xs">No pings recorded yet.</div>
                              ) : (
                                <div className="space-y-1 max-h-48 overflow-y-auto">
                                  {logs.slice(0, 20).map((log: any) => (
                                    <div key={log.id} className="flex items-center gap-3 text-xs font-mono text-slate-400">
                                      <StatusBadge status={log.status} />
                                      <span>{log.response_time_ms ? `${log.response_time_ms}ms` : '—'}</span>
                                      <span className="text-slate-600">
                                        {new Date(log.pinged_at).toLocaleString()}
                                      </span>
                                      <span className="text-slate-600 truncate">{log.worker_address}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ClientPage() {
  return <AuthProvider><ClientDashboard /></AuthProvider>;
}
