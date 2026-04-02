# ⛓️ UptimeChain — Decentralized Uptime Monitoring Platform

A full-stack Web3 platform where website owners deposit ETH to fund monitoring, and workers earn ETH by pinging those websites.

---

## 🗂️ Project Structure

```
uptime-platform/
├── backend/          # Node.js + Express + PostgreSQL API
├── frontend/         # Next.js 14 + Tailwind CSS
└── contracts/        # Solidity smart contract (Hardhat)
```

---

## 🚀 Quick Setup (3 terminals)

### Prerequisites
- **Node.js** v18+ — https://nodejs.org
- **MetaMask** browser extension — https://metamask.io
- Git

---

## Step 1 — Backend Setup

```bash
cd uptime-platform/backend
npm install
```

### Configure environment

Open `backend/.env` and verify:

```env
DATABASE_URL=postgresql://neondb_owner:npg_oWegRlJBf18N@ep-rough-voice-am5lr7if-pooler.c-5.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
JWT_SECRET=change_this_to_a_random_string_in_production
PRIVATE_KEY=your_wallet_private_key_here   # Fill this after contract deploy
RPC_URL=http://127.0.0.1:8545              # Hardhat local node
CONTRACT_ADDRESS=                           # Fill this after contract deploy
PORT=4000
```

### Initialize the database

```bash
# Create tables
npm run db:migrate

# Seed default websites (google, github, vercel, etc.)
npm run db:seed
```

### Start the backend

```bash
npm run dev
```

✅ Backend running at: http://localhost:4000
✅ Health check: http://localhost:4000/health

---

## Step 2 — Smart Contract Setup (optional for MVP)

> Skip this for pure simulation mode. Rewards are tracked in DB without on-chain transactions until you deploy the contract.

### Terminal 2

```bash
cd uptime-platform/contracts
npm install
```

### Start local Hardhat blockchain

```bash
npx hardhat node
```

This prints 20 test accounts with private keys. **Copy one private key** and put it in:
- `backend/.env` → `PRIVATE_KEY=0x...`
- Add the account to MetaMask using "Import Account"

### Terminal 3 — Deploy Contract

```bash
cd uptime-platform/contracts
npx hardhat run scripts/deploy.js --network localhost
```

Output example:
```
✅ UptimeMonitor deployed to: 0x5FbDB2315678afecb367f032d93F642f64180aa3
✅ Updated backend/.env with CONTRACT_ADDRESS
✅ Updated frontend/.env.local with NEXT_PUBLIC_CONTRACT_ADDRESS
```

The script automatically updates both `.env` files.

> **Fund the contract** so it can pay out rewards:
> ```bash
> # In Hardhat console
> npx hardhat console --network localhost
> > const [owner] = await ethers.getSigners()
> > await owner.sendTransaction({ to: "CONTRACT_ADDRESS_HERE", value: ethers.parseEther("1.0") })
> ```

---

## Step 3 — Frontend Setup

```bash
cd uptime-platform/frontend
npm install
```

### Configure frontend environment

Open `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_CONTRACT_ADDRESS=   # Paste from deploy output
NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8545
```

### Start the frontend

```bash
npm run dev
```

✅ Frontend running at: http://localhost:3000

---

## 🎮 Using the Platform

### As a Client (Website Owner)

1. Go to http://localhost:3000
2. Click **Sign Up** → select **"Monitor Site (Client)"**
3. Register with email/password
4. Go to **Client Dashboard**
5. Add a website URL (e.g. `https://yoursite.com`)
6. Deposit ETH balance (simulated if no contract)

### As a Worker (Earner)

1. Install MetaMask and connect to localhost:8545 (Hardhat) or your preferred network
2. Go to http://localhost:3000
3. Click **Worker** in navbar
4. Click **Connect Wallet** (MetaMask)
5. Click **⚡ Ping** on any website in the table
6. Wait for result — reward is recorded in database
7. Click **Claim Rewards** to receive ETH on-chain

> **Note:** 30-second cooldown per worker per website to prevent spam.

---

## 📡 API Reference

