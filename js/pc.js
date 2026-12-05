// Lien avec l'ordinateur de son fils : pour qu'il puisse voir ses colis et réparer un problème à distance.
// Même principe que le carnet santé : un code de 16 caractères donne l'adresse de la boîte ET la clé de chiffrement.
// Tout est chiffré dans le téléphone avant l'envoi : le serveur (programme Cloudflare d'Ascension, route /cs/) ne lit rien.
//
// La boîte contient { copie, erreurs, at, version, envois } :
//   - copie : les données du téléphone (sans les photos), renvoyées après chaque changement ;
//   - envois : les réparations préparées sur le PC (outil MesApps/colis-pc/colis-pc.mjs), appliquées ici puis retirées :
//       { id, msg, kind: 'colis', colis: {...} }      ajoute un colis ou corrige ses champs (même id)
//       { id, msg, kind: 'suppr', cid }               retire un colis (sa photo aussi)
//       { id, msg, kind: 'reglage', key, value }      change un réglage
//       { id, msg, kind: 'etat', state }              remplace toutes les données (réparation complète)
//       { id, msg, kind: 'photos' }                   envoie les photos (étiquettes et endroits) pour que le PC les voie
//       { id, kind: 'sync' }                          demande une copie fraîche
// Avant d'appliquer un envoi, l'état d'avant est gardé (IndexedDB, fichier « avantpc ») : on peut toujours revenir en arrière.
import { state, save, surSave, remplacerEtat, putFichier, getFichier, delFichier } from './store.js';
import { esc, ic, render, toast, confirmer, ACTIONS } from './ui.js';

const API = 'https://ascension-push.tim0370.workers.dev/cs/';
const CLE = 'mes-colis.pc';        // { code, rev, at, err, done } dans ce téléphone seulement
const CLE_ERR = 'mes-colis.erreurs';
const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // sans 0, O, 1, I, L : rien à confondre en le recopiant
export const VERSION_APP = { v: '' };

const lireCfg = () => { try { return JSON.parse(localStorage.getItem(CLE)) || null; } catch { return null; } };
const ecrireCfg = c => { try { c ? localStorage.setItem(CLE, JSON.stringify(c)) : localStorage.removeItem(CLE); } catch { /* plein */ } };
export const pcOn = () => !!lireCfg()?.code;
const joliCode = c => c.match(/.{4}/g).join('-');

// ---------- Erreurs : gardées pour que son fils comprenne ce qui s'est passé ----------
function noterErreur(m) {
  if (/Transition was|ViewTransition|navigator\.vibrate/.test(String(m))) return; // sans gravité
  try {
    const l = JSON.parse(localStorage.getItem(CLE_ERR) || '[]');
    l.push({ at: new Date().toISOString(), m: String(m).slice(0, 400), ecran: location.hash || '#' });
    localStorage.setItem(CLE_ERR, JSON.stringify(l.slice(-30)));
  } catch { /* rien */ }
}
window.addEventListener('error', e => noterErreur((e.message || 'erreur') + (e.filename ? ` (${e.filename.split('/').pop()}:${e.lineno})` : '')));
window.addEventListener('unhandledrejection', e => noterErreur('promesse : ' + (e.reason?.message || e.reason)));
export { noterErreur };

// ---------- Chiffrement ----------
const enc = new TextEncoder(), dec = new TextDecoder();
const hex = u => Array.from(u, b => b.toString(16).padStart(2, '0')).join('');
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let cles = null;
async function deriver(code) {
  if (cles?.code === code) return cles;
  const id = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('mes-colis-id:' + code))).slice(0, 16));
  const brut = await crypto.subtle.digest('SHA-256', enc.encode('mes-colis-cle:' + code));
  cles = { code, id, key: await crypto.subtle.importKey('raw', brut, 'AES-GCM', false, ['encrypt', 'decrypt']) };
  return cles;
}
async function gz(bytes, serrer) {
  const s = new Blob([bytes]).stream().pipeThrough(serrer ? new CompressionStream('gzip') : new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function chiffrer(key, bytes, serrer) {
  let b = bytes, f = 0;
  if (serrer && typeof CompressionStream === 'function') { try { b = await gz(bytes, true); f = 1; } catch { b = bytes; } }
  const plain = new Uint8Array(b.length + 1); plain[0] = f; plain.set(b, 1);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
  const o = new Uint8Array(12 + ct.length); o.set(iv); o.set(ct, 12);
  return b64(o);
}
async function dechiffrer(key, txt) {
  const u = unb64(txt);
  const p = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, key, u.slice(12)));
  return p[0] === 1 ? gz(p.slice(1), false) : p.slice(1);
}
async function appel(route, corps) {
  const r = await fetch(API + route, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(corps) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.err || 'serveur ' + r.status);
  return j;
}

