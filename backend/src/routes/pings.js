const express = require('express');
const pool = require('../db/pool');

const router = express.Router();

// Anti-spam: track recent pings per worker per site
const recentPings = new Map(); // key: `${walletAddress}:${websiteId}`, value: timestamp

const COOLDOWN_MS = 30 * 1000; // 30 second cooldown per worker per site

// POST submit ping result
router.post('/submit', async (req, res) => {
  const { website_id, worker_address, status, response_time_ms, status_code } = req.body;

  if (!website_id || !worker_address || !status) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  if (!['up', 'down'].includes(status)) {
    return res.status(400).json({ error: 'Status must be "up" or "down"' });
  }

  // Validate worker address format (basic ETH address check)
  if (!/^0x[a-fA-F0-9]{40}$/.test(worker_address)) {
    return res.status(400).json({ error: 'Invalid wallet address' });
  }

  // Anti-spam cooldown check
  const spamKey = `${worker_address.toLowerCase()}:${website_id}`;
  const lastPing = recentPings.get(spamKey);
  if (lastPing && Date.now() - lastPing < COOLDOWN_MS) {
    const remaining = Math.ceil((COOLDOWN_MS - (Date.now() - lastPing)) / 1000);
    return res.status(429).json({ error: `Cooldown active. Wait ${remaining}s before pinging this site again.` });
  }
  recentPings.set(spamKey, Date.now());

  // Validate response time is reasonable
  if (response_time_ms !== undefined && (response_time_ms < 0 || response_time_ms > 60000)) {
    return res.status(400).json({ error: 'Implausible response time' });
  }

  const client = await pool.connect();
  try {
    // Verify website exists and has ETH balance
    const siteResult = await pool.query(
      'SELECT * FROM websites WHERE id=$1',
      [website_id]
    );
    if (siteResult.rows.length === 0) {
      return res.status(404).json({ error: 'Website not found' });
    }

    const site = siteResult.rows[0];

    // Record the ping
    const pingResult = await client.query(
      `INSERT INTO pings (website_id, worker_address, status, response_time_ms, status_code)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [website_id, worker_address.toLowerCase(), status, response_time_ms || null, status_code || null]
    );
    const ping = pingResult.rows[0];

    // --- Majority-vote validation ---
    // Get last 5 pings for this site from different workers
    const recentResult = await client.query(`
      SELECT DISTINCT ON (worker_address) worker_address, status, pinged_at
      FROM pings
      WHERE website_id = $1 AND pinged_at > NOW() - INTERVAL '5 minutes'
      ORDER BY worker_address, pinged_at DESC
      LIMIT 10
    `, [website_id]);

    const recentStatuses = recentResult.rows;
    const upCount = recentStatuses.filter(r => r.status === 'up').length;
    const downCount = recentStatuses.filter(r => r.status === 'down').length;
    const total = recentStatuses.length;

    let validatedStatus = status; // default to submitted
    if (total >= 2) {
      validatedStatus = upCount > downCount ? 'up' : 'down';
    }

    // Update website status and uptime
    const allPings = await client.query(
      'SELECT status FROM pings WHERE website_id=$1',
      [website_id]
    );
    const totalPings = allPings.rows.length;
    const upPings = allPings.rows.filter(r => r.status === 'up').length;
    const uptimePct = totalPings > 0 ? ((upPings / totalPings) * 100).toFixed(2) : 100;

    await client.query(
      `UPDATE websites SET status=$1, uptime_percent=$2, last_checked_at=NOW() WHERE id=$3`,
      [validatedStatus, uptimePct, website_id]
    );

    // Award reward if site has balance
    let reward = null;
    if (site.eth_balance > 0 && parseFloat(site.eth_balance) >= parseFloat(site.reward_per_ping)) {
      await client.query(
        `UPDATE websites SET eth_balance = eth_balance - $1 WHERE id=$2`,
        [site.reward_per_ping, website_id]
      );
      const rewardResult = await client.query(
        `INSERT INTO rewards (worker_address, website_id, amount, ping_id)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [worker_address.toLowerCase(), website_id, site.reward_per_ping, ping.id]
      );
      reward = rewardResult.rows[0];
    }

    res.json({
      success: true,
      ping,
      reward,
      validated_status: validatedStatus,
      uptime_percent: uptimePct,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to record ping' });
  } finally {
    client.release();
  }
});

module.exports = router;
