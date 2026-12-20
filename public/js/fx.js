// Live weather -> strength (0..1) of each window effect. Pure: no DOM, so it is unit-tested.
const isRain = (c) => (c >= 61 && c <= 67) || (c >= 80 && c <= 82);
const isSnow = (c) => (c >= 71 && c <= 77) || c === 85 || c === 86;

export function fxFor({ code, isDay, humidity = 0 }) {
  const f = { rain: 0, fog: 0, snow: 0, sun: 0, night: isDay ? 0 : 1, storm: 0, cloud: 0 };
  if (code === 0) f.sun = isDay ? 1 : 0;
  else if (code <= 2) { f.sun = isDay ? 0.55 : 0; f.cloud = 0.3; }
  else if (code === 3) f.cloud = 1;
  else if (code === 45 || code === 48) { f.fog = 1; f.cloud = 0.5; }
  else if (code >= 51 && code <= 57) { f.rain = 0.45; f.cloud = 0.8; }
  else if (isRain(code)) { f.rain = [65, 67, 82].includes(code) ? 1 : 0.8; f.cloud = 1; }
  else if (isSnow(code)) { f.snow = 1; f.cloud = 0.7; }
  else if (code >= 95) { f.rain = 1; f.storm = 1; f.cloud = 1; }
  // Bihar winters: clear-ish sky but thick, humid haze.
  if (code <= 3 && humidity > 85) f.fog = Math.min(0.6, (humidity - 85) / 15 + 0.2);
  return f;
}

const PRESETS = {
  clear: { code: 0, isDay: true }, cloudy: { code: 3, isDay: true }, fog: { code: 45, isDay: true },
  rain: { code: 65, isDay: true }, drizzle: { code: 51, isDay: true }, storm: { code: 95, isDay: true },
  snow: { code: 73, isDay: true }, night: { code: 0, isDay: false }, fognight: { code: 45, isDay: false },
};
// ?fx=rain etc. for demos and testing; null if unknown.
export const fxPreset = (name) => (PRESETS[name] ? fxFor(PRESETS[name]) : null);

// When the weather is unknown: plain overcast glass, dark only if it is night in India (hour 0-23, IST).
export const neutralFx = (hourIST) => fxFor({ code: 3, isDay: hourIST >= 6 && hourIST < 18 });
