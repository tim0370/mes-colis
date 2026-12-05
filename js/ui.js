// Briques communes : navigation, icônes, messages, photos.
import { getFichier } from './store.js';

export const ACTIONS = {}; // data-act="nom" -> ACTIONS.nom(élément, évènement)
export const INPUTS = {};  // data-in="nom"  -> INPUTS.nom(champ), à chaque frappe

// Navigation : l'adresse (#arrivee, #colis/abc…) choisit l'écran. go() ajoute une page à l'historique,
// pour que le bouton retour du téléphone fonctionne ; retour() revient en arrière ou va à la page parente.
let _render = () => {};
export const setRender = f => { _render = f; };
export const render = garderScroll => _render(garderScroll);
export function go(hash) { history.pushState({ d: 1 }, '', hash); render(); }
export function remplacer(hash) { history.replaceState(history.state, '', hash); render(); }
export function retour(parent = '#') {
  if (history.state && history.state.d) history.back();
  else { window.__sensArriere = true; remplacer(parent); }
}
ACTIONS.retour = el => retour(el.dataset.p);

// Typographie française : l'espace avant : ? ! » ne se retrouve jamais seule en début de ligne.
export const fr = s => s.replace(/ ([:?!»])/g, ' $1').replace(/« /g, '« ');
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
// Sans accents ni majuscules, pour chercher.
export const simple = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
// « JULIE MARTIN » -> « Julie Martin »
export const joli = s => String(s || '').toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).trim();

const P = {
  back: '<path d="M15 18l-6-6 6-6"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7H8l1.6-2.2h4.8L16 7h2.5A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.8" r="3.3"/>',
  colis: '<path d="M12 3l8 4.2v9.6L12 21l-8-4.2V7.2z"/><path d="M4 7.2l8 4.3 8-4.3M12 11.5V21M8 5.1l8 4.3"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
  lieu: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  scan: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><path d="M8 8v8M11 8v8M14 8v8M17 8v8"/>',
  reglages: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4h6v3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  horloge: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  plan: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.7"/><path d="M20.5 16l-5-5-8.5 8"/>',
  coeur: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z"/>',
  annuler: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  cloche: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  lien: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  ordi: '<rect x="3.5" y="4.5" width="17" height="11.5" rx="2"/><path d="M8 20h8M12 16v4"/>',
  alert: '<path d="M10.3 4.2L2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/><path d="M12 10v4.5M12 17.5v.01"/>',
};
export const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;

export function head(titre, parent = '#', droite = '') {
  return `<header class="top"><button class="back" data-act="retour" data-p="${esc(parent)}">${ic('back')}<span>Retour</span></button>${droite}</header>${titre ? `<h1>${esc(titre)}</h1>` : ''}`;
}

// « Arrivé aujourd'hui », « hier », « il y a 3 jours »
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const minuit = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const joursDepuis = iso => Math.round((minuit(new Date()) - minuit(iso)) / 864e5);
export function depuis(iso) {
  const n = joursDepuis(iso);
  if (n <= 0) return 'aujourd’hui';
  if (n === 1) return 'hier';
  if (n < 7) return `${JOURS[new Date(iso).getDay()]} (il y a ${n} jours)`;
  return `il y a ${n} jours`;
}

let tt;
export function toast(m) {
  const t = document.getElementById('toast');
  t.textContent = fr(m);
  t.classList.add('on');
  clearTimeout(tt);
  tt = setTimeout(() => t.classList.remove('on'), 2600);
}

// Fenêtre de confirmation, en gros, avec deux boutons clairs.
export function confirmer({ titre, texte = '', oui = 'Oui', non = 'Annuler', danger = false }) {
  return new Promise(res => {
    const bg = document.createElement('div');
    bg.className = 'dlg-bg';
    bg.innerHTML = fr(`<div class="dlg" role="dialog" aria-modal="true"><h2>${esc(titre)}</h2>${texte ? `<p>${esc(texte)}</p>` : ''}<div class="btns"><button class="btn ${danger ? 'btn-rouge' : 'btn-main'}" data-r="1">${esc(oui)}</button>${non ? `<button class="btn btn-line" data-r="0">${esc(non)}</button>` : ''}</div></div>`);
    bg.addEventListener('click', e => {
      const b = e.target.closest('[data-r]');
      if (b || e.target === bg) { bg.remove(); res(!!(b && b.dataset.r === '1')); }
    });
    document.body.appendChild(bg);
  });
}