### Auth
| Method | Path | Body | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | `{email, password, role}` | Register (role: client/worker) |
| POST | `/api/auth/login` | `{email, password}` | Login → returns JWT |

### Websites
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/websites` | None | All websites (worker view) |
| GET | `/api/websites/my` | JWT | Client's own websites |
| POST | `/api/websites` | JWT (client) | Add website |
| POST | `/api/websites/:id/deposit` | JWT (client) | Deposit ETH balance |
| GET | `/api/websites/:id/logs` | JWT | Ping history for site |

### Pings
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/pings/submit` | None | Submit ping result |

### Rewards
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/rewards/:address` | None | Get rewards for wallet |
| POST | `/api/rewards/claim/:address` | None | Claim rewards on-chain |
| GET | `/api/rewards/leaderboard/top` | None | Top earners |

---

## 🛡️ Validation & Anti-Cheat

- **30s cooldown** per worker per site (in-memory)
- **Majority vote**: if 2+ workers disagree, majority wins
- **Response time bounds**: rejects times < 0ms or > 60s
- **ETH address validation**: regex check on wallet address
- **Wallet format**: must be valid 0x... Ethereum address

---

## 🔐 Smart Contract (UptimeMonitor.sol)

```
Functions:
  deposit(websiteId)          → Client deposits ETH for a site
  distributeReward(worker, amt) → Owner (backend) pays worker
  claimRewards()              → Worker withdraws earned ETH
  withdraw(websiteId, amount) → Client reclaims unused balance
```

Contract is deployed by owner (backend wallet). Backend calls `distributeReward` when worker claims.

---

## 🧱 Database Schema

```sql
users        — id, email, password_hash, role, created_at
websites     — id, owner_id, url, name, status, eth_balance, reward_per_ping, uptime_percent
pings        — id, website_id, worker_address, status, response_time_ms, pinged_at
rewards      — id, worker_address, website_id, amount, claimed, ping_id, created_at
```

---

## ⚙️ Environment Variables Summary

### `backend/.env`
| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | Neon PostgreSQL connection string |
| `JWT_SECRET` | Secret for signing JWT tokens |
| `PRIVATE_KEY` | Deployer wallet private key (0x...) |
| `RPC_URL` | Ethereum RPC (Hardhat: http://127.0.0.1:8545) |
| `CONTRACT_ADDRESS` | Deployed UptimeMonitor address |
| `PORT` | Backend port (default: 4000) |

### `frontend/.env.local`
| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_API_URL` | Backend URL |
| `NEXT_PUBLIC_CONTRACT_ADDRESS` | Deployed contract address |
| `NEXT_PUBLIC_RPC_URL` | RPC for ethers.js |

---

## 🐛 Troubleshooting

**Database connection fails:**
- Check `DATABASE_URL` has `sslmode=require` appended
- Neon DB may need IP allowlisting

**MetaMask not connecting:**
- Add Hardhat localhost network: RPC=http://127.0.0.1:8545, ChainID=31337
- Import a Hardhat test account private key

**CORS errors on ping:**
- This is expected — browser pings use `mode: no-cors`
- Sites are still marked UP if they respond (even opaque responses)

**"Cooldown active" error:**
- Wait 30 seconds between pings on the same site

**Contract deploy fails:**
- Ensure `npx hardhat node` is running in a separate terminal first

---

## 🔄 Full Flow Diagram

```
Client                  Backend                  Worker                Contract
  |                        |                        |                     |
  |-- POST /websites ----→|                        |                     |
  |-- POST /deposit -----→| (track ETH balance)   |                     |
  |                        |                        |                     |
  |                        |←-- GET /websites -----| (see all sites)     |
  |                        |                        |                     |
  |                        |     [ping website] ←--|  (browser fetch)    |
  |                        |←-- POST /pings/submit--| (submit result)    |
  |                        | (validate + majority)  |                     |
  |                        | (record reward in DB)  |                     |
  |                        |                        |                     |
  |                        |←-- POST /rewards/claim-|                    |
  |                        |-- distributeReward() --→→→→→→→→→→→→→→→→→→→|
  |                        |                        |←-- claimRewards() -|
  |                        |                        | (receives ETH) ←---|
```
