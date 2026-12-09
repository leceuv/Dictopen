'use strict';
// Continuité entre énoncés (dictée directe). Chaque relâchement du bouton envoie un morceau seul au moteur, qui le
// termine presque toujours par un point et commence le suivant par une majuscule, même au milieu d'une phrase.
// Si la dictée reprend vite après un morceau terminé par un point, c'est la même phrase : le point est effacé et la
// première lettre passe en minuscule.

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

// text : morceau à coller (déjà corrigé) ; continuing : la dictée a repris peu après un morceau terminé par un point
// automatique. Le point est collé tout de suite (on le voit) ; s'il y a reprise, il est effacé (un retour arrière)
// et le nouveau morceau commence en minuscule. Retourne { paste, backspaces, endsWithPeriod }.
function joinUtterance(text, { continuing = false, keywords = [] } = {}) {
  const endsWithPeriod = /[^.]\.$/.test(text) && !ABREV.test(text);
  if (!continuing) return { paste: text, backspaces: 0, endsWithPeriod };
  return { paste: lowerFirst(text, keywords), backspaces: 1, endsWithPeriod };
}

module.exports = { joinUtterance, lowerFirst };
