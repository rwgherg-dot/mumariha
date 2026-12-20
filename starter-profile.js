// Server-owned initial progress. Keep in sync with createFreshProfile on the client.
const STARTER = {
  "collection": {
    "owned": [],
    "equipped": [
      0,
      0,
      0
    ],
    "lastGift": 0
  },
  "settings": {
    "volume": 0.6,
    "sensitivity": 1
  },
  "catches": [],
  "species": {},
  "fishCount": 0,
  "totalWeight": 0,
  "rewardCredits": 0,
  "market": {
    "mapUntil": 0,
    "cash": 0,
    "unsold": [],
    "owned": [],
    "tipupCounts": {
      "base-tipup": 1
    },
    "bait": "bloodworm",
    "equipped": {
      "rod": "U1",
      "reel": "reel-0",
      "sinker": "sinker-0",
      "nod": "lavsan-soft",
      "line": "mono-010",
      "hook": "hook-16",
      "leader": "leader-none",
      "lure": "drop",
      "tipup": "base-tipup"
    },
    "supplies": {
      "bloodworm": 14,
      "worm": 9,
      "minnow": 6,
      "feed": 4,
      "maggot": 0,
      "dough": 0,
      "larva": 0,
      "fish-cut": 0,
      "shrimp": 0,
      "corn": 0
    }
  }
};

export function starterProfile(){return structuredClone(STARTER);}

export async function ensureProfile(pool,playerId){
  await pool.query('INSERT INTO player_profiles (player_id, revision, state) VALUES ($1, 1, $2) ON CONFLICT (player_id) DO NOTHING',[playerId,starterProfile()]);
}
