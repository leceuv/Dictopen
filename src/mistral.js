'use strict';
// Transcription Mistral Voxtral (API « batch » : l'énoncé entier est envoyé au relâchement du bouton).
// Le vocabulaire (mots-clés) et le contexte passent par context_bias (termes à favoriser).
const { wavFromPcm16 } = require('./wav');

const URL_TRANSCRIPTION = 'https://api.mistral.ai/v1/audio/transcriptions';

function isMistralModel(model) {
  return /^voxtral/.test(String(model || ''));
}

async function transcribeMistral(apiKey, { pcm, sampleRate = 24000, model, keywords = [], prompt = '', language = 'fr' }) {
  const form = new FormData();
  form.append('model', model);
  form.append('file', new Blob([wavFromPcm16(pcm, sampleRate)], { type: 'audio/wav' }), 'dictee.wav');
  if (language) form.append('language', language);
  const termes = [...new Set((keywords || []).map((k) => String(k).trim()).filter(Boolean))];
  if (prompt && prompt.trim()) termes.unshift(prompt.trim()); // phrase de contexte libre, acceptée comme entrée de biais
  for (const t of termes) form.append('context_bias', t);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 60000);
  let res;
  try {
    res = await fetch(URL_TRANSCRIPTION, { method: 'POST', headers: { Authorization: `Bearer ${apiKey}` }, body: form, signal: ctrl.signal });
  } catch (e) {
    throw new Error(`Mistral : ${e.name === 'AbortError' ? 'délai dépassé' : e.message}`);
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.message || data.detail?.[0]?.msg || data.error?.message || (typeof data.detail === 'string' ? data.detail : '') || '';
    throw new Error(`Mistral : HTTP ${res.status} ${detail}`.trim());
  }
  return { transcript: String(data.text || '').trim() };
}

module.exports = { isMistralModel, transcribeMistral };
