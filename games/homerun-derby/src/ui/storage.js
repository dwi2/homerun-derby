const KEY = 'homerun-derby-bests';
const UNLOCKED = 'homerun-derby-unlocked';
const NONE = { homers: 0, longestFt: 0 };

// backend: a function returning localStorage, because just reading that
// property throws in some privacy settings.
export function createStorage(backend) {
  const bests = load(backend, KEY) ?? {};
  const saved = load(backend, UNLOCKED);
  const unlocked = new Set(Array.isArray(saved) ? saved : []);
  // The first stadium's names have no prefix, so scores from before there was a choice still count.
  const id = (mode, difficulty, park) => (park === 'derby' ? '' : `${park}-`) + `${mode}-${difficulty}`;

  function getBest(mode, difficulty, park = 'derby') {
    const best = bests[id(mode, difficulty, park)];
    return Number.isFinite(best?.homers) && Number.isFinite(best?.longestFt) ? best : NONE;
  }

  // If storage is blocked or full, it still counts until the page closes.
  function save(key, value) {
    try {
      backend().setItem(key, JSON.stringify(value));
    } catch {
      // Nothing to do about it
    }
  }

  return {
    getBest,

    isUnlocked: (park) => unlocked.has(park),

    // Returns true if it was still locked.
    unlock(park) {
      if (unlocked.has(park)) return false;
      unlocked.add(park);
      save(UNLOCKED, [...unlocked]);
      return true;
    },

    // Returns true if the round is a new best.
    saveRound({ mode, difficulty, park = 'derby', homers, longestFt }) {
      const best = getBest(mode, difficulty, park);
      const better = homers > best.homers || (homers === best.homers && longestFt > best.longestFt);
      if (!homers || !better) return false;
      bests[id(mode, difficulty, park)] = { homers, longestFt };
      save(KEY, bests);
      return true;
    },
  };
}

// An object or a list, or null if there is nothing usable.
function load(backend, key) {
  try {
    const saved = JSON.parse(backend().getItem(key));
    return saved && typeof saved === 'object' ? saved : null;
  } catch {
    return null;
  }
}
