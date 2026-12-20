import { parsePlace } from '../data/parse.js';
import { comfortScore, placeKindFor, reasonText } from './score.js';

export function pickLandmark(landmarks, kind) {
  const all = landmarks.map(parsePlace);
  const match = kind === 'indoor' ? all.find((l) => l.tag === 'indoor') : all.find((l) => l.tag !== 'indoor');
  return match ?? all[0];
}

// entry: { name, lat, lon, landmarks: ['tag:Title', ...] }, w: output of toCurrent
export function rankEntry(entry, w) {
  const kind = placeKindFor(w);
  const place = pickLandmark(entry.landmarks, kind).name;
  return {
    name: entry.name, lat: entry.lat, lon: entry.lon,
    temp: Math.round(w.temp), code: w.code, isDay: w.isDay,
    score: comfortScore(w), kind, place, reason: reasonText(place, w),
  };
}
