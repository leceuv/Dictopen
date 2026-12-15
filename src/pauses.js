'use strict';
// Traitement des silences avant l'envoi à Voxtral, qui ponctue d'après les pauses : il met un point à chaque silence
// un peu long, même au milieu d'une phrase, et écrit un « point » dicté exactement de la même façon.
//  - compressPauses : raccourcit les silences longs ; le moteur n'a plus de pause où poser un point inventé.
//  - tailSlice : la fin de la parole (dernière seconde environ), pour vérifier à part si « point » y est dit.
// PCM 16 bits mono little-endian.

const FRAME_MS = 20;

function frameLevels(pcm, sampleRate) {
  const n = Math.floor((sampleRate * FRAME_MS) / 1000);
  const samples = Math.floor(pcm.length / 2);
  const levels = [];
  for (let start = 0; start < samples; start += n) {
    let peak = 0;
    const end = Math.min(start + n, samples);
    for (let i = start; i < end; i++) { const v = Math.abs(pcm.readInt16LE(i * 2)); if (v > peak) peak = v; }
    levels.push(peak);
  }
  return { levels, frameSamples: n };
}

// seuil de silence : fraction de la crête de l'énoncé, avec un plancher pour les enregistrements très faibles
function threshold(levels) {
  const peak = levels.reduce((a, b) => Math.max(a, b), 0);
  return Math.max(peak * 0.06, 120);
}

// Silences de plus de maxMs ramenés à keepMs (la moitié gardée de chaque côté, pour ne pas rogner une syllabe).
function compressPauses(pcm, sampleRate = 24000, { maxMs = 400, keepMs = 250 } = {}) {
  const { levels, frameSamples } = frameLevels(pcm, sampleRate);
  if (!levels.length) return pcm;
  const th = threshold(levels);
  const speech = levels.map((v) => v > th);
  const first = speech.indexOf(true);
  const last = speech.lastIndexOf(true);
  if (first < 0) return pcm;
  const maxF = Math.round(maxMs / FRAME_MS);
  const keepF = Math.max(2, Math.round(keepMs / FRAME_MS));
  const keep = new Array(levels.length).fill(true);
  let i = first;
  while (i <= last) {
    if (speech[i]) { i++; continue; }
    let j = i;
    while (j <= last && !speech[j]) j++;
    const len = j - i;
    if (len > maxF) {
      const head = Math.ceil(keepF / 2), tail = keepF - head;
      for (let k = i + head; k < j - tail; k++) keep[k] = false;
    }
    i = j;
  }
  const parts = [];
  let runStart = -1;
  for (let f = 0; f <= levels.length; f++) {
    if (f < levels.length && keep[f]) { if (runStart < 0) runStart = f; continue; }
    if (runStart >= 0) { parts.push(pcm.subarray(runStart * frameSamples * 2, Math.min(f * frameSamples * 2, pcm.length))); runStart = -1; }
  }
  return Buffer.concat(parts);
}

// Dernière portion de parole (durationMs avant la fin de la parole, plus un peu de marge), ou null si pas de parole.
function tailSlice(pcm, sampleRate = 24000, { durationMs = 1100, padMs = 200 } = {}) {
  const { levels, frameSamples } = frameLevels(pcm, sampleRate);
  const th = threshold(levels);
  let last = -1;
  for (let f = levels.length - 1; f >= 0; f--) if (levels[f] > th) { last = f; break; }
  if (last < 0) return null;
  const endF = Math.min(levels.length, last + 1 + Math.round(padMs / FRAME_MS));
  const startF = Math.max(0, last + 1 - Math.round(durationMs / FRAME_MS));
  return pcm.subarray(startF * frameSamples * 2, Math.min(endF * frameSamples * 2, pcm.length));
}

// La fin dictée contient-elle le mot « point » (ponctuation), d'après la transcription de la portion finale ?
function tailSaysPoint(tailTranscript) {
  return /\bpoint\b/i.test(tailTranscript || '');
}

module.exports = { compressPauses, tailSlice, tailSaysPoint };
