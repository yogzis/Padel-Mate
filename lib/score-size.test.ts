import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateSafeScoreSize,
  normalizeScoreSizePercent,
  renderScoreFontPx,
} from './score-size';

test('score size defaults to 100% and clamps persisted or user values', () => {
  assert.equal(normalizeScoreSizePercent(null), 100);
  assert.equal(normalizeScoreSizePercent(''), 100);
  assert.equal(normalizeScoreSizePercent('not a number'), 100);
  assert.equal(normalizeScoreSizePercent('145.6'), 146);
  assert.equal(normalizeScoreSizePercent(-5), 75);
  assert.equal(normalizeScoreSizePercent(250), 200);
});

test('height-limited portrait score leaves a margin before other rows', () => {
  const size = calculateSafeScoreSize({
    baseFontPx: 100,
    numberCellHeightPx: 160,
    teamContentWidthPx: 380,
    widestLabelEm: 1.5,
  });
  assert.equal(size.safeFontPx, 142);
  assert.equal(size.maxPercent, 142);
  assert.equal(renderScoreFontPx(100, size.safeFontPx, 200), 142);
});

test('width-limited landscape score accounts for longest label and side padding', () => {
  const size = calculateSafeScoreSize({
    baseFontPx: 90,
    numberCellHeightPx: 250,
    teamContentWidthPx: 180,
    widestLabelEm: 1.5,
  });
  assert.equal(size.safeFontPx, 104);
  assert.equal(size.maxPercent, 115);
  assert.equal(renderScoreFontPx(90, size.safeFontPx, 100), 90);
});

test('large layouts can reach 200 percent, but tiny layouts still fit safely', () => {
  const large = calculateSafeScoreSize({
    baseFontPx: 100,
    numberCellHeightPx: 300,
    teamContentWidthPx: 550,
    widestLabelEm: 1.3,
  });
  assert.equal(large.maxPercent, 200);
  assert.equal(large.safeFontPx, 200);

  const tiny = calculateSafeScoreSize({
    baseFontPx: 100,
    numberCellHeightPx: 45,
    teamContentWidthPx: 35,
    widestLabelEm: 1.5,
  });
  assert.equal(tiny.maxPercent, 75);
  assert.ok(renderScoreFontPx(100, tiny.safeFontPx, 100) <= tiny.safeFontPx);
  assert.ok(tiny.safeFontPx < 75);

  const noSpace = calculateSafeScoreSize({
    baseFontPx: 100,
    numberCellHeightPx: -12,
    teamContentWidthPx: 0,
    widestLabelEm: 1.5,
  });
  assert.equal(noSpace.safeFontPx, 1);
  assert.equal(noSpace.maxPercent, 75);
});

test('invalid measurement returns conservative default instead of NaN', () => {
  const size = calculateSafeScoreSize({
    baseFontPx: 90,
    numberCellHeightPx: NaN,
    teamContentWidthPx: 100,
    widestLabelEm: 1.5,
  });
  assert.deepEqual(size, { maxPercent: 100, safeFontPx: 90 });
});
