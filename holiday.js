const goal = 25;
const celebration = 45000;
let publish = () => {};
export function listenTree(callback) { publish = callback; }

function packet(row) {
  return { type:'holiday-tree', round:row.round_no, count:row.ornaments, goal,
    finished:Number(row.finished_ms), duration:celebration, now:Date.now() };
}

export async function readTree(pool) {
  const result = await pool.query('SELECT * FROM holiday_tree WHERE id=1');
  return packet(result.rows[0]);
}

// A contribution spends a particular fish, not an amount supplied by the client.
// Both mutations commit together. The receipt allows a retry after a lost response.
export async function donate(pool, playerId, { saleId, at, revision, round }) {
  const db = await pool.connect();
  let changed;
  try {
    await db.query('BEGIN');
    const tree = (await db.query('SELECT * FROM holiday_tree WHERE id=1 FOR UPDATE')).rows[0];
    const receipt = (await db.query(
      'SELECT caught_ms,revision FROM holiday_offerings WHERE player_id=$1 AND sale_id=$2',
      [playerId,saleId])).rows[0];
    if (receipt && Number(receipt.caught_ms)===at && Number(receipt.revision)===revision+1) {
      await db.query('COMMIT');
      return { revision:revision+1, tree:packet(tree) };
    }
    const now=Date.now();
    const complete=Number(tree.finished_ms);
    const next=tree.round_no+(complete?1:0);
    if ((complete && now<complete+celebration) || round!==next) {
      await db.query('ROLLBACK');
      return { error:'Раунд сменился. Открой ёлку заново.', tree:packet(tree) };
    }
    const profile=(await db.query('SELECT revision,state FROM player_profiles WHERE player_id=$1 FOR UPDATE',[playerId])).rows[0];
    const fish=profile?.state?.market?.unsold;
    const index=Array.isArray(fish)?fish.findIndex(f=>f?.saleId===saleId && f.at===at && f.massKg>0):-1;
    if (receipt || index<0 || Number(profile.revision)!==revision) {
      await db.query('ROLLBACK');
      return { error:'Улов изменился. Обнови профиль и попробуй снова.' };
    }
    fish.splice(index,1);
    await db.query('UPDATE player_profiles SET state=$2,revision=revision+1,updated_at=now() WHERE player_id=$1',[playerId,profile.state]);
    await db.query('INSERT INTO holiday_offerings(player_id,sale_id,caught_ms,revision) VALUES($1,$2,$3,$4)',[playerId,saleId,at,revision+1]);
    const count=complete?1:tree.ornaments+1;
    changed=(await db.query('UPDATE holiday_tree SET round_no=$1,ornaments=$2,finished_ms=$3 WHERE id=1 RETURNING *',
      [next,count,count===goal?now:0])).rows[0];
    await db.query('COMMIT');
  } catch(error) {
    await db.query('ROLLBACK');
    throw error;
  } finally { db.release(); }
  const tree=packet(changed);
  publish(tree);
  return { revision:revision+1, tree };
}
