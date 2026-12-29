const KEY = 'homerun-derby-bests';
const NONE = { homers: 0, longestFt: 0 };

// backend: a function returning localStorage, because just reading that
// property throws in some privacy settings.
export function createStorage(backend) {
  const bests = load(backend);
  const id = (mode, difficulty) => `${mode}-${difficulty}`;

  function getBest(mode, difficulty) {
    const best = bests[id(mode, difficulty)];
    return Number.isFinite(best?.homers) && Number.isFinite(best?.longestFt) ? best : NONE;
  }

  return {
    getBest,

    // Returns true if the round is a new best.
    saveRound({ mode, difficulty, homers, longestFt }) {
      const best = getBest(mode, difficulty);
      const better = homers > best.homers || (homers === best.homers && longestFt > best.longestFt);
      if (!homers || !better) return false;
      bests[id(mode, difficulty)] = { homers, longestFt };
      try {
        backend().setItem(KEY, JSON.stringify(bests));
      } catch {
        // Storage is blocked or full. The best still counts until the page closes.
      }
      return true;
    },
  };
}

function load(backend) {
  try {
    const saved = JSON.parse(backend().getItem(KEY));
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
}