// Les photos sont dans IndexedDB : <img data-file="id"> reçoit son image après l'affichage.
const urls = new Map();
export async function hydrater(racine) {
  for (const img of racine.querySelectorAll('img[data-file]')) {
    const id = img.dataset.file;
    let u = urls.get(id);
    if (!u) {
      const b = await getFichier(id).catch(() => null);
      if (!b) continue;
      u = URL.createObjectURL(b);
      urls.set(id, u);
    }
    img.src = u;
  }
}
export function oublier(id) {
  if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
}

// Photo prise par le téléphone -> image réduite (côté le plus long = max px), redressée selon le téléphone.
export async function reduire(fichier, max, qualite = 0.82) {
  const bm = await createImageBitmap(fichier);
  const k = Math.min(1, max / Math.max(bm.width, bm.height));
  const w = Math.round(bm.width * k), h = Math.round(bm.height * k);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  cv.getContext('2d').drawImage(bm, 0, 0, w, h);
  bm.close?.();
  return new Promise(res => cv.toBlob(res, 'image/jpeg', qualite));
}

// Photo : l'appareil photo est DANS l'app (la caméra filmée en direct, l'image prise en mémoire).
// Avantages sur son téléphone : rien n'est enregistré dans la galerie (marche même sans place libre),
// et Android ne ferme plus l'app pendant la photo (avant, la photo était parfois perdue : « il ne se passe rien »).
// galerie = true : elle choisit une image déjà dans le téléphone (une capture d'écran par exemple).
// consigne : phrase affichée en haut de l'appareil photo.
export function photo(galerie = false, consigne = '') {
  if (galerie || !navigator.mediaDevices?.getUserMedia) return fichierTelephone(galerie);
  return appareil(consigne).catch(() => fichierTelephone(false));
}

function fichierTelephone(galerie) {
  return new Promise(res => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    if (!galerie) inp.capture = 'environment';
    inp.style.display = 'none';
    inp.addEventListener('change', () => { res(inp.files[0] || null); inp.remove(); });
    inp.addEventListener('cancel', () => { res(null); inp.remove(); });
    document.body.appendChild(inp);
    window.__dernierePhoto = inp; // pour les essais automatiques
    inp.click();
  });
}

async function appareil(consigne) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false,
  });
  const piste = stream.getVideoTracks()[0];
  piste?.applyConstraints?.({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
  return new Promise(res => {
    const d = document.createElement('div');
    d.className = 'appareil';
    d.innerHTML = fr(`<video playsinline muted autoplay></video><div class="flash"></div>
      ${consigne ? `<p class="consigne">${esc(consigne)}</p>` : ''}
      <div class="barre"><button class="petit" data-r="non">Annuler</button>
      <button class="declic" data-r="oui" aria-label="Prendre la photo"></button>
      <button class="petit droite" data-r="galerie">Galerie</button></div>`);
    const v = d.querySelector('video');
    v.srcObject = stream;
    document.body.appendChild(d);
    v.play().catch(() => {});
    history.pushState({ d: 1, photo: 1 }, '', location.hash); // le bouton retour du téléphone ferme l'appareil photo
    let fini = false;
    const fermer = (r, sansRetour) => {
      if (fini) return;
      fini = true;
      stream.getTracks().forEach(t => t.stop());
      removeEventListener('popstate', surRetour, true);
      d.remove();
      if (!sansRetour && history.state?.photo) {
        // On attend la fin du retour en arrière avant de continuer (sinon il annulerait l'écran suivant).
        addEventListener('popstate', e => { e.stopImmediatePropagation(); res(r); }, { capture: true, once: true });
        history.back();
      } else res(r);
    };
    const surRetour = e => { e.stopImmediatePropagation(); fermer(null, true); };
    addEventListener('popstate', surRetour, true);
    d.addEventListener('click', async e => {
      const b = e.target.closest('[data-r]');
      if (!b) return;
      if (b.dataset.r === 'non') return fermer(null);
      if (b.dataset.r === 'galerie') { const f = await fichierTelephone(true); if (f) fermer(f); return; }
      if (!v.videoWidth) return;
      const cv = document.createElement('canvas');
      cv.width = v.videoWidth; cv.height = v.videoHeight;
      cv.getContext('2d').drawImage(v, 0, 0);
      d.querySelector('.flash').classList.add('on');
      navigator.vibrate?.(20);
      cv.toBlob(b2 => fermer(b2), 'image/jpeg', 0.92);
    });
    window.__appareil = d; // pour les essais automatiques
  });
}
