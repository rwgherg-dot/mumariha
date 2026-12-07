// Serialize record changes and prize payments across all server instances.
export async function settleRewards(client) {
  await client.query('SELECT pg_advisory_xact_lock($1)', [194738120]);
  const grants = await client.query(`SELECT grant_key, player_id, amount FROM account_credit_grants
    WHERE applied_at IS NULL FOR UPDATE`);
  for (const grant of grants.rows) {
    const updated = await client.query(`UPDATE player_profiles
      SET state = jsonb_set(jsonb_set(state, '{market,cash}',
            to_jsonb(COALESCE((state #>> '{market,cash}')::numeric, 0) + $2::numeric), true),
            '{rewardCredits}', to_jsonb(COALESCE((state->>'rewardCredits')::numeric, 0) + $2::numeric), true),
          revision = revision + 1, updated_at = now()
      WHERE player_id = $1 AND jsonb_typeof(state->'market') = 'object'
      RETURNING player_id`, [grant.player_id, grant.amount]);
    if (updated.rows.length) {
      await client.query('UPDATE account_credit_grants SET applied_at = now() WHERE grant_key = $1', [grant.grant_key]);
    }
  }
  const winners = await client.query(`SELECT l.species_id, l.catch_id, c.player_id
    FROM weekly_leaders l JOIN catches c ON c.id = l.catch_id
    WHERE l.started_at <= now() - interval '7 days' FOR UPDATE OF l`);
  for (const winner of winners.rows) {
    const inserted = await client.query(`INSERT INTO weekly_record_rewards (species_id, catch_id, player_id)
      VALUES ($1, $2, $3) ON CONFLICT (catch_id) DO NOTHING RETURNING id`,
      [winner.species_id, winner.catch_id, winner.player_id]);
    if (inserted.rows.length) {
      const updated = await client.query(`UPDATE player_profiles
        SET state = jsonb_set(jsonb_set(state, '{market,cash}', to_jsonb(COALESCE((state #>> '{market,cash}')::numeric, 0) + 1000), true), '{rewardCredits}', to_jsonb(COALESCE((state->>'rewardCredits')::numeric, 0) + 1000), true),
            revision = revision + 1, updated_at = now()
        WHERE player_id = $1 AND jsonb_typeof(state->'market') = 'object' RETURNING player_id`, [winner.player_id]);
      if (!updated.rows.length) {
        await client.query('DELETE FROM weekly_record_rewards WHERE id = $1', [inserted.rows[0].id]);
        continue;
      }
    }
    await client.query('UPDATE weekly_leaders SET catch_id = NULL, cycle_started_at = now() WHERE species_id = $1', [winner.species_id]);
  }
}

export async function recordCatch(pool, playerId, fish) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await settleRewards(client);
    const added = await client.query(`INSERT INTO catches (player_id, species_id, species_name, weight_kg, tackle, bait, method, client_event_id)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (player_id, client_event_id) DO NOTHING RETURNING id, weight_kg`,
      [playerId, fish.speciesId, fish.speciesName, fish.weightKg, fish.tackle, fish.bait, fish.method, fish.eventId]);
    if (added.rows.length) {
      await client.query(`INSERT INTO weekly_leaders (species_id, catch_id, started_at, cycle_started_at)
        VALUES ($1, $2, now(), now()) ON CONFLICT (species_id) DO UPDATE
        SET catch_id = EXCLUDED.catch_id, started_at = now()
        WHERE weekly_leaders.catch_id IS NULL OR
          (SELECT weight_kg FROM catches WHERE id = weekly_leaders.catch_id) < $3`,
        [fish.speciesId, added.rows[0].id, fish.weightKg]);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

export async function checkRewards(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await settleRewards(client);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}
