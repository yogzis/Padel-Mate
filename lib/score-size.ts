/** Score font preference is device-local, never part of match scoring state. */
export const SCORE_SIZE_STORAGE_KEY = 'padel-mate-score-size-percent';
export const SCORE_SIZE_DEFAULT_PERCENT = 100;
export const SCORE_SIZE_MIN_PERCENT = 75;
export const SCORE_SIZE_MAX_PERCENT = 200;

export function normalizeScoreSizePercent(value: unknown): number {
  const numeric = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (!Number.isFinite(numeric)) return SCORE_SIZE_DEFAULT_PERCENT;
  return Math.round(Math.min(SCORE_SIZE_MAX_PERCENT, Math.max(SCORE_SIZE_MIN_PERCENT, numeric)));
}

/**
 * The number occupies its own minmax(0, 1fr) grid track. Account for breathing
 * room in both axes so even the largest number stays clear of names, game
 * badges, and the central set-score bar. Values are measured on this device.
 */
export function calculateSafeScoreSize(options: {
  baseFontPx: number;
  numberCellHeightPx: number;
  teamContentWidthPx: number;
  widestLabelEm: number;
}): { maxPercent: number; safeFontPx: number } {
  const { baseFontPx, numberCellHeightPx, teamContentWidthPx, widestLabelEm } = options;
  if (!Number.isFinite(baseFontPx) || baseFontPx <= 0
    || !Number.isFinite(widestLabelEm) || widestLabelEm <= 0
    || !Number.isFinite(numberCellHeightPx) || !Number.isFinite(teamContentWidthPx)) {
    return { maxPercent: SCORE_SIZE_DEFAULT_PERCENT, safeFontPx: Math.max(1, baseFontPx || 1) };
  }

  const safeFontPx = Math.max(1, Math.min(
    baseFontPx * SCORE_SIZE_MAX_PERCENT / 100,
    Math.max(1, numberCellHeightPx - 18),
    Math.max(1, (teamContentWidthPx - 24) / widestLabelEm),
  ));

  return {
    maxPercent: Math.max(
      SCORE_SIZE_MIN_PERCENT,
      Math.min(SCORE_SIZE_MAX_PERCENT, Math.floor(safeFontPx / baseFontPx * 100)),
    ),
    safeFontPx,
  };
}

export function renderScoreFontPx(baseFontPx: number, safeFontPx: number, requestedPercent: number): number {
  return Math.max(1, Math.min(safeFontPx, baseFontPx * normalizeScoreSizePercent(requestedPercent) / 100));
}
