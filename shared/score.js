// How pleasant is it to go out and visit a place right now? 0 (awful) .. 100 (perfect).

const FOG = new Set([45, 48]);
const isStorm = (code) => code >= 95;
const isRain = (code) => (code >= 51 && code <= 67) || (code >= 80 && code <= 82);
const isSnow = (code) => (code >= 71 && code <= 77) || code === 85 || code === 86;

export function comfortScore({ temp, apparent = temp, humidity = 50, wind = 0, precipProb = 0, code = 0 }) {
  let s = 100;
  const feel = (temp + apparent) / 2;
  if (feel < 18 || feel > 28) s -= Math.abs(feel - 23) * 4;
  if (humidity > 70) s -= (humidity - 70) / 2;
  if (wind > 25) s -= wind - 25;
  s -= precipProb * 0.4;
  if (FOG.has(code)) s -= 20;
  if (isStorm(code)) s -= 40;
  else if (isRain(code)) s -= 15;
  return Math.round(Math.max(0, Math.min(100, s)));
}

export function placeKindFor({ temp, precipProb = 0, code = 0 }) {
  if (precipProb >= 60 || isRain(code) || isStorm(code)) return 'indoor';
  if (temp >= 36 || temp <= 6) return 'indoor';
  return 'outdoor';
}

export function describe(code) {
  if (code === 0) return 'clear';
  if (code <= 2) return 'partly cloudy';
  if (code === 3) return 'overcast';
  if (FOG.has(code)) return 'foggy';
  if (code >= 51 && code <= 57) return 'drizzle';
  if (isRain(code)) return 'rainy';
  if (isSnow(code)) return 'snowing';
  if (isStorm(code)) return 'stormy';
  return 'mixed';
}

export function reasonText(placeName, { temp, code = 0, precipProb = 0 }) {
  const t = `${Math.round(temp)}°`;
  const sky = describe(code);
  if (isStorm(code) || isRain(code) || precipProb >= 60) return `${t} and ${sky} — stay dry at ${placeName}.`;
  if (temp >= 36) return `${t} and hot — ${placeName} is a cool place to escape the heat.`;
  if (temp <= 6) return `${t} and cold — warm up inside ${placeName}.`;
  if (FOG.has(code)) return `${t} and ${sky} — go late morning to ${placeName} once the fog lifts.`;
  return `${t} and ${sky} — good day for ${placeName}.`;
}
