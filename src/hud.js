import { CONFIG } from './config.js';
import { battingStats } from './game.js';
import { percent } from './units.js';

const RESULT_TEXT = { homer: 'Home run!', inPlay: 'In play. Out', foul: 'Foul. Out', miss: 'Swing and a miss', take: 'No swing', check: 'Check swing' };
const PRACTICE_TEXT = { ...RESULT_TEXT, inPlay: 'In play', foul: 'Foul' };
const MODE_TEXT = { timing: 'Timing', aim: 'Aim + timing' };
const DIFFICULTY_TEXT = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
const MISS_TEXT = { under: 'Swung under it', over: 'Swung over it', end: 'Off the end of the bat', hands: 'In on the hands' };

const SWIPE = 40; // pixels

// getBest(mode, difficulty, park) -> {homers, longestFt}
export function createHud(root, getBest, units, parks) {
  const el = (id) => root.getElementById(id);
  let best = { homers: 0, longestFt: 0 };
  let park = parks[0];
  let parkChanged = () => {};

  const chosen = (name) => root.querySelector(`input[name="${name}"]:checked`).value;

  function showBest() {
    const { homers, longestFt } = getBest(chosen('mode'), chosen('difficulty'), park.id);
    el('menu-best').textContent = homers
      ? `Your best here: ${homers} ${homers === 1 ? 'homer' : 'homers'}, longest ${units.distance(longestFt)}`
      : 'No best score here yet';
  }
  el('menu').addEventListener('change', showBest);

  // ---- Stadium picker ----

  const picking = () => !el('parks').hidden;
  const dots = parks.map(() => el('park-dots').appendChild(root.createElement('span')));

  function showPark() {
    const { name, localName, fence } = park;
    const [line, centre] = [fence.lineFt, fence.centreFt].map(units.length);
    el('park-name').textContent = name;
    el('park-local-name').textContent = localName;
    el('park-local-name').lang = park.language ?? 'zh-Hant';
    el('park-size').textContent = `${line} · ${centre} · ${line} ${units.lengthName}`;
    el('menu-park').textContent = name;
    dots.forEach((dot, i) => dot.classList.toggle('on', parks[i] === park));
  }
  showPark();

  function step(by) {
    park = parks[(parks.indexOf(park) + by + parks.length) % parks.length];
    showPark();
    parkChanged(park);
  }

  function choosePark() {
    el('parks').hidden = true;
    showBest();
    el('menu').hidden = false;
  }

  el('park-before').addEventListener('click', () => step(-1));
  el('park-after').addEventListener('click', () => step(1));
  el('park-choose').addEventListener('click', choosePark);
  root.addEventListener('keydown', (event) => {
    if (!picking()) return;
    if (event.code === 'ArrowLeft') step(-1);
    else if (event.code === 'ArrowRight') step(1);
    else if (event.code === 'Enter' && !event.repeat && !event.target.closest?.('button')) choosePark();
  });
  let swipe = null;
  root.addEventListener('pointerdown', (event) => {
    swipe = picking() && event.isPrimary ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
  });
  root.addEventListener('pointerup', (event) => {
    if (!swipe || swipe.id !== event.pointerId) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = null;
    // Dragging the park to the left brings in the next one.
    if (picking() && Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) step(-Math.sign(dx));
  });
  root.addEventListener('pointercancel', () => {
    swipe = null;
  });

  return {
    // fn(practice)
    onStart(fn) {
      for (const id of ['start', 'practice']) {
        el(id).addEventListener('click', () => {
          el(id).blur();
          fn(id === 'practice');
        });
      }
    },
    choices: () => ({ mode: chosen('mode'), difficulty: chosen('difficulty'), bats: chosen('bats'), throws: chosen('throws') }),

    // The player is ready before the physics is.
    showWaiting(on) {
      el('start').textContent = on ? 'Loading…' : 'Play ball';
      el('start').disabled = el('practice').disabled = el('change-park').disabled = on;
    },

    chosenPark: () => park,
    picking,
    onPark(fn) {
      parkChanged = fn;
    },
    onChangePark(fn) {
      el('change-park').addEventListener('click', () => {
        el('change-park').blur();
        fn();
      });
    },
    showParks() {
      el('loading').hidden = true;
      el('menu').hidden = true;
      el('hud').hidden = true;
      el('parks').hidden = false;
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

    onEndPractice(fn) {
      el('end-practice').addEventListener('click', () => {
        el('end-practice').blur();
        fn();
      });
    },

    resetMenu() {
      showBest();
      el('hud').hidden = true;
      el('menu-title').textContent = 'Home Run Derby';
      el('start').textContent = 'Play ball';
      el('menu-text').textContent = `Hit as many out as you can. Any swing that isn't a homer is an out, and you get ${CONFIG.outsPerRound}.`;
      el('practice-text').hidden = false;
    },
    showMenu() {
      el('menu').hidden = false;
    },

    startRound(round) {
      el('menu').hidden = true;
      el('hud').hidden = false;
      for (const node of root.querySelectorAll('.derby-only')) node.hidden = round.practice;
      for (const node of root.querySelectorAll('.practice-only')) node.hidden = !round.practice;
      el('restart').textContent = round.practice ? 'Restart practice' : 'Restart round';
      el('hud').classList.toggle('practice', round.practice);
      el('practice-text').hidden = true; // the menu shows a summary next
      best = getBest(round.mode, round.difficulty, round.park);
      el('mode-label').textContent = `${round.practice ? 'Practice, ' : ''}${MODE_TEXT[round.mode]}, ${DIFFICULTY_TEXT[round.difficulty]}`;
      this.update(round);
      this.clearPitch();
    },

    update(round) {
      el('homers').textContent = round.homers;
      el('outs').textContent = `${round.outs}/${CONFIG.outsPerRound}`;
      const { swings, contactRate, averageExitMph } = battingStats(round);
      el('swings').textContent = swings;
      el('contact-rate').textContent = percent(contactRate);
      el('average-exit').textContent = averageExitMph === null ? '–' : units.speed(averageExitMph);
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

    showResult(result, swingInfo, practice) {
      let text = (practice ? PRACTICE_TEXT : RESULT_TEXT)[result.kind];
      if (result.kind === 'miss') {
        const { mistimed, missed, stoppedAt } = swingInfo;
        if (stoppedAt !== null) text = 'Went too far';
        else if (mistimed) text = `Too ${mistimed}`;
        else if (missed) text = MISS_TEXT[missed];
      }
      el('result').textContent = text;
      el('result').className = result.kind;
      if (result.distanceFt !== undefined) el('distance').textContent = units.distance(result.distanceFt);
    },

    showNewBest() {
      this.clearPitch();
      el('result').textContent = 'New best!';
      el('result').className = 'homer';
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

    // Call resetMenu first.
    showPracticeSummary(round) {
      const { swings, contactRate, averageExitMph } = battingStats(round);
      const text = [swings
        ? `${swings} ${swings === 1 ? 'swing' : 'swings'}, ${percent(contactRate)} contact.`
        : 'No swings this time.'];
      if (averageExitMph !== null) text.push(`Average exit velocity ${units.speed(averageExitMph)}.`);
      if (round.longestFt) text.push(`Longest hit ${units.distance(round.longestFt)}.`);
      el('practice-text').hidden = true;
      el('menu-title').textContent = 'Practice over';
      el('menu-text').textContent = text.join(' ');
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
      el('loading').hidden = true;
      el('parks').hidden = true;
      el('menu').hidden = true;
      el('error-text').textContent = message;
      el('error').hidden = false;
    },
  };
}
