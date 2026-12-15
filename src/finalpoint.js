'use strict';
// « point » dit en fin de dictée : Voxtral l'écrit « . » comme le point qu'il ajoute toujours en fin d'énoncé, on ne
// peut donc pas les distinguer dans son texte. On fait transcrire à part la dernière seconde de parole par
// gpt-4o-transcribe, qui garde le mot « point » en toutes lettres quand il est dit (consigne dans le contexte).
// Résultat : true (dit), false (pas dit) ou null (inconnu : erreur, délai dépassé).
const { wavFromPcm16 } = require('./wav');

const URL_TRANSCRIPTION = 'https://api.openai.com/v1/audio/transcriptions';
const MODELE = 'gpt-4o-transcribe';
const CONSIGNE = 'Dictée médicale. Le mot point est écrit en toutes lettres.';

async function finalPointSpoken(apiKey, pcmTail, { sampleRate = 24000, timeoutMs = 5000 } = {}) {
  if (!apiKey || !pcmTail || !pcmTail.length) return null;
  const form = new FormData();
  form.append('model', MODELE);
  form.append('language', 'fr');
  form.append('prompt', CONSIGNE);
  form.append('file', new Blob([wavFromPcm16(pcmTail, sampleRate)], { type: 'audio/wav' }), 'fin.wav');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(URL_TRANSCRIPTION, { method: 'POST', headers: { Authorization: `Bearer ${apiKey}` }, body: form, signal: ctrl.signal });
    if (!r.ok) { console.warn(`point final : OpenAI ${r.status}`); return null; }
    const j = await r.json();
    return /\bpoint\b/i.test(j.text || '');
  } catch (e) {
    console.warn('point final :', e.name === 'AbortError' ? 'délai dépassé' : e.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { finalPointSpoken };
