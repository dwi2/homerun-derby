import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyResult, createRound } from '../src/rules/game.js';
import { boardFor } from '../src/ui/board.js';
import { TEXT } from '../src/ui/text.js';
import { unitsFor } from '@baseball/shared/ui/units.js';

const board = (round) => boardFor(round, unitsFor('en-US'), TEXT.en.board);
const homer = { kind: 'homer', distanceFt: 420.4, hit: { exitVelocityMph: 105 } };

test('the big screen starts at nothing', () => {
  assert.deepEqual(board(), { title: 'HOME RUN DERBY', cells: [['HOMERS', 0], ['OUTS', 0], ['LONGEST (ft)', 0]] });
});

test('it counts homers and outs in a round', () => {
  const round = [homer, { kind: 'miss' }, { kind: 'miss' }].reduce(applyResult, createRound('aim', 'hard', 'derby'));
  assert.deepEqual(board(round).cells, [['HOMERS', 1], ['OUTS', 2], ['LONGEST (ft)', 420]]);
});

test('in practice it shows swings and contact instead', () => {
  const round = [homer, { kind: 'miss' }].reduce(applyResult, createRound('aim', 'hard', 'derby', true));
  assert.deepEqual(board(round).cells, [['SWINGS', 2], ['CONTACT', '50%'], ['LONGEST (ft)', 420]]);
});
