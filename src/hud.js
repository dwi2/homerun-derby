import { CONFIG } from './config.js';

const RESULT_TEXT = { homer: 'Home run!', inPlay: 'In play. Out', foul: 'Foul. Out', miss: 'Swing and a miss', take: 'No swing' };
const MODE_TEXT = { timing: 'Timing', aim: 'Aim + timing' };
const DIFFICULTY_TEXT = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
const MISS_TEXT = { under: 'Swung under it', over: 'Swung over it', end: 'Off the end of the bat', hands: 'In on the hands' };

// getBest(mode, difficulty) -> {homers, longestFt}
export function createHud(root, getBest, units) {
  const el = (id) => root.getElementById(id);
  let best = { homers: 0, longestFt: 0 };

  const chosen = (name) => root.querySelector(`input[name="${name}"]:checked`).value;

  function showBest() {
    const { homers, longestFt } = getBest(chosen('mode'), chosen('difficulty'));
    el('menu-best').textContent = homers
      ? `Your best here: ${homers} ${homers === 1 ? 'homer' : 'homers'}, longest ${units.distance(longestFt)}`
      : 'No best score here yet';
  }
  el('menu').addEventListener('change', showBest);

  return {
    onStart(fn) {
      el('start').addEventListener('click', () => {
        el('start').blur();
        el('menu').hidden = true;
        el('hud').hidden = false;
        fn({ mode: chosen('mode'), difficulty: chosen('difficulty'), bats: chosen('bats'), throws: chosen('throws') });
      });
    },

    // The menu choices, so the players can switch sides as you pick.
    chosenBats: () => chosen('bats'),
    chosenThrows: () => chosen('throws'),

    onResume(fn) {
      el('resume').addEventListener('click', () => {
        el('resume').blur();
        fn();
      });
    },

    onRestart(fn) {
      el('restart').addEventListener('click', () => {
        el('restart').blur();
        fn();
      });
    },

    onPauseButton(fn) {
      el('pause-button').addEventListener('click', () => {
        el('pause-button').blur();
        fn();
      });
    },

    onSoundButton(fn) {
      for (const button of root.querySelectorAll('.sound')) {
        button.addEventListener('click', () => {
          button.blur();
          fn();
        });
      }
    },

    onStartOver(fn) {
      el('start-over').addEventListener('click', () => {
        el('start-over').blur();
        fn();
      });
    },

    showTitle() {
      showBest();
      el('hud').hidden = true;
      el('menu-title').textContent = 'Home Run Derby';
      el('start').textContent = 'Play ball';
      el('menu-text').textContent = `Hit as many out as you can. Any swing that isn't a homer is an out, and you get ${CONFIG.outsPerRound}.`;
      el('menu').hidden = false;
    },

    startRound(round) {
      best = getBest(round.mode, round.difficulty);
      el('mode-label').textContent = `${MODE_TEXT[round.mode]}, ${DIFFICULTY_TEXT[round.difficulty]}`;
      this.update(round);
      this.clearPitch();
    },

    update(round) {
      el('homers').textContent = round.homers;
      el('outs').textContent = `${round.outs}/${CONFIG.outsPerRound}`;
      el('longest').textContent = round.longestFt ? units.distance(round.longestFt) : '–';
      el('best').textContent = Math.max(best.homers, round.homers);
    },

    clearPitch() {
      el('result').textContent = '';
      el('result').className = '';
      el('readout').hidden = true;
    },

    showHit(hit) {
      el('exit-velocity').textContent = units.speed(hit.exitVelocityMph);
      el('launch-angle').textContent = `${Math.round(hit.launchAngleDeg)}°`;
      el('distance').textContent = '…';
      el('readout').hidden = false;
    },

    showResult(result, swingInfo) {
      let text = RESULT_TEXT[result.kind];
      if (result.kind === 'miss') {
        const { mistimed, missed } = swingInfo;
        if (mistimed) text = `Too ${mistimed}`;
        else if (missed) text = MISS_TEXT[missed];
      }
      el('result').textContent = text;
      el('result').className = result.kind;
      if (result.distanceFt !== undefined) el('distance').textContent = units.distance(result.distanceFt);
    },

    showSummary(round, isBest) {
      showBest();
      el('hud').hidden = true;
      el('menu-title').textContent = `${round.homers} ${round.homers === 1 ? 'homer' : 'homers'}`;
      const longest = round.homers
        ? `Longest ${units.distance(round.longestFt)}, ${units.distance(round.totalFt)} in total.`
        : 'None left the park this time.';
      el('menu-text').textContent = isBest ? `New best! ${longest}` : longest;
      el('start').textContent = 'Play again';
      el('menu').hidden = false;
    },

    showMuted(on) {
      el('muted').hidden = !on;
      for (const button of root.querySelectorAll('.sound')) button.setAttribute('aria-pressed', String(!on));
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
