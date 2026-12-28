// Contenu Supabase embarqué dans les pages pré-rendues (scripts/prerender.mjs).
// Il sert d'état initial, pour que la page affichée avant et après le démarrage
// de React soit identique ; le contenu en direct le remplace ensuite.
let data = {};
let used = null;

/** `track` : ensemble rempli avec les clés lues pendant le rendu (build). */
export function setSnapshot(next, track = null) {
  data = next || {};
  used = track;
}

export function fromSnapshot(key) {
  if (data[key] !== undefined) used?.add(key);
  return data[key];
}

/** Lit les données placées dans la page par le pré-rendu. */
export function readPageSnapshot() {
  const el = document.getElementById('kn-data');
  if (!el) return;
  try {
    setSnapshot(JSON.parse(el.textContent));
  } catch {
    /* page abîmée : le contenu local est utilisé */
  }
}