// ---------- Appliquer ce que le PC envoie ----------
const lisible = { colis: 'Un colis corrigé', suppr: 'Un colis retiré', reglage: 'Un réglage changé', etat: 'Vos données réparées', photos: 'Photos envoyées à votre fils' };

async function appliquer(c, id, key) {
  if (c.kind === 'colis' && c.colis && c.colis.id) {
    const x = state.colis.find(y => y.id === c.colis.id);
    if (x) Object.assign(x, c.colis);
    else state.colis.push(Object.assign({ nom: '', texte: '', codes: [], photo: null, lieu: null, x: null, y: null, arrive: new Date().toISOString(), rendu: null }, c.colis));
    return true;
  }
  if (c.kind === 'suppr' && c.cid) {
    const x = state.colis.find(y => y.id === c.cid);
    if (!x) return false;
    state.colis = state.colis.filter(y => y !== x);
    if (x.photo) await delFichier(x.photo);
    return true;
  }
  if (c.kind === 'reglage' && typeof c.key === 'string') {
    if (c.value === null) delete state.reglages[c.key]; else state.reglages[c.key] = c.value;
    if (c.key === 'taille') document.documentElement.dataset.taille = c.value || 'normal';
    return true;
  }
  if (c.kind === 'etat' && c.state && Array.isArray(c.state.colis)) {
    remplacerEtat(c.state);
    document.documentElement.dataset.taille = state.reglages.taille;
    return true;
  }
  if (c.kind === 'photos') {
    const ids = new Set();
    for (const x of state.colis) if (x.photo && !x.rendu) ids.add(x.photo);
    for (const l of state.lieux) ids.add(l.photo);
    if (state.qr) ids.add(state.qr.fichier);
    const deja = new Set((await appel('fliste', { id })).k || []);
    for (const k of ids) {
      if (deja.has(k)) continue;
      const b = await getFichier(k);
      if (b) await appel('fput', { id, k, data: (b.type || 'image/jpeg') + ';' + await chiffrer(key, new Uint8Array(await b.arrayBuffer()), false) });
    }
    return true;
  }
  return c.kind === 'sync';
}

// ---------- Échange ----------
let enCours = null, encore = false;
export function synchroniser() {
  if (!pcOn() || !crypto?.subtle) return Promise.resolve(false);
  if (enCours) { encore = true; return enCours; }
  enCours = (async () => {
    let ok = false;
    try { let tours = 0; do { encore = false; ok = await tour(); } while (encore && ++tours < 4); }
    catch (e) {
      console.warn('pc', e);
      const c = lireCfg();
      if (c) { c.err = navigator.onLine === false ? 'hors' : 'erreur'; ecrireCfg(c); }
    } finally { enCours = null; majEtat(); }
    return ok;
  })();
  return enCours;
}

