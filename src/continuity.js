'use strict';
// Continuité entre énoncés (dictée directe). Chaque relâchement du bouton envoie un morceau seul au moteur, qui le
// termine presque toujours par un point et commence le suivant par une majuscule, même au milieu d'une phrase.
// On retient donc le point final au lieu de le coller : si la dictée reprend vite, c'est la même phrase (pas de point,
// première lettre en minuscule) ; sinon le point est collé devant le morceau suivant.

const ABREV = /\b(etc|cf|Dr|Pr|Mme|Mr|M|av|apr|J-C|vs)\.$/i;

// Le premier mot garde sa majuscule s'il s'agit d'un sigle (AVK), d'un nom propre connu (mot-clé à majuscule)
// ou d'une forme mixte (IRM, McLaughlin) ; sinon on le passe en minuscule.
function lowerFirst(text, keywords) {
  const m = /^(\s*)(\p{Lu})([\p{L}'’-]*)/u.exec(text);
  if (!m) return text;
  const word = m[2] + m[3];
  if (!/\p{Ll}/u.test(m[3]) && word.length > 1) return text; // sigle
  if (/\p{Lu}/u.test(m[3])) return text; // casse mixte
  const bare = word.replace(/['’].*$/, '');
  if ((keywords || []).some((k) => typeof k === 'string' && /^\p{Lu}/u.test(k) && k.split(/[\s-]/)[0].toLowerCase() === bare.toLowerCase())) return text;
  return m[1] + m[2].toLowerCase() + text.slice(m[1].length + 1);
}

// text : morceau à coller (déjà corrigé) ; pending : vrai si le morceau précédent avait un point retenu ;
// gapMs : délai entre la fin du collage précédent et le nouvel appui. Retourne { paste, pending }.
function joinUtterance(text, { pending = false, gapMs = Infinity, thresholdMs = 3000, keywords = [] } = {}) {
  let t = text;
  let hold = false;
  if (/[^.]\.$/.test(t) && !ABREV.test(t)) { t = t.slice(0, -1); hold = true; }
  if (pending) {
    if (gapMs <= thresholdMs) t = lowerFirst(t, keywords);
    else t = /^\s*\n/.test(t) ? '.' + t : '. ' + t.replace(/^\s+/, '');
  }
  return { paste: t, pending: hold };
}

module.exports = { joinUtterance, lowerFirst };
