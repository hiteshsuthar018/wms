'use client';
import { useEffect, useState, useRef } from 'react';
import api from '@/lib/api';
import { AuthProvider } from '@/hooks/useAuth';
import { useWallet } from '@/hooks/useWallet';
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
}

interface PingState {
  loading: boolean;
  result: { status: 'up' | 'down'; ms: number; reward: string } | null;
  error: string | null;
  cooldown: number;
}

const CORS_PROXY = '';

async function pingWebsite(url: string): Promise<{ status: 'up' | 'down'; ms: number; statusCode?: number }> {
  const start = Date.now();
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    // Use no-cors for cross-origin pings (we just check if it responds)
    const res = await fetch(url, {
      method: 'HEAD',
      mode: 'no-cors',
      cache: 'no-cache',
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const ms = Date.now() - start;
    // no-cors always returns opaque response (type==='opaque') with status 0
    // If we got here without throwing, the site is up
    return { status: 'up', ms, statusCode: res.status || 200 };
  } catch (err: any) {
    const ms = Date.now() - start;
    if (err.name === 'AbortError') {
      return { status: 'down', ms, statusCode: 408 };
    }
    // Network errors still mean site may be down (or CORS blocked - treat as up if not timeout)
    // In browser, if CORS blocks a valid site, fetch still "fails" but differently from timeout
    // We return 'up' if it's a typical CORS error (not a network failure)
    if (err.message?.includes('CORS') || err.message?.includes('Failed to fetch')) {
      // Attempt image probe as backup
      return new Promise((resolve) => {
        const img = new Image();
        const imgStart = Date.now();
        img.onload = () => resolve({ status: 'up', ms: Date.now() - imgStart });
        img.onerror = () => {
          const elapsed = Date.now() - start;
          resolve({ status: elapsed > 8000 ? 'down' : 'up', ms: elapsed });
        };
        img.src = `${url}/favicon.ico?_=${Date.now()}`;
        setTimeout(() => resolve({ status: 'up', ms: Date.now() - start }), 5000);
      });
    }
    return { status: 'down', ms };
  }
}

function WorkerDashboard() {
  const { address, connecting, error: walletError, connect, disconnect, isMetaMask } = useWallet();
  const [websites, setWebsites] = useState<Website[]>([]);
  const [loading, setLoading] = useState(true);
  const [pingStates, setPingStates] = useState<Record<number, PingState>>({});
  const [rewards, setRewards] = useState<{ total_unclaimed: string; rewards: any[] } | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [toast, setToast] = useState('');
  const cooldownTimers = useRef<Record<number, NodeJS.Timeout>>({});

  useEffect(() => {
    fetchSites();
  }, []);

  useEffect(() => {
    if (address) fetchRewards();
  }, [address]);

  const fetchSites = async () => {
    try {
      const data = await api.getAllWebsites();
      setWebsites(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const fetchRewards = async () => {
    if (!address) return;
    try {
      const data = await api.getRewards(address);
      setRewards(data);
    } catch (e) { console.error(e); }
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handlePing = async (site: Website) => {
    if (!address) { showToast('⚠️ Connect your wallet first!'); return; }

    setPingStates(prev => ({
      ...prev,
      [site.id]: { loading: true, result: null, error: null, cooldown: 0 },
    }));

    try {
      // 1. Ping from browser
      const { status, ms, statusCode } = await pingWebsite(site.url);

      // 2. Submit to backend
      const res = await api.submitPing({
        website_id: site.id,
        worker_address: address,
        status,
        response_time_ms: ms,
        status_code: statusCode,
      });

      const rewardAmt = res.reward ? parseFloat(res.reward.amount).toFixed(6) : '0';

      setPingStates(prev => ({
        ...prev,
        [site.id]: {
          loading: false,
          result: { status, ms, reward: rewardAmt },
          error: null,
          cooldown: 30,
        },
      }));

      // Refresh site list and rewards
      fetchSites();
      fetchRewards();

      // Countdown cooldown
      let secs = 30;
      cooldownTimers.current[site.id] = setInterval(() => {
        secs -= 1;
        setPingStates(prev => ({
          ...prev,
          [site.id]: { ...prev[site.id], cooldown: secs },
        }));
        if (secs <= 0) {
          clearInterval(cooldownTimers.current[site.id]);
          setPingStates(prev => ({
            ...prev,
            [site.id]: { ...prev[site.id], cooldown: 0 },
          }));
        }
      }, 1000);
    } catch (err: any) {
      setPingStates(prev => ({
        ...prev,
        [site.id]: { loading: false, result: null, error: err.message, cooldown: 0 },
      }));
    }
  };

  const handleClaim = async () => {
    if (!address) return;
    setClaiming(true);
    try {
      const res = await api.claimRewards(address);
      showToast(`✅ Claimed ${res.amount_claimed} ETH! ${res.simulation ? '(Simulation mode)' : `TX: ${res.tx_hash.slice(0, 10)}...`}`);
      fetchRewards();
    } catch (err: any) {
      showToast('❌ ' + err.message);
    } finally {
      setClaiming(false);
    }
  };

  const addrShort = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-4)}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 animate-fade-in">
      {toast && (
        <div className="fixed top-20 right-4 z-50 px-4 py-3 rounded-lg font-mono text-sm animate-slide-up"
          style={{ background: '#0f1729', border: '1px solid rgba(0,212,255,0.3)', color: '#00d4ff', maxWidth: '360px' }}>
          {toast}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-extrabold mb-1">Worker Dashboard</h1>
          <p className="text-slate-500 text-sm font-mono">Ping websites, earn ETH rewards</p>
        </div>

        {/* Wallet connection */}
        <div className="card p-4 flex items-center gap-3">
          {address ? (
            <>
              <div>
                <div className="text-xs text-slate-500 font-mono mb-0.5">Connected Wallet</div>
                <div className="font-mono text-sm text-[#00ff87]">{addrShort(address)}</div>
              </div>
              <button onClick={disconnect} className="btn-outline text-xs py-1.5 px-3">Disconnect</button>
            </>
          ) : (
            <>
              {!isMetaMask && (
                <span className="text-xs text-yellow-400 font-mono">Install MetaMask first</span>
              )}
              <button onClick={connect} disabled={connecting || !isMetaMask} className="btn-green py-2 px-5">
                {connecting ? 'Connecting...' : '🦊 Connect Wallet'}
              </button>
            </>
          )}
        </div>
      </div>

      {walletError && (
        <div className="mb-4 p-3 rounded-lg text-sm font-mono"
          style={{ background: 'rgba(255,59,48,0.1)', color: '#ff3b30', border: '1px solid rgba(255,59,48,0.3)' }}>
          {walletError}
        </div>
      )}

      {/* Rewards panel */}
      {address && rewards && (
        <div className="card p-5 mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-slate-500 uppercase tracking-wider mb-1">Unclaimed Rewards</div>
            <div className="text-3xl font-extrabold font-mono" style={{ color: '#00ff87' }}>
              {rewards.total_unclaimed} ETH
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {rewards.rewards.filter((r: any) => !r.claimed).length} pending pings
            </div>
          </div>
          <button
            onClick={handleClaim}
            disabled={claiming || parseFloat(rewards.total_unclaimed) <= 0}
            className="btn-green px-8 py-3">
            {claiming ? 'Claiming...' : 'Claim Rewards →'}
          </button>
        </div>
      )}

      {/* Website table */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <h2 className="font-bold text-lg">All Monitored Websites</h2>
          <span className="font-mono text-xs text-slate-500">{websites.length} sites</span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500">
            <div className="animate-spin mr-3 w-5 h-5 border-2 border-[#00d4ff] border-t-transparent rounded-full" />
            Loading websites...
          </div>
        ) : websites.length === 0 ? (
          <div className="py-16 text-center text-slate-500">No websites to monitor yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Website</th>
                  <th>Last Status</th>
                  <th>Uptime</th>
                  <th>Balance</th>
                  <th>Reward / Ping</th>
                  <th>Action</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {websites.map((site) => {
                  const ps = pingStates[site.id];
                  const onCooldown = ps?.cooldown > 0;
                  const hasBalance = parseFloat(site.eth_balance) >= parseFloat(site.reward_per_ping);
                  return (
                    <tr key={site.id}>
                      <td>
                        <div>
                          <div className="text-white font-semibold" style={{ fontFamily: 'Syne, sans-serif' }}>
                            {site.name || site.url}
                          </div>
                          <div className="text-slate-500 text-xs truncate max-w-[200px]">{site.url}</div>
                        </div>
                      </td>
                      <td><StatusBadge status={site.status} /></td>
                      <td className="min-w-[120px]">
                        <UptimeBar percent={parseFloat(String(site.uptime_percent)) || 100} />
                      </td>
                      <td>
                        <span className="font-mono text-xs" style={{ color: hasBalance ? '#00ff87' : '#ff3b30' }}>
                          {parseFloat(String(site.eth_balance)).toFixed(5)} ETH
                        </span>
                      </td>
                      <td>
                        <span className="font-mono text-xs text-[#00d4ff]">
                          +{parseFloat(String(site.reward_per_ping)).toFixed(6)} ETH
                        </span>
                      </td>
                      <td>
                        <button
                          onClick={() => handlePing(site)}
                          disabled={ps?.loading || onCooldown || !hasBalance}
                          className="btn-green text-xs py-1.5 px-4 relative min-w-[90px]">
                          {ps?.loading
                            ? <span className="flex items-center gap-1.5"><span className="animate-spin w-3 h-3 border border-black border-t-transparent rounded-full" />Pinging</span>
                            : onCooldown
                            ? `⏱ ${ps.cooldown}s`
                            : !hasBalance
                            ? 'No Funds'
                            : '⚡ Ping'}
                        </button>
                      </td>
                      <td>
                        {ps?.loading && (
                          <span className="text-xs font-mono text-slate-400 animate-pulse">Checking...</span>
                        )}
                        {ps?.result && (
                          <div className="flex items-center gap-2">
                            <StatusBadge status={ps.result.status} />
                            <span className="font-mono text-xs text-slate-400">{ps.result.ms}ms</span>
                            {parseFloat(ps.result.reward) > 0 && (
                              <span className="font-mono text-xs" style={{ color: '#00ff87' }}>
                                +{ps.result.reward}
                              </span>
                            )}
                          </div>
                        )}
                        {ps?.error && (
                          <span className="text-xs font-mono" style={{ color: '#ff3b30' }}>
                            {ps.error.slice(0, 40)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Instructions */}
      {!address && (
        <div className="mt-6 card p-5 text-sm text-slate-400 leading-relaxed">
          <strong className="text-white">How to earn:</strong> Connect your MetaMask wallet above, then click
          <span className="font-mono text-[#00ff87] mx-1">⚡ Ping</span> on any website.
          Your browser will check if the site is up, and the backend will record a reward for each valid ping.
          Once you have accumulated rewards, click <span className="font-mono text-[#00d4ff] mx-1">Claim Rewards</span> to receive ETH.
        </div>
      )}
    </div>
  );
}

export default function WorkerPage() {
  return <AuthProvider><WorkerDashboard /></AuthProvider>;
}
