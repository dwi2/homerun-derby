const KEY = 'homerun-derby-bests';
const NONE = { homers: 0, longestFt: 0 };

// backend: a function returning localStorage, because just reading that
// property throws in some privacy settings.
export function createStorage(backend) {
  const bests = load(backend);
  // The first stadium's names have no prefix, so scores from before there was a choice still count.
  const id = (mode, difficulty, park) => (park === 'derby' ? '' : `${park}-`) + `${mode}-${difficulty}`;

  function getBest(mode, difficulty, park = 'derby') {
    const best = bests[id(mode, difficulty, park)];
    return Number.isFinite(best?.homers) && Number.isFinite(best?.longestFt) ? best : NONE;
  }

  return {
    getBest,

    // Returns true if the round is a new best.
    saveRound({ mode, difficulty, park = 'derby', homers, longestFt }) {
      const best = getBest(mode, difficulty, park);
      const better = homers > best.homers || (homers === best.homers && longestFt > best.longestFt);
      if (!homers || !better) return false;
      bests[id(mode, difficulty, park)] = { homers, longestFt };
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