async function tour() {
  const c = lireCfg();
  if (!c?.code || !state) return false;
  if (navigator.onLine === false) { c.err = 'hors'; ecrireCfg(c); return false; }
  const { id, key } = await deriver(c.code);
  const r = await appel('get', { id });
  const boite = r.rev ? JSON.parse(dec.decode(await dechiffrer(key, r.data))) : {};
  const done = new Set(c.done || []);
  const todo = (boite.envois || []).filter(x => x && x.id && !done.has(x.id));
  const faits = [];
  if (todo.length) {
    if (/^#(arrivee|place|nom)/.test(location.hash)) return false; // pas pendant qu'elle range ou corrige un colis : au prochain tour
    await putFichier('avantpc', new Blob([JSON.stringify({ at: new Date().toISOString(), state })], { type: 'application/json' }));
    for (const x of todo) {
      let ok = false;
      try { ok = await appliquer(x, id, key); } catch (e) { noterErreur('envoi PC : ' + e.message); }
      done.add(x.id);
      if (x.kind !== 'sync') faits.push({ msg: x.msg || lisible[x.kind] || 'Changement', ok });
    }
    await save(true);
  }
  let erreurs = [];
  try { erreurs = JSON.parse(localStorage.getItem(CLE_ERR) || '[]'); } catch { /* rien */ }
  const nouvelle = { copie: state, erreurs, at: new Date().toISOString(), version: VERSION_APP.v, appareil: navigator.userAgent, envois: [] };
  const p = await appel('put', { id, base: r.rev || 0, data: await chiffrer(key, enc.encode(JSON.stringify(nouvelle)), true) });
  if (p.conflit) { encore = true; return false; } // le PC vient d'envoyer : on recommence avec sa version
  Object.assign(c, { rev: p.rev, at: Date.now(), err: '', done: [...done].slice(-200) });
  ecrireCfg(c);
  if (faits.length) {
    render(true);
    setTimeout(() => confirmer({
      titre: 'Votre fils a réparé quelque chose',
      texte: faits.map(f => '• ' + f.msg + (f.ok ? '' : ' (pas appliqué)')).join('\n'),
      oui: 'Compris', non: '',
    }), 400);
  }
  return true;
}

// Envoi quelques secondes après chaque changement, et mise à jour à l'ouverture, au retour et toutes les 2 minutes.
let minuterie;
surSave(() => { if (!pcOn()) return; clearTimeout(minuterie); minuterie = setTimeout(synchroniser, 4000); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') synchroniser(); });
window.addEventListener('online', () => synchroniser());
setInterval(() => { if (document.visibilityState === 'visible') synchroniser(); }, 120000);

// ---------- Réglages ----------
function texteEtat() {
  const c = lireCfg();
  if (!c) return '';
  if (c.err === 'hors') return 'Pas d’internet : la mise à jour se fera dès qu’il reviendra.';
  if (c.err) return 'La dernière mise à jour n’a pas marché. Elle sera refaite toute seule.';
  if (!c.at) return 'Pas encore mis à jour.';
  const min = Math.round((Date.now() - c.at) / 60000);
  return 'À jour' + (min < 1 ? ' à l’instant.' : min < 60 ? ` il y a ${min} min.` : ` le ${new Date(c.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}.`);
}
function majEtat() { const el = document.getElementById('pc-etat'); if (el) el.textContent = texteEtat(); }

export function blocPc() {
  const c = lireCfg();
  if (c) return `<div class="card pc-on">
    <p class="titre-ic">${ic('lien')}<b>Relié à l'ordinateur de votre fils</b></p>
    <p class="muted">Il peut voir vos colis et réparer un problème à distance. Tout est chiffré : personne d'autre ne peut le lire.</p>
    <p class="s" id="pc-etat">${esc(texteEtat())}</p>
    <div class="deux"><button class="btn btn-soft" data-act="pc-maj">Mettre à jour</button><button class="btn btn-line" data-act="pc-code">Voir le code</button></div>
    <button class="lien-bas danger-txt" data-act="pc-stop">Ne plus relier</button>
  </div>`;
  return `<div class="card">
    <p>Votre fils peut voir vos colis depuis son ordinateur et réparer un problème à distance, sans toucher à votre téléphone.</p>
    <p class="aide">Tout est chiffré : seul celui qui a le code peut lire. Il faut internet.</p>
    <button class="btn btn-main espace-s" data-act="pc-creer">${ic('lien')}Relier à l'ordinateur de mon fils</button>
  </div>`;
}

const montrerCode = (code, nouveau) => confirmer({
  titre: nouveau ? 'C’est relié' : 'Votre code',
  texte: `${joliCode(code)}\n\nDonnez ce code à votre fils, et à personne d’autre.`,
  oui: 'J’ai compris', non: '',
});

ACTIONS['pc-creer'] = async el => {
  if (!crypto?.subtle) return toast('Ce téléphone ne permet pas de relier l’ordinateur.');
  el.disabled = true;
  const code = Array.from(crypto.getRandomValues(new Uint8Array(16)), x => ABC[x % ABC.length]).join('');
  ecrireCfg({ code, rev: 0, at: 0, err: '', done: [] });
  render(true);
  const ok = await synchroniser();
  render(true);
  if (!ok) toast('Ce sera terminé dès qu’il y aura internet.');
  await montrerCode(code, true);
};
ACTIONS['pc-maj'] = async el => { el.disabled = true; const ok = await synchroniser(); render(true); toast(ok ? 'C’est à jour.' : 'Ça n’a pas marché. Vérifiez internet.'); };
ACTIONS['pc-code'] = () => { const c = lireCfg(); if (c) montrerCode(c.code, false); };
ACTIONS['pc-stop'] = async () => {
  if (!await confirmer({ titre: 'Ne plus relier à l’ordinateur ?', texte: 'Vos colis restent dans ce téléphone. Votre fils ne pourra plus les voir.', oui: 'Ne plus relier', danger: true })) return;
  ecrireCfg(null);
  render(true);
};

// Première mise à jour peu après l'ouverture.
setTimeout(synchroniser, 2500);
