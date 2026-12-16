'use strict';
// « point » dit en fin de dictée : Voxtral l'écrit « . » comme le point qu'il ajoute toujours en fin d'énoncé, on ne
// peut donc pas les distinguer dans son texte. On fait transcrire à part la dernière seconde de parole par
// gpt-4o-transcribe, qui garde le mot « point » en toutes lettres quand il est dit (consigne dans le contexte).
// finalPointSpoken renvoie la transcription de cette fin (ou null : erreur, délai dépassé) ; decide() tranche.
const { wavFromPcm16 } = require('./wav');

const URL_TRANSCRIPTION = 'https://api.openai.com/v1/audio/transcriptions';
const MODELE = 'gpt-4o-transcribe';
const CONSIGNE = 'Dictée médicale. Le mot point est écrit en toutes lettres.';

const mots = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]+/g) || [];

// true (dit), false (pas dit) ou null (inconnu). « point » doit être le DERNIER mot (« point trois novembre »,
// « point articulaire » ne comptent pas) ; un écho de la consigne est ignoré ; la fin doit recouper les derniers mots du
// texte principal, sinon c'est une invention du modèle sur un bout d'audio trop court.
function decide(fin, principal) {
  if (fin == null) return null;
  if (/dict[ée]e m[ée]dicale|toutes lettres/i.test(fin)) return null;
  if (!/\bpoint\W*$/i.test(fin.trim())) return false;
  // comparaison sur le début des mots (5 lettres) : « avancez » / « avancée », « toléré » / « tolérée »
  const racine = (w) => w.slice(0, 5);
  const finMots = mots(fin).filter((w) => w !== 'point' && w.length >= 4);
  if (!finMots.length || principal == null) return true;
  const derniers = new Set(mots(principal).slice(-8).filter((w) => w.length >= 4).map(racine));
  return finMots.some((w) => derniers.has(racine(w))) ? true : null;
}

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
    return j.text || '';
  } catch (e) {
    console.warn('point final :', e.name === 'AbortError' ? 'délai dépassé' : e.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { finalPointSpoken, decide };
