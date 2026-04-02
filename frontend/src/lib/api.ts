const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}

async function request(path: string, options: RequestInit = {}) {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API}${path}`, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  // Auth
  register: (body: { email: string; password: string; role: string }) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),

  login: (body: { email: string; password: string }) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),

  // Websites
  getAllWebsites: () => request('/api/websites'),
  getMyWebsites: () => request('/api/websites/my'),
  addWebsite: (body: { url: string; name: string }) =>
    request('/api/websites', { method: 'POST', body: JSON.stringify(body) }),
  depositEth: (id: number, amount: string) =>
    request(`/api/websites/${id}/deposit`, { method: 'POST', body: JSON.stringify({ amount }) }),
  getWebsiteLogs: (id: number) => request(`/api/websites/${id}/logs`),

  // Pings
  submitPing: (body: {
    website_id: number;
    worker_address: string;
    status: 'up' | 'down';
    response_time_ms?: number;
    status_code?: number;
  }) => request('/api/pings/submit', { method: 'POST', body: JSON.stringify(body) }),

  // Rewards
  getRewards: (address: string) => request(`/api/rewards/${address}`),
  claimRewards: (address: string) =>
    request(`/api/rewards/claim/${address}`, { method: 'POST' }),
  getLeaderboard: () => request('/api/rewards/leaderboard/top'),
};

export default api;
