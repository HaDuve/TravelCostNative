/**
 * The ticks of a value axis: 0 and a few round numbers (1, 2, 2.5 or 5 times
 * a power of ten apart), the last one at or above `max`.
 */
export function axisTicks(max: number, targetIntervals = 3): number[] {
  if (!Number.isFinite(max) || max <= 0) return [0, 1];

  const roughStep = max / Math.max(1, targetIntervals);
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const residual = roughStep / magnitude;
  // 2.5 only where the tick stays a whole number (25, 250, ...)
  const allowsHalfStep = magnitude >= 10;
  const niceResidual =
    residual <= 1
      ? 1
      : residual <= 2
        ? 2
        : residual <= 2.5 && allowsHalfStep
          ? 2.5
          : residual <= 5
            ? 5
            : 10;
  const step = niceResidual * magnitude;

  const ticks: number[] = [];
  // rounding: 3 * 0.1 is 0.30000000000000004
  const digits = Math.max(0, -Math.floor(Math.log10(step)) + 1);
  for (let value = 0; value < max + step; value += step) {
    ticks.push(Number(value.toFixed(digits)));
    if (value >= max) break;
  }
  return ticks;
}
