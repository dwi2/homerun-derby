import { CONFIG, FT } from '@baseball/shared/config.js';
import { OUTS_PER_ROUND } from '../config.js';
import { fenceDistance } from '@baseball/shared/parks/field.js';
import { battingStats } from '../rules/game.js';
import { percent } from '@baseball/shared/ui/units.js';

const SWIPE = 40; // pixels

// getBest(mode, difficulty, park) -> {homers, longestFt}
// firstParks: the stadiums to choose from, until addPark adds another.
export function createHud(root, getBest, units, firstParks, text, language) {
  const parks = [...firstParks];
  const el = (id) => root.getElementById(id);
  let best = { homers: 0, longestFt: 0 };
  let park = parks[0];
  let parkChanged = () => {};

  const chosen = (name) => root.querySelector(`input[name="${name}"]:checked`).value;

  // The slider's stops, from left to right
  const levels = Object.keys(CONFIG.difficulty);
  const chosenLevel = () => levels[el('difficulty').value];

  function showLevel() {
    const name = text.page[chosenLevel()];
    el('difficulty-name').textContent = name;
    el('difficulty').setAttribute('aria-valuetext', name);
  }

  function showBest() {
    const { homers, longestFt } = getBest(chosen('mode'), chosenLevel(), park.id);
    el('menu-best').textContent = homers ? text.bestHere(homers, units.distance(longestFt)) : text.noBest;
  }
  el('menu').addEventListener('input', () => {
    showLevel();
    showBest();
  });

  // ---- Stadium picker ----

  const picking = () => !el('parks').hidden;
  const addDot = () => el('park-dots').appendChild(root.createElement('span'));
  const dots = parks.map(addDot);
  const nameOf = (one) => one.names?.[language] ?? one.name;

  function showPark() {
    const { localName } = park;
    const name = nameOf(park);
    const [left, centre, right] = [-45, 0, 45].map((deg) => units.length(fenceDistance(park, deg) / FT));
    el('park-name').textContent = name;
    el('park-local-name').textContent = localName === name ? '' : localName;
    el('park-local-name').lang = park.language ?? 'zh-Hant';
    el('park-size').textContent = `${left} · ${centre} · ${right} ${units.lengthName}`;
    el('menu-park').textContent = name;
    dots.forEach((dot, i) => dot.classList.toggle('on', parks[i] === park));
  }
  showPark();

  function goTo(next) {
    park = next;
    showPark();
    parkChanged(park);
  }
  const step = (by) => goTo(parks[(parks.indexOf(park) + by + parks.length) % parks.length]);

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
    choices: () => ({ mode: chosen('mode'), difficulty: chosenLevel(), bats: chosen('bats'), throws: chosen('throws') }),

    // The player is ready before the physics is.
    showWaiting(on) {
      el('start').textContent = on ? text.page.loading : text.page.playBall;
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

    // A stadium the player has just unlocked.
    addPark(unlocked) {
      parks.push(unlocked);
      dots.push(addDot());
    },
    showUnlockBanner(unlocked) {
      el('unlock-banner').textContent = text.unlocked(nameOf(unlocked));
      el('unlock-banner').hidden = false;
    },
    // Congratulations, in place of the menu or the picker. Later brings that
    // back; onVisit should go to the picker, which will be on the new stadium.
    showUnlocked(unlocked, onVisit) {
      const under = ['menu', 'parks'].map(el).find((section) => !section.hidden);
      under.hidden = true;
      el('unlock-text').textContent = text.unlockedText(nameOf(unlocked));
      el('unlock-visit').textContent = text.visit(nameOf(unlocked));
      el('unlock-visit').onclick = () => {
        el('unlock').hidden = true;
        goTo(unlocked);
        onVisit();
      };
      el('unlock-later').onclick = () => {
        el('unlock').hidden = true;
        under.hidden = false;
      };
      el('unlock').hidden = false;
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
      showLevel();
      showBest();
      el('hud').hidden = true;
      el('menu-title').textContent = text.page.title;
      el('start').textContent = text.page.playBall;
      el('menu-text').textContent = text.intro(OUTS_PER_ROUND);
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
      el('restart').textContent = round.practice ? text.restartPractice : text.page.restartRound;
      el('hud').classList.toggle('practice', round.practice);
      el('practice-text').hidden = true; // the menu shows a summary next
      best = getBest(round.mode, round.difficulty, round.park);
      el('mode-label').textContent = text.list([...(round.practice ? ['practice'] : []), round.mode, round.difficulty].map((key) => text.page[key]));
      this.update(round);
      this.clearPitch();
    },

    update(round) {
      el('homers').textContent = round.homers;
      el('outs').textContent = `${round.outs}/${OUTS_PER_ROUND}`;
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
      el('readout').hidden = el('pitch-readout').hidden = el('unlock-banner').hidden = true;
    },

    showHit(hit) {
      el('exit-velocity').textContent = units.speed(hit.exitVelocityMph);
      el('launch-angle').textContent = `${Math.round(hit.launchAngleDeg)}°`;
      el('distance').textContent = '…';
      el('readout').hidden = false;
    },

    showResult(result, swingInfo, practice, pitch) {
      let message = (practice && text.practiceResults[result.kind]) || text.results[result.kind];
      if (result.kind === 'miss') {
        const { mistimed, missed, stoppedAt } = swingInfo;
        if (stoppedAt !== null) message = text.wentTooFar;
        else if (mistimed) message = text.mistimed[mistimed];
        else if (missed) message = text.missed[missed];
      }
      el('result').textContent = message;
      el('result').className = result.kind;
      // What it was, if the batter didn't hit it.
      if (['take', 'check', 'miss'].includes(result.kind)) {
        el('pitch-speed').textContent = units.speed(pitch.speedMph);
        el('pitch-type').textContent = text.pitches[pitch.type];
        el('pitch-readout').hidden = false;
      }
      if (result.distanceFt !== undefined) el('distance').textContent = units.distance(result.distanceFt);
    },

    showNewBest() {
      this.clearPitch();
      el('result').textContent = text.newBest;
      el('result').className = 'homer';
    },

    showSummary(round, isBest) {
      showBest();
      el('hud').hidden = true;
      el('menu-title').textContent = text.homers(round.homers);
      const longest = round.homers
        ? text.summary(units.distance(round.longestFt), units.distance(round.totalFt))
        : text.noHomers;
      el('menu-text').textContent = isBest ? text.sentences([text.newBest, longest]) : longest;
      el('start').textContent = text.playAgain;
      el('menu').hidden = false;
    },

    // Call resetMenu first.
    showPracticeSummary(round) {
      const { swings, contactRate, averageExitMph } = battingStats(round);
      el('practice-text').hidden = true;
      el('menu-title').textContent = text.practiceOver;
      el('menu-text').textContent = swings
        ? text.practiceSummary({
          swings,
          contact: percent(contactRate),
          exit: averageExitMph === null ? null : units.speed(averageExitMph),
          longest: round.longestFt ? units.distance(round.longestFt) : null,
        })
        : text.noSwings;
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
