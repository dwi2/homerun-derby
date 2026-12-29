import { CONFIG } from './config.js';

const RESULT_TEXT = { homer: 'Home run!', inPlay: 'In play. Out', foul: 'Foul. Out', miss: 'Swing and a miss', take: 'No swing' };
const MODE_TEXT = { timing: 'Timing', aim: 'Aim + timing' };
const feet = (ft) => `${Math.round(ft)} ft`;

export function createHud(root) {
  const el = (id) => root.getElementById(id);
  let best = { homers: 0, longestFt: 0 };

  function showBests(bests) {
    for (const mode of ['timing', 'aim']) {
      const { homers, longestFt } = bests[mode];
      el(`best-${mode}`).textContent = homers ? `Best: ${homers} homers, longest ${feet(longestFt)}` : '';
    }
  }

  return {
    onStart(fn) {
      el('start').addEventListener('click', () => {
        const mode = root.querySelector('input[name="mode"]:checked').value;
        el('start').blur();
        el('menu').hidden = true;
        el('hud').hidden = false;
        fn(mode);
      });
    },

    onResume(fn) {
      el('resume').addEventListener('click', () => {
        el('resume').blur();
        fn();
      });
    },

    showTitle(bests) {
      showBests(bests);
      el('menu-text').textContent = `Hit as many out as you can. Any swing that isn't a homer is an out, and you get ${CONFIG.outsPerRound}.`;
      el('menu').hidden = false;
    },

    startRound(round, modeBest) {
      best = modeBest;
      el('mode-label').textContent = MODE_TEXT[round.mode];
      this.update(round);
      this.clearPitch();
    },

    update(round) {
      el('homers').textContent = round.homers;
      el('outs').textContent = `${round.outs}/${CONFIG.outsPerRound}`;
      el('longest').textContent = round.longestFt ? feet(round.longestFt) : '–';
      el('best').textContent = Math.max(best.homers, round.homers);
    },

    clearPitch() {
      el('result').textContent = '';
      el('result').className = '';
      el('readout').hidden = true;
    },

    showHit(hit) {
      el('exit-velocity').textContent = `${Math.round(hit.exitVelocityMph)} mph`;
      el('launch-angle').textContent = `${Math.round(hit.launchAngleDeg)}°`;
      el('distance').textContent = '…';
      el('readout').hidden = false;
    },

    // timingError: seconds late (negative is early), or null without a swing.
    showResult(result, timingError) {
      let text = RESULT_TEXT[result.kind];
      if (result.kind === 'miss' && Math.abs(timingError) > CONFIG.contact.window) {
        text = timingError < 0 ? 'Too early' : 'Too late';
      }
      el('result').textContent = text;
      el('result').className = result.kind;
      if (result.distanceFt !== undefined) el('distance').textContent = feet(result.distanceFt);
    },

    showSummary(round, isBest, bests) {
      showBests(bests);
      el('hud').hidden = true;
      el('menu-title').textContent = `${round.homers} ${round.homers === 1 ? 'homer' : 'homers'}`;
      const longest = round.homers
        ? `Longest ${feet(round.longestFt)}, ${feet(round.totalFt)} in total.`
        : 'None left the park this time.';
      el('menu-text').textContent = isBest ? `New best! ${longest}` : longest;
      el('start').textContent = 'Play again';
      el('menu').hidden = false;
    },

    showPause(on) {
      el('pause').hidden = !on;
    },

    showError(message) {
      el('menu').hidden = true;
      el('error-text').textContent = message;
      el('error').hidden = false;
    },
  };
}
