const express = require('express');
const pool = require('../db/pool');
const { ethers } = require('ethers');

const router = express.Router();

// GET pending rewards for a wallet
router.get('/:address', async (req, res) => {
  const { address } = req.params;
  if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
    return res.status(400).json({ error: 'Invalid address' });
  }

  try {
    const result = await pool.query(`
      SELECT r.*, w.url as website_url
      FROM rewards r
      LEFT JOIN websites w ON r.website_id = w.id
      WHERE r.worker_address = $1
      ORDER BY r.created_at DESC
      LIMIT 100
    `, [address.toLowerCase()]);

    const totalUnclaimed = result.rows
      .filter(r => !r.claimed)
      .reduce((sum, r) => sum + parseFloat(r.amount), 0);

    res.json({
      rewards: result.rows,
      total_unclaimed: totalUnclaimed.toFixed(8),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch rewards' });
  }
});

// POST claim rewards (triggers on-chain distribution)
router.post('/claim/:address', async (req, res) => {
  const { address } = req.params;
  if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
    return res.status(400).json({ error: 'Invalid address' });
  }

  const client = await pool.connect();
  try {
    // Get unclaimed rewards
    const unclaimedResult = await client.query(
      `SELECT * FROM rewards WHERE worker_address=$1 AND claimed=FALSE`,
      [address.toLowerCase()]
    );

    if (unclaimedResult.rows.length === 0) {
      return res.status(400).json({ error: 'No unclaimed rewards' });
    }

    const totalAmount = unclaimedResult.rows
      .reduce((sum, r) => sum + parseFloat(r.amount), 0);

    // --- On-chain reward distribution ---
    let txHash = null;
    if (process.env.PRIVATE_KEY && process.env.PRIVATE_KEY !== 'your_wallet_private_key_here' && process.env.CONTRACT_ADDRESS) {
      try {
        const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
        const signer = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
        const contractABI = [
          'function distributeReward(address worker, uint256 amount) external',
        ];
        const contract = new ethers.Contract(process.env.CONTRACT_ADDRESS, contractABI, signer);
        const amountWei = ethers.parseEther(totalAmount.toFixed(8));
        const tx = await contract.distributeReward(address, amountWei);
        await tx.wait();
        txHash = tx.hash;
      } catch (chainErr) {
        console.error('On-chain distribution failed:', chainErr.message);
        return res.status(500).json({ error: 'On-chain claim failed: ' + chainErr.message });
      }
    } else {
      // Simulation mode: just mark as claimed
      txHash = 'simulation_' + Date.now();
    }

    // Mark rewards as claimed
    await client.query(
      `UPDATE rewards SET claimed=TRUE WHERE worker_address=$1 AND claimed=FALSE`,
      [address.toLowerCase()]
    );

    res.json({
      success: true,
      amount_claimed: totalAmount.toFixed(8),
      tx_hash: txHash,
      simulation: !process.env.CONTRACT_ADDRESS || process.env.PRIVATE_KEY === 'your_wallet_private_key_here',
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Claim failed' });
  } finally {
    client.release();
  }
});

// GET leaderboard
router.get('/leaderboard/top', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT worker_address,
             COUNT(*) as total_pings,
             SUM(amount) as total_earned
      FROM rewards
      GROUP BY worker_address
      ORDER BY total_earned DESC
      LIMIT 10
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

module.exports = router;
