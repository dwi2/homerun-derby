import { Vector3 } from 'three';

// The slope at each key of a smooth curve through all of them. It carries speed
// through a key, never overshoots one, and stays still between two the same
// (Fritsch and Butland's monotone cubic).
function slopes(times, values) {
  const steps = values.slice(1).map((value, i) => (value - values[i]) / (times[i + 1] - times[i]));
  return values.map((_, i) => {
    const before = steps[i - 1];
    const after = steps[i];
    if (before === undefined || after === undefined || before * after <= 0) return 0;
    const h0 = times[i] - times[i - 1];
    const h1 = times[i + 1] - times[i];
    return (3 * (h0 + h1)) / ((2 * h1 + h0) / before + (h1 + 2 * h0) / after);
  });
}

function curve(times, values) {
  const slope = slopes(times, values);
  return (i, f) => {
    if (f === 0) return values[i];
    if (f === 1) return values[i + 1];
    const g = 1 - f;
    return values[i] * g * g * (1 + 2 * f) + values[i + 1] * f * f * (3 - 2 * f)
      + (times[i + 1] - times[i]) * f * g * (slope[i] * g - slope[i + 1] * f);
  };
}

// keys: [time, pose], sorted by time. Every pose has the same numbers and vectors.
// Returns the pose at any time, staying at the first before it and the last after it.
export function blendThrough(keys) {
  const times = keys.map(([time]) => time);
  const curves = Object.entries(keys[0][1]).map(([name, value]) => [
    name,
    value.isVector3
      ? ['x', 'y', 'z'].map((axis) => curve(times, keys.map(([, pose]) => pose[name][axis])))
      : curve(times, keys.map(([, pose]) => pose[name])),
  ]);
  return (time) => {
    const t = Math.min(times.at(-1), Math.max(times[0], time));
    let i = 0;
    while (i < times.length - 2 && t > times[i + 1]) i++;
    const f = (t - times[i]) / (times[i + 1] - times[i]);
    return Object.fromEntries(curves.map(([name, at]) => [
      name, Array.isArray(at) ? new Vector3(...at.map((axis) => axis(i, f))) : at(i, f),
    ]));
  };
}
