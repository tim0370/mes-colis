// Données : tout reste dans le téléphone (IndexedDB), rien n'est envoyé nulle part.
// Base « mes-colis » : magasin « etat » (une seule entrée « state ») et magasin « fichiers » (photos, clé = id).
// colis = { id, nom, texte (ce que l'app a lu sur l'étiquette), codes: [codes-barres], photo, lieu, x, y (en % de la photo du lieu), arrive (date ISO), rendu (date ISO ou null) }
// lieux = { id, nom, photo } : une photo par endroit où elle pose les colis (le salon, l'entrée…).
// Si la forme des données change : augmenter v et adapter normaliser(), sans jamais perdre ce qui existe.

const NOM = 'mes-colis';
let db;
export let state;

const vide = () => ({ v: 1, colis: [], lieux: [], reglages: { taille: 'normal' } });

function normaliser(s) {
  const o = Object.assign(vide(), s || {});
  if (!Array.isArray(o.colis)) o.colis = [];
  if (!Array.isArray(o.lieux)) o.lieux = [];
  o.reglages = Object.assign({ taille: 'normal' }, o.reglages);
  for (const c of o.colis) if (!Array.isArray(c.codes)) c.codes = [];
  return o;
}

function ouvrir() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(NOM, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('etat'); r.result.createObjectStore('fichiers'); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

function req(magasin, mode, fn) {
  return new Promise((res, rej) => {
    const t = db.transaction(magasin, mode);
    const r = fn(t.objectStore(magasin));
    t.oncomplete = () => res(r ? r.result : undefined);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error || new Error('annulé'));
  });
}

export async function charger() {
  db = await ouvrir();
  state = normaliser(await req('etat', 'readonly', st => st.get('state')));
  try { navigator.storage?.persist?.(); } catch { /* pas grave */ }
  await menage();
}

// Lien avec le PC (pc.js) : prévenu après chaque enregistrement, pour envoyer la copie à jour.
const apresSave = [];
export const surSave = f => { apresSave.push(f); };

export function save(sansLien) {
  if (!sansLien) for (const f of apresSave) f();
  return req('etat', 'readwrite', st => st.put(state, 'state')).catch(e => {
    console.error(e);
    alert('Impossible d’enregistrer : la mémoire du téléphone est peut-être pleine.');
  });
}

// Réparation complète envoyée depuis le PC.
export function remplacerEtat(s) { state = normaliser(s); }

export const putFichier = (id, blob) => req('fichiers', 'readwrite', st => st.put(blob, id));
export const getFichier = id => req('fichiers', 'readonly', st => st.get(id));
export const delFichier = id => req('fichiers', 'readwrite', st => st.delete(id)).catch(() => {});

// Colis encore chez elle, du plus ancien au plus récent.
export const presents = () => state.colis.filter(c => !c.rendu).sort((a, b) => a.arrive.localeCompare(b.arrive));
export const rendus = () => state.colis.filter(c => c.rendu).sort((a, b) => b.rendu.localeCompare(a.rendu));
export const colisPar = id => state.colis.find(c => c.id === id);
export const lieuPar = id => state.lieux.find(l => l.id === id);

// Les colis rendus depuis plus de 30 jours sont oubliés, avec leur photo (la mémoire du téléphone reste légère).
const GARDER = 30 * 864e5;
async function menage() {
  const vieux = state.colis.filter(c => c.rendu && Date.now() - new Date(c.rendu) > GARDER);
  if (!vieux.length) return;
  for (const c of vieux) if (c.photo) await delFichier(c.photo);
  state.colis = state.colis.filter(c => !vieux.includes(c));
  await save();
}
