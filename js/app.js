// Mes colis : point d'entrée, écrans et aiguillage.
// Chaque écran est une fonction qui renvoie du HTML ; un bouton agit grâce à data-act="nom" (effet dans ACTIONS),
// un champ grâce à data-in="nom" (INPUTS) ; data-go="#..." change d'écran.
import { state, charger, save, putFichier, delFichier, presents, rendus, colisPar, lieuPar } from './store.js';
import { ACTIONS, INPUTS, setRender, render, go, remplacer, retour, fr, esc, uid, simple, joli, ic, head, depuis, joursDepuis, toast, confirmer, hydrater, oublier, reduire, photo } from './ui.js';
import { blocPc, VERSION_APP } from './pc.js';
import { preparer, lireEtiquette, codesDe, memeCode, candidats, qrDe } from './lire.js';

const VERSION = 'colis-2';
const VIEUX = 7; // un colis là depuis 7 jours ou plus est signalé sur l'accueil
const app = document.getElementById('app');
VERSION_APP.v = VERSION;

// ---------- Petits morceaux ----------
const prenomDe = c => (c.nom || '').split(' ')[0] || 'ce client';
const nbColis = n => n === 0 ? 'Aucun colis' : n === 1 ? '1 colis' : `${n} colis`;

// Photo d'un endroit avec ses points. pts = [{ x, y, cls, txt, id }]
function planHtml(lieu, pts = [], { poser = false, grand = false } = {}) {
  if (!lieu) return '';
  const p = pts.map(p => `<span class="pt ${p.cls || ''}${poser && poseAnim && p.cls === 'ici' ? ' tombe' : ''}" style="left:${p.x}%;top:${p.y}%">${p.txt ? `<button class="pt-nom${p.y > 78 ? ' dessus' : ''}" style="--dx:${Math.min(-10, Math.max(-90, -p.x))}%" data-go="#colis/${p.id}">${esc(p.txt)}</button>` : ''}</span>`).join('');
  return `<div class="plan${grand ? ' grand' : ''}${poser ? ' poser' : ''}"${poser ? ' data-act="poser"' : ''} data-lieu="${lieu.id}"><img data-file="${lieu.photo}" alt="Photo : ${esc(lieu.nom)}">${p}</div>`;
}

// Choix de l'endroit (seulement s'il y en a plusieurs).
function ongletsLieux(actif, act) {
  if (state.lieux.length < 2) return '';
  return `<div class="onglets">${state.lieux.map(l => `<button class="onglet${l.id === actif ? ' on' : ''}" data-act="${act}" data-id="${l.id}">${esc(l.nom)}</button>`).join('')}</div>`;
}

// Les autres colis, en petits points gris, pour qu'elle voie ce qui est déjà posé.
const autres = (lieuId, sauf) => presents().filter(c => c.lieu === lieuId && c.id !== sauf && c.x != null).map(c => ({ x: c.x, y: c.y, cls: 'gris' }));

function carteColis(c, { plan = true } = {}) {
  const l = lieuPar(c.lieu);
  const vieux = joursDepuis(c.arrive) >= VIEUX;
  return `<button class="carte-colis" data-go="#colis/${c.id}">
    <div class="cc-haut">${c.photo ? `<img class="vignette" data-file="${c.photo}" alt="">` : `<span class="vignette vide">${ic('colis')}</span>`}
      <span class="grow"><span class="t">${esc(c.nom || 'Sans nom')}</span>
      <span class="s">${l ? esc(l.nom) + ' · ' : ''}arrivé ${depuis(c.arrive)}</span>${vieux ? `<span class="tag vieux">Depuis ${joursDepuis(c.arrive)} jours</span>` : ''}</span>${ic('chev', 'chev')}</div>
    ${plan && l && c.x != null ? planHtml(l, [{ x: c.x, y: c.y, cls: 'ici' }]) : ''}
  </button>`;
}

// ---------- Accueil ----------
let recherche = '';

function trouver(q) {
  const ts = simple(q).split(/\s+/).filter(Boolean);
  if (!ts.length) return { nom: [], etiquette: [] };
  const nom = [], etiquette = [];
  for (const c of presents()) {
    const mots = simple(c.nom).split(/[\s'-]+/);
    if (ts.every(t => mots.some(m => m.startsWith(t)))) nom.push(c);
    else if (ts.every(t => t.length >= 3 && simple(c.texte).includes(t))) etiquette.push(c);
  }
  return { nom, etiquette };
}

function resultats() {
  if (!recherche.trim()) return '';
  const { nom, etiquette } = trouver(recherche);
  if (!nom.length && !etiquette.length) {
    return `<div class="card rien"><b>Aucun colis pour « ${esc(recherche.trim())} ».</b><p class="muted">Vérifiez l'orthographe, ou demandez le nom de famille.</p></div>`;
  }
  let h = '';
  if (nom.length > 1) h += `<p class="kicker">${nom.length} colis à ce nom</p>`;
  h += nom.map(c => carteColis(c)).join('');
  if (etiquette.length) h += `<p class="kicker">Trouvé sur l'étiquette</p>` + etiquette.map(c => carteColis(c)).join('');
  return h;
}

function vueAccueil() {
  const ps = presents();
  const vieux = ps.filter(c => joursDepuis(c.arrive) >= VIEUX);
  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return `
  <header class="hello">
    <img class="logo" src="icons/icon-192.png" alt="">
    <div class="grow"><p class="date">${date}</p><h1>Mes colis</h1></div>
    <button class="rond" data-go="#reglages" aria-label="Réglages">${ic('reglages')}</button>
  </header>

  <section class="sonne">
    <label class="sonne-titre" for="q"><span class="cloche">${ic('cloche')}</span>Quelqu'un sonne ?</label>
    <div class="cherche">${ic('search')}<input id="q" data-in="cherche" type="search" value="${esc(recherche)}" placeholder="Tapez son prénom" autocomplete="off" autocapitalize="words" enterkeyhint="search">
      ${recherche ? `<button class="effacer" data-act="effacer" aria-label="Effacer">${ic('close')}</button>` : ''}</div>
    <div id="res">${resultats()}</div>
  </section>

  <button class="hero" data-act="arrivee">${ic('camera')}<span class="grow"><b>Un colis arrive</b><span>Photo de l'étiquette, puis sa place</span></span>${ic('chev')}</button>

  <div class="stats">
    <button class="stat" data-go="#plan"><b class="compteur" data-n="${ps.length}">${ps.length}</b><span>${ps.length > 1 ? 'colis chez vous' : 'colis chez vous'}</span></button>
    <div class="stat"><b>${ps.filter(c => joursDepuis(c.arrive) === 0).length}</b><span>arrivé${ps.filter(c => joursDepuis(c.arrive) === 0).length > 1 ? 's' : ''} aujourd'hui</span></div>
    <div class="stat${vieux.length ? ' alerte' : ''}"><b>${vieux.length}</b><span>là depuis ${VIEUX} j ou +</span></div>
  </div>
  <div class="tiles">
    <button class="tile" data-go="#plan"><span class="tic t1">${ic('lieu')}</span><b>Où sont-ils ?</b><span>Tous les colis sur la photo</span></button>
    <button class="tile" data-go="#verifier"><span class="tic t2">${ic('scan')}</span><b>Scanner un colis</b><span>Savoir à qui il est</span></button>
    <button class="tile" data-go="#rendus"><span class="tic t3">${ic('check')}</span><b>Colis rendus</b><span>Les 30 derniers jours</span></button>
    <button class="tile" data-go="#affiche"><span class="tic t4">${ic('coeur')}</span><b>Pourboire</b><span>${state.qr ? 'QR code à montrer' : 'Votre QR code Pickme'}</span></button>
  </div>

  ${vieux.length ? `<h2 class="titre-ic">${ic('horloge')}Là depuis longtemps</h2><p class="lead">Ces colis attendent depuis ${VIEUX} jours ou plus. Pensez à vérifier dans Pickme.</p>${vieux.map(c => carteColis(c, { plan: false })).join('')}` : ''}
  ${!ps.length ? `<div class="card comment"><h2>Comment ça marche</h2><ol>
    <li><b>Un colis arrive :</b> touchez le bouton bleu et prenez l'étiquette en photo, de près. Le nom se lit tout seul.</li>
    <li><b>Où le posez-vous ?</b> Touchez l'endroit sur la photo de votre salon.</li>
    <li><b>Quelqu'un sonne :</b> tapez son prénom en haut. Le point orange vous montre le colis.</li>
  </ol></div>` : ''}`;
}

INPUTS.cherche = el => {
  recherche = el.value;
  const r = document.getElementById('res');
  r.innerHTML = fr(resultats());
  hydrater(r);
  const eff = el.parentElement.querySelector('.effacer');
  if (!!recherche !== !!eff) { if (eff) eff.remove(); else el.insertAdjacentHTML('afterend', `<button class="effacer" data-act="effacer" aria-label="Effacer">${ic('close')}</button>`); }
};
ACTIONS.effacer = () => { recherche = ''; render(true); document.getElementById('q')?.focus(); };

// ---------- Un colis arrive ----------
// arr = { etape: 'photo' | 'qui' | 'ou' | 'fini', photo, lecture: 'encours' | 'fini' | 'rate', cands, texte, codes, nom, lieu, x, y, colisId }
let arr = null;

// L'appareil photo s'ouvre tout de suite (un toucher de moins par colis) ; si elle annule, l'écran explique quoi faire.
ACTIONS.arrivee = () => {
  arr = { etape: 'photo', codes: [], cands: [] };
  preparer();
  if (location.hash === '#arrivee') remplacer('#arrivee'); else go('#arrivee');
  ACTIONS['arr-photo']();
};
ACTIONS['arr-annuler'] = async () => {
  if (arr?.photo) { await delFichier(arr.photo); oublier(arr.photo); }
  arr = null;
  remplacer('#');
};

function etapes(n) {
  return `<div class="etapes">${['Étiquette', 'Prénom', 'Place'].map((t, i) => `<span class="${i < n ? 'fait' : i === n ? 'ici' : ''}">${i + 1}. ${t}</span>`).join('')}</div>`;
}

function vueArrivee() {
  if (!arr) arr = { etape: 'photo', codes: [], cands: [] };
  if (arr.etape === 'photo') return `${head('Un colis arrive')}${etapes(0)}
    <div class="card centre">
      <div class="illu">${ic('camera')}</div>
      <p class="gros">Prenez l'étiquette en photo, <b>de près</b>.</p>
      <p class="muted">L'étiquette doit remplir la photo, bien droite, sans reflet.</p>
      <button class="btn btn-main" data-act="arr-photo">${ic('camera')}Prendre la photo</button>
    </div>
    <button class="lien-bas" data-act="arr-sans">Pas d'étiquette lisible ? Écrire le prénom</button>`;

  if (arr.etape === 'qui') return `${head('Un colis arrive')}${etapes(1)}
    ${arr.photo ? `<img class="etiquette" data-file="${arr.photo}" alt="Photo de l'étiquette">` : ''}
    <h2>C'est pour qui ?</h2>
    <div id="cands">${candsHtml()}</div>
    <label class="field" for="nom"><span>${arr.cands.length ? 'Ou écrivez le prénom et le nom' : 'Prénom et nom du client'}</span>
      <input id="nom" type="text" value="${esc(arr.nom || '')}" autocomplete="off" autocapitalize="words" enterkeyhint="done"></label>
    <button class="btn btn-main" data-act="arr-valider">Continuer</button>
    ${arr.photo ? `<button class="lien-bas" data-act="arr-photo">Reprendre la photo</button>` : ''}`;

  if (arr.etape === 'ou') {
    if (!state.lieux.length) return `${head('Un colis arrive')}${etapes(2)}
      <div class="card centre">
        <div class="illu">${ic('plan')}</div>
        <p class="gros">Une seule fois : prenez en photo <b>l'endroit où vous posez les colis</b>.</p>
        <p class="muted">Votre salon en entier, de loin, depuis l'entrée par exemple. Ensuite, il suffira de toucher la photo pour dire où est chaque colis.</p>
        <button class="btn btn-main" data-act="lieu-nouveau" data-nom="Salon">${ic('camera')}Photographier le salon</button>
      </div>`;
    const lieu = lieuPar(arr.lieu) || state.lieux[0];
    arr.lieu = lieu.id;
    const pts = autres(lieu.id);
    if (arr.x != null) pts.push({ x: arr.x, y: arr.y, cls: 'ici' });
    return `${head('Un colis arrive')}${etapes(2)}
      <h2 class="sans-haut">Où posez-vous le colis de ${esc(prenomDe(arr))} ?</h2>
      <p class="lead">Touchez l'endroit sur la photo.${pts.length > (arr.x != null ? 1 : 0) ? ' Les points gris sont les autres colis.' : ''}</p>
      ${ongletsLieux(lieu.id, 'arr-lieu')}
      ${planHtml(lieu, pts, { poser: true, grand: true })}
      <button class="btn btn-main" data-act="arr-fini" ${arr.x == null ? 'disabled' : ''}>${ic('check')}C'est ici</button>
      <button class="lien-bas" data-act="arr-sansplace">Passer cette étape</button>`;
  }

  // fini
  return `<div class="fini">
    <div class="rond-ok">${ic('check')}</div>
    <h1>C'est noté.</h1>
    <p class="gros">Le colis de <b>${esc(arr.nom)}</b> est noté.</p>${lieuPar(arr.lieu) && arr.x != null ? `<p class="ou-est centre">${ic('lieu')}${esc(lieuPar(arr.lieu).nom)}</p>` : ''}
    <button class="btn btn-main" data-act="arrivee">${ic('camera')}Un autre colis arrive</button>
    <button class="btn btn-line" data-act="accueil">Terminé</button>
  </div>`;
}

function candsHtml() {
  if (!arr.photo) return '';
  const d = arr.doublon && colisPar(arr.doublon);
  const avert = d && !d.rendu ? `<div class="note doublon">${ic('alert')}<span><b>Ce colis est déjà noté : ${esc(d.nom)}${lieuPar(d.lieu) ? ` (${esc(lieuPar(d.lieu).nom)})` : ''}.</b> Vous l'avez peut-être déjà pris en photo.<button class="btn btn-line" data-act="arr-annuler">Ne pas l'ajouter une 2e fois</button></span></div>` : '';
  return avert + candsSeuls();
}
function candsSeuls() {
  if (arr.lecture === 'encours') return `<div class="lecture"><span class="roue"></span>Je lis l'étiquette…</div>`;
  if (!arr.cands.length) return `<p class="note">${ic('alert')}Je n'ai pas réussi à lire le nom. Écrivez-le ci-dessous.</p>`;
  return `<div class="cands">${arr.cands.map((c, i) => `<button class="cand${i === 0 ? ' premier' : ''}" data-act="arr-nom" data-nom="${esc(c.nom)}"><b>${esc(c.nom)}</b><span>${i === 0 ? 'C\'est ce nom' : 'Ou celui-ci'}</span></button>`).join('')}</div>`;
}

function majCands() {
  const el = document.getElementById('cands');
  if (el && arr && arr.etape === 'qui') el.innerHTML = fr(candsHtml());
  const lab = document.querySelector('label[for="nom"] span');
  if (lab && arr) lab.textContent = arr.cands.length ? 'Ou écrivez le prénom et le nom' : 'Prénom et nom du client';
}

ACTIONS['arr-photo'] = async () => {
  const f = await photo();
  if (!f) return;
  const a = arr;
  if (a.photo) { await delFichier(a.photo); oublier(a.photo); }
  a.photo = 'p' + uid();
  await putFichier(a.photo, await reduire(f, 1400));
  Object.assign(a, { etape: 'qui', lecture: 'encours', cands: [], texte: '', codes: [], doublon: null });
  render();
  // Lecture du texte et des codes-barres, pendant qu'elle peut déjà écrire le nom.
  codesDe(f).then(codes => {
    a.codes = codes;
    const d = presents().find(c => c.id !== a.colisId && c.codes.some(x => codes.some(y => memeCode(x, y))));
    if (d) { a.doublon = d.id; if (a === arr) majCands(); }
    majColis(a);
  }).catch(e => console.warn('codes', e));
  lireEtiquette(f).then(r => {
    Object.assign(a, { texte: r.texte, cands: r.cands, lecture: r.cands.length ? 'fini' : 'rate' });
  }).catch(e => { console.warn('lecture', e); a.lecture = 'rate'; })
    .finally(() => { if (a === arr) majCands(); majColis(a); });
};

// Si elle a déjà fini quand la lecture se termine, on complète le colis enregistré.
function majColis(a) {
  if (!a.colisId) return;
  const c = colisPar(a.colisId);
  if (!c) return;
  c.texte = a.texte || c.texte || '';
  c.codes = a.codes.length ? a.codes : c.codes;
  save();
}

ACTIONS['arr-sans'] = () => { Object.assign(arr, { etape: 'qui', photo: null, lecture: 'fini' }); render(); setTimeout(() => document.getElementById('nom')?.focus(), 50); };
ACTIONS['arr-nom'] = el => { arr.nom = el.dataset.nom; versPlace(); };
ACTIONS['arr-valider'] = () => {
  const v = joli(document.getElementById('nom')?.value || '');
  if (!v) {
    if (arr.cands.length) { arr.nom = arr.cands[0].nom; return versPlace(); }
    toast('Écrivez le prénom du client.');
    return document.getElementById('nom')?.focus();
  }
  arr.nom = v;
  versPlace();
};
function versPlace() { arr.etape = 'ou'; render(); }
ACTIONS['arr-lieu'] = el => { arr.lieu = el.dataset.id; arr.x = arr.y = null; render(true); };
ACTIONS['arr-fini'] = () => enregistrer();
ACTIONS['arr-sansplace'] = () => { arr.x = arr.y = null; enregistrer(); };

async function enregistrer() {
  const c = {
    id: uid(), nom: arr.nom, texte: arr.texte || '', codes: arr.codes || [], photo: arr.photo || null,
    lieu: arr.x != null ? arr.lieu : null, x: arr.x ?? null, y: arr.y ?? null, arrive: new Date().toISOString(), rendu: null,
  };
  state.colis.push(c);
  arr.colisId = c.id;
  arr.etape = 'fini';
  await save();
  render();
}

// Toucher une photo d'endroit : place le point (en % pour rester juste quelle que soit la taille de l'écran).
ACTIONS.poser = (el, e) => {
  const r = el.getBoundingClientRect();
  const x = Math.round(((e.clientX - r.left) / r.width) * 1000) / 10;
  const y = Math.round(((e.clientY - r.top) / r.height) * 1000) / 10;
  if (x < 0 || x > 100 || y < 0 || y > 100) return;
  const cible = location.hash.startsWith('#place/') ? place : arr;
  cible.x = x; cible.y = y;
  poseAnim = true;
  navigator.vibrate?.(15);
  render(true);
};

// ---------- Endroits ----------
ACTIONS['lieu-nouveau'] = async el => {
  const f = await photo();
  if (!f) return;
  const l = { id: 'l' + uid(), nom: el.dataset.nom || `Endroit ${state.lieux.length + 1}`, photo: 'f' + uid() };
  await putFichier(l.photo, await reduire(f, 1600));
  state.lieux.push(l);
  await save();
  if (arr && arr.etape === 'ou') arr.lieu = l.id;
  if (place) place.lieu = l.id;
  render(true);
  if (location.hash === '#lieux') toast('Endroit ajouté. Vous pouvez changer son nom.');
};
ACTIONS['lieu-photo'] = async el => {
  const l = lieuPar(el.dataset.id);
  const f = await photo();
  if (!f || !l) return;
  const ok = !presents().some(c => c.lieu === l.id) || await confirmer({
    titre: 'Changer la photo ?', texte: 'Les colis déjà posés ici gardent leur point : vérifiez qu’ils sont toujours au bon endroit sur la nouvelle photo.', oui: 'Changer la photo',
  });
  if (!ok) return;
  const ancien = l.photo;
  l.photo = 'f' + uid();
  await putFichier(l.photo, await reduire(f, 1600));
  await save();
  await delFichier(ancien); oublier(ancien);
  render(true);
};
INPUTS['lieu-nom'] = el => {
  const l = lieuPar(el.dataset.id);
  if (l) { l.nom = el.value.trim() || l.nom; save(); }
};
ACTIONS['lieu-suppr'] = async el => {
  const l = lieuPar(el.dataset.id);
  if (!l) return;
  const n = presents().filter(c => c.lieu === l.id).length;
  if (!await confirmer({ titre: `Retirer « ${l.nom} » ?`, texte: n ? `${nbColis(n)} posé${n > 1 ? 's' : ''} ici n'aur${n > 1 ? 'ont' : 'a'} plus de place notée.` : '', oui: 'Retirer', danger: true })) return;
  for (const c of state.colis) if (c.lieu === l.id) { c.lieu = null; c.x = c.y = null; }
  state.lieux = state.lieux.filter(x => x !== l);
  await save();
  await delFichier(l.photo); oublier(l.photo);
  render(true);
};

function vueLieux() {
  return `${head('Mes endroits', '#reglages')}
    <p class="lead">Une photo pour chaque endroit où vous posez des colis. Si vous déplacez les meubles, reprenez la photo.</p>
    ${state.lieux.map(l => `<div class="card lieu">
      ${planHtml(l, autres(l.id))}
      <label class="field"><span>Nom de l'endroit</span><input type="text" value="${esc(l.nom)}" data-in="lieu-nom" data-id="${l.id}" autocapitalize="sentences"></label>
      <div class="deux"><button class="btn btn-soft" data-act="lieu-photo" data-id="${l.id}">${ic('camera')}Reprendre la photo</button>
      <button class="btn btn-line danger" data-act="lieu-suppr" data-id="${l.id}">${ic('trash')}Retirer</button></div>
    </div>`).join('')}
    <button class="btn btn-main espace" data-act="lieu-nouveau" data-nom="${state.lieux.length ? '' : 'Salon'}">${ic('plus')}Ajouter un endroit</button>
    <p class="aide">Par exemple : l'entrée, pour les très gros colis.</p>`;
}

// ---------- Un colis ----------
function vueColis(id) {
  const c = colisPar(id);
  if (!c) return `${head('Colis introuvable')}<p class="muted">Ce colis n'existe plus.</p>`;
  const l = lieuPar(c.lieu);
  return `${head('', c.rendu ? '#rendus' : '#')}
    <h1 class="nom-colis">${esc(c.nom || 'Sans nom')}</h1>
    <p class="meta">Arrivé ${depuis(c.arrive)}${c.rendu ? ` · rendu ${depuis(c.rendu)}` : ''}</p>
    ${c.rendu ? `<div class="card rendu-ok">${ic('check')}<span>Ce colis a été rendu.</span></div>` : ''}
    ${!c.rendu && l && c.x != null ? `<p class="ou-est">${ic('lieu')}${esc(l.nom)}</p>${planHtml(l, [{ x: c.x, y: c.y, cls: 'ici' }], { grand: true })}`
      : !c.rendu ? `<div class="card note-place"><p>Pas de place notée pour ce colis.</p><button class="btn btn-soft" data-go="#place/${c.id}">${ic('lieu')}Noter sa place</button></div>` : ''}
    ${!c.rendu ? memeClient(c) : ''}
    ${c.photo ? `<p class="kicker espace-s">L'étiquette</p><button class="etiq-btn" data-act="zoom"><img class="etiquette" data-file="${c.photo}" alt="Photo de l'étiquette"></button>` : ''}
    <div class="actions">
    ${c.rendu
      ? `<button class="btn btn-line" data-act="remettre" data-id="${c.id}">${ic('annuler')}Il n'a pas été rendu</button>`
      : `${c.codes.length ? `<button class="btn btn-soft" data-go="#verifier/${c.id}">${ic('scan')}Vérifier avec le code-barres</button>` : ''}
         <button class="btn btn-main" data-act="rendre" data-id="${c.id}">${ic('check')}Le client l'a récupéré</button>
         ${state.qr ? `<button class="btn btn-line" data-go="#affiche">${ic('coeur')}Montrer le QR code pourboire</button>` : ''}
         <div class="deux"><button class="btn btn-line" data-go="#place/${c.id}">${ic('lieu')}Changer de place</button>
         <button class="btn btn-line" data-go="#nom/${c.id}">${ic('edit')}Corriger le nom</button></div>`}
      <button class="btn btn-line danger" data-act="suppr" data-id="${c.id}">${ic('trash')}Supprimer ce colis</button>
    </div>`;
}

// Un même client peut avoir plusieurs colis : on le dit tout de suite, pour ne pas en oublier un.
function memeClient(c) {
  const k = simple(c.nom);
  const autresColis = presents().filter(x => x.id !== c.id && simple(x.nom) === k);
  if (!autresColis.length) return '';
  const n = autresColis.length;
  return `<div class="card meme-client"><p class="titre-ic">${ic('alert')}<b>${esc(prenomDe(c))} a aussi ${n === 1 ? 'un autre colis' : n + ' autres colis'}.</b></p>${autresColis.map(x => carteColis(x)).join('')}</div>`;
}

// Grand rond vert qui apparaît une seconde : le geste est fait.
function celebrer(texte) {
  return new Promise(res => {
    navigator.vibrate?.([30, 40, 30]);
    const d = document.createElement('div');
    d.className = 'celebre';
    d.innerHTML = fr(`<div class="rond-ok">${ic('check')}</div><p>${esc(texte)}</p>`);
    document.body.appendChild(d);
    setTimeout(() => { d.classList.add('part'); setTimeout(() => { d.remove(); }, 250); res(); }, reduit.matches ? 500 : 950);
  });
}

ACTIONS.zoom = el => el.classList.toggle('zoom');
ACTIONS.rendre = async el => {
  const c = colisPar(el.dataset.id);
  if (!c) return;
  c.rendu = new Date().toISOString();
  await save();
  recherche = '';
  arreterCamera();
  await celebrer(`Colis de ${prenomDe(c)} rendu`);
  sens = 'arriere';
  remplacer('#');
};
ACTIONS.remettre = async el => {
  const c = colisPar(el.dataset.id);
  if (!c) return;
  c.rendu = null;
  await save();
  toast(`Le colis de ${prenomDe(c)} est de nouveau dans la liste.`);
  render(true);
};
ACTIONS.suppr = async el => {
  const c = colisPar(el.dataset.id);
  if (!c || !await confirmer({ titre: 'Supprimer ce colis ?', texte: 'À faire seulement pour une erreur. Quand le client repart avec, touchez plutôt « Le client l’a récupéré ».', oui: 'Supprimer', danger: true })) return;
  state.colis = state.colis.filter(x => x !== c);
  await save();
  if (c.photo) { await delFichier(c.photo); oublier(c.photo); }
  remplacer('#');
};

// Changer de place
let place = null; // { id, lieu, x, y }
function vuePlace(id) {
  const c = colisPar(id);
  if (!c) return vueColis(id);
  if (!place || place.id !== id) place = { id, lieu: c.lieu, x: c.x, y: c.y };
  if (!state.lieux.length) return `${head('Sa place', '#colis/' + id)}
    <div class="card centre"><p class="gros">Prenez d'abord en photo l'endroit où vous posez les colis.</p>
    <button class="btn btn-main" data-act="lieu-nouveau" data-nom="Salon">${ic('camera')}Photographier le salon</button></div>`;
  const lieu = lieuPar(place.lieu) || state.lieux[0];
  if (place.lieu !== lieu.id) { place.lieu = lieu.id; place.x = place.y = null; }
  const pts = autres(lieu.id, id);
  if (place.x != null) pts.push({ x: place.x, y: place.y, cls: 'ici' });
  return `${head('', '#colis/' + id)}<h2 class="sans-haut">Où est le colis de ${esc(prenomDe(c))} ?</h2>
    <p class="lead">Touchez le nouvel endroit sur la photo.</p>
    ${ongletsLieux(lieu.id, 'place-lieu')}
    ${planHtml(lieu, pts, { poser: true, grand: true })}
    <button class="btn btn-main" data-act="place-ok" ${place.x == null ? 'disabled' : ''}>${ic('check')}C'est ici</button>`;
}
ACTIONS['place-lieu'] = el => { place.lieu = el.dataset.id; place.x = place.y = null; render(true); };
ACTIONS['place-ok'] = async () => {
  const c = colisPar(place.id);
  Object.assign(c, { lieu: place.lieu, x: place.x, y: place.y });
  place = null;
  await save();
  toast('Nouvelle place enregistrée.');
  retour('#colis/' + c.id);
};

// Corriger le nom
function vueNom(id) {
  const c = colisPar(id);
  if (!c) return vueColis(id);
  const cs = candidats(c.texte).filter(x => simple(x.nom) !== simple(c.nom));
  return `${head('Corriger le nom', '#colis/' + id)}
    ${c.photo ? `<img class="etiquette" data-file="${c.photo}" alt="Photo de l'étiquette">` : ''}
    ${cs.length ? `<p class="kicker">Lu sur l'étiquette</p><div class="cands">${cs.map(x => `<button class="cand" data-act="nom-choix" data-nom="${esc(x.nom)}"><b>${esc(x.nom)}</b></button>`).join('')}</div>` : ''}
    <label class="field" for="nom2"><span>Prénom et nom du client</span><input id="nom2" type="text" value="${esc(c.nom)}" autocomplete="off" autocapitalize="words"></label>
    <button class="btn btn-main" data-act="nom-ok" data-id="${id}">Enregistrer</button>`;
}
ACTIONS['nom-choix'] = el => { document.getElementById('nom2').value = el.dataset.nom; };
ACTIONS['nom-ok'] = async el => {
  const c = colisPar(el.dataset.id);
  const v = joli(document.getElementById('nom2').value);
  if (!v) return toast('Écrivez le prénom du client.');
  c.nom = v;
  await save();
  toast('Nom corrigé.');
  retour('#colis/' + c.id);
};

// ---------- Tous les colis sur la photo ----------
function vuePlan() {
  const ps = presents();
  const sans = ps.filter(c => !lieuPar(c.lieu) || c.x == null);
  if (!ps.length) return `${head('Où sont mes colis ?')}<div class="card vide-accueil"><b>Aucun colis en ce moment.</b></div>`;
  return `${head('Où sont mes colis ?')}
    <p class="lead">${nbColis(ps.length)} chez vous. Touchez un prénom pour voir le colis.</p>
    ${state.lieux.map(l => {
      const ici = ps.filter(c => c.lieu === l.id && c.x != null);
      if (!ici.length) return '';
      return `<h2>${esc(l.nom)} <span class="muted petit">${nbColis(ici.length)}</span></h2>${planHtml(l, ici.map(c => ({ x: c.x, y: c.y, txt: prenomDe(c), id: c.id })), { grand: true })}`;
    }).join('')}
    ${sans.length ? `<h2>Sans place notée</h2>${sans.map(c => carteColis(c, { plan: false })).join('')}` : ''}
    <h2>La liste</h2>
    <div class="list">${[...ps].sort((a, b) => simple(a.nom).localeCompare(simple(b.nom))).map(c => `<button class="row" data-go="#colis/${c.id}"><span class="grow"><span class="t">${esc(c.nom)}</span><span class="s">${lieuPar(c.lieu) ? esc(lieuPar(c.lieu).nom) + ' · ' : ''}arrivé ${depuis(c.arrive)}</span></span>${ic('chev', 'chev')}</button>`).join('')}</div>`;
}

// ---------- Scanner un colis ----------
let camera = null; // { stream, timer }
function arreterCamera() {
  if (!camera) return;
  clearInterval(camera.timer);
  camera.stream?.getTracks().forEach(t => t.stop());
  camera = null;
}

function vueVerifier(id) {
  const c = id ? colisPar(id) : null;
  return `${head(c ? `Vérifier le colis de ${prenomDe(c)}` : 'Scanner un colis', c ? '#colis/' + c.id : '#')}
    <p class="lead">${c ? 'Visez le code-barres du colis que vous allez donner.' : 'Visez le code-barres d’un colis pour savoir à qui il est.'}</p>
    <div class="cam"><video id="video" playsinline muted></video><div class="viseur"></div></div>
    <div id="verdict" class="verdict attente"><span class="roue"></span>Je cherche un code-barres…</div>
    <button class="btn btn-line" data-act="scan-photo">${ic('camera')}Prendre le code-barres en photo</button>`;
}

async function demarrerCamera(id) {
  const v = document.getElementById('video');
  if (!v) return;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    if (!document.getElementById('video')) { stream.getTracks().forEach(t => t.stop()); return; }
    v.srcObject = stream;
    await v.play();
    const cv = document.createElement('canvas');
    let occupe = false;
    camera = {
      stream, timer: setInterval(async () => {
        if (occupe || !v.videoWidth) return;
        occupe = true;
        try {
          cv.width = v.videoWidth; cv.height = v.videoHeight;
          const g = cv.getContext('2d', { willReadFrequently: true });
          g.drawImage(v, 0, 0);
          const codes = await codesDe(g.getImageData(0, 0, cv.width, cv.height));
          if (codes.length) verdict(codes, id);
        } catch (e) { console.warn(e); }
        occupe = false;
      }, 350),
    };
  } catch (e) {
    const el = document.getElementById('verdict');
    if (el) { el.className = 'verdict'; el.innerHTML = fr(`${ic('alert')}<span>La caméra ne s'ouvre pas ici. Touchez « Prendre le code-barres en photo ».</span>`); }
  }
}

ACTIONS['scan-photo'] = async () => {
  const id = location.hash.split('/')[1];
  const f = await photo();
  if (!f) return;
  const el = document.getElementById('verdict');
  if (el) { el.className = 'verdict attente'; el.innerHTML = '<span class="roue"></span>Je lis le code-barres…'; }
  const codes = await codesDe(f).catch(() => []);
  if (codes.length) verdict(codes, id);
  else if (el) { el.className = 'verdict non'; el.innerHTML = fr(`${ic('alert')}<span>Je n'ai pas trouvé de code-barres. Reprenez la photo plus près.</span>`); }
};

let dernierVerdict = '';
function verdict(codes, id) {
  const el = document.getElementById('verdict');
  if (!el) return;
  const ps = presents();
  const trouve = ps.find(c => c.codes.some(a => codes.some(b => memeCode(a, b))));
  const voulu = id ? colisPar(id) : null;
  let cls, html;
  if (voulu && trouve && trouve.id === voulu.id) {
    cls = 'oui';
    html = `${ic('check')}<span><b>C'est bien le colis de ${esc(voulu.nom)}.</b></span>`;
    html += `<button class="btn btn-main" data-act="rendre" data-id="${voulu.id}">${ic('check')}Le client l'a récupéré</button>`;
    const n = presents().filter(x => x.id !== voulu.id && simple(x.nom) === simple(voulu.nom)).length;
    if (n) html += `<span class="aussi">${esc(prenomDe(voulu))} a aussi ${n === 1 ? 'un autre colis' : n + ' autres colis'} chez vous.</span>`;
  } else if (voulu && trouve) {
    cls = 'non';
    html = `${ic('alert')}<span><b>Attention : ce n'est pas le bon colis.</b> Celui-ci est pour ${esc(trouve.nom)}.</span>`;
  } else if (trouve) {
    cls = 'oui';
    html = `${ic('check')}<span>Ce colis est pour <b>${esc(trouve.nom)}</b>.</span><button class="btn btn-main" data-go="#colis/${trouve.id}">Voir ce colis</button>`;
  } else {
    cls = 'non';
    html = `${ic('alert')}<span>${voulu ? '<b>Ce code n’est pas celui de ce colis.</b> ' : ''}Ce code-barres n'est dans aucun de vos colis. Essayez un autre code de l'étiquette.</span>`;
  }
  const cle = cls + (trouve?.id || '') + codes.join();
  if (cle === dernierVerdict && el.className.includes(cls)) return;
  dernierVerdict = cle;
  el.className = 'verdict ' + cls;
  el.innerHTML = fr(html);
  if (cls === 'oui') { navigator.vibrate?.(80); arreterCamera(); }
  else navigator.vibrate?.([60, 60, 60]);
}

// ---------- Colis rendus ----------
function vueRendus() {
  const rs = rendus();
  return `${head('Colis rendus')}
    <p class="lead">Les colis rendus ces 30 derniers jours. Une erreur ? Ouvrez le colis et touchez « Il n'a pas été rendu ».</p>
    ${rs.length ? `<div class="list">${rs.map(c => `<button class="row" data-go="#colis/${c.id}"><span class="grow"><span class="t">${esc(c.nom)}</span><span class="s">Rendu ${depuis(c.rendu)}</span></span>${ic('chev', 'chev')}</button>`).join('')}</div>`
      : `<div class="card vide-accueil"><b>Aucun colis rendu pour l'instant.</b></div>`}`;
}

// ---------- Pourboire ----------
function vueAffiche() {
  if (state.qr) return `${head('Pourboire')}
    <p class="lead">Tournez l'écran vers le client : il scanne le code avec son téléphone s'il veut vous laisser un pourboire.</p>
    <div class="affiche qr">
      <p class="aff-titre">Merci d'être passé&nbsp;!</p>
      <div class="qr-cadre"><img data-file="${state.qr.fichier}" alt="QR code de pourboire Pickme"></div>
      <p class="aff-texte">Content du service ? Scannez ce code pour laisser un pourboire à votre voisin-relais.</p>
      <p class="aff-petit">Ce n'est pas obligatoire. Bonne journée&nbsp;!</p>
    </div>
    <button class="lien-bas" data-act="qr-ajout">Changer le QR code</button>`;
  return `${head('Pourboire')}
    <p class="lead">Pickme vous donne un QR code de pourboire : le client le scanne avec son téléphone s'il veut vous remercier. Ajoutez-le ici une seule fois, et vous pourrez le montrer en un toucher.</p>
    <div class="card etapes-qr"><ol>
      <li>Dans l'application <b>Pickme</b>, ouvrez votre <b>QR code de pourboire</b> (dans la partie qui parle des pourboires ou de vos gains).</li>
      <li>Faites une <b>capture d'écran</b> : appuyez en même temps sur le bouton marche et le bouton volume bas.</li>
      <li>Revenez ici, touchez le bouton ci-dessous et choisissez la capture.</li>
    </ol>
    <button class="btn btn-main" data-act="qr-ajout">${ic('plan')}Choisir la capture d'écran</button></div>
    <p class="aide">Pickme conseille aussi d'imprimer ce QR code et de le coller sur les colis.</p>`;
}
ACTIONS['qr-ajout'] = async () => {
  const f = await photo(true);
  if (!f) return;
  toast('Je cherche le QR code…');
  const r = await qrDe(f).catch(() => null);
  if (!r) return toast('Je ne trouve pas de QR code sur cette image. Essayez une autre capture.');
  const ancien = state.qr?.fichier;
  const fichier = 'qr' + uid();
  await putFichier(fichier, r.image);
  state.qr = { fichier, texte: r.texte };
  await save();
  if (ancien) { await delFichier(ancien); oublier(ancien); }
  toast('QR code enregistré.');
  render(true);
};

// ---------- Réglages ----------
const TAILLES = [['normal', 'Normal'], ['grande', 'Grand'], ['tres', 'Très grand']];
function vueReglages() {
  const nr = rendus().length;
  return `${head('Réglages')}
    <h2>Taille du texte</h2>
    <div class="choix3">${TAILLES.map(([k, t]) => `<button class="${state.reglages.taille === k ? 'on' : ''}" data-act="taille" data-k="${k}"><span style="font-size:${k === 'normal' ? 1 : k === 'grande' ? 1.15 : 1.3}em">Aa</span>${t}</button>`).join('')}</div>
    <h2>Mes endroits</h2>
    <button class="row carte-row" data-go="#lieux">${ic('plan')}<span class="grow"><span class="t">Photos des endroits</span><span class="s">${state.lieux.length ? state.lieux.map(l => esc(l.nom)).join(', ') : 'Aucune photo pour l’instant'}</span></span>${ic('chev', 'chev')}</button>
    <h2>Ordinateur de votre fils</h2>
    ${blocPc()}
    <h2>Mémoire</h2>
    <p class="lead">Les colis rendus sont oubliés tout seuls après 30 jours.</p>
    ${nr ? `<button class="btn btn-line" data-act="vider-rendus">${ic('trash')}Oublier les ${nr} colis rendus maintenant</button>` : ''}
    <div class="apropos">
      <p>Tout reste dans votre téléphone : rien n'est envoyé sur internet, même la lecture des étiquettes.</p>
      <p class="muted">Mes colis · version ${VERSION.split('-')[1]}</p>
    </div>`;
}
ACTIONS.taille = async el => {
  state.reglages.taille = el.dataset.k;
  document.documentElement.dataset.taille = el.dataset.k;
  await save();
  render(true);
};
ACTIONS['vider-rendus'] = async () => {
  if (!await confirmer({ titre: 'Oublier les colis rendus ?', texte: 'Ils disparaîtront de la liste « Colis rendus ».', oui: 'Oublier', danger: true })) return;
  for (const c of rendus()) if (c.photo) { await delFichier(c.photo); oublier(c.photo); }
  state.colis = presents();
  await save();
  toast('C’est fait.');
  render(true);
};
ACTIONS.accueil = () => { arr = null; sens = 'arriere'; remplacer('#'); };

// ---------- Aiguillage ----------
function vue() {
  const [ecran, id] = location.hash.slice(1).split('/');
  switch (ecran) {
    case 'arrivee': return vueArrivee();
    case 'colis': return vueColis(id);
    case 'place': return vuePlace(id);
    case 'nom': return vueNom(id);
    case 'plan': return vuePlan();
    case 'verifier': return vueVerifier(id);
    case 'lieux': return vueLieux();
    case 'rendus': return vueRendus();
    case 'affiche': return vueAffiche();
    case 'reglages': return vueReglages();
    default: return vueAccueil();
  }
}

// Sens de la transition : « avant » quand on ouvre un écran, « arriere » quand on revient.
let sens = 'avant', derniere = location.hash;
const reduit = matchMedia('(prefers-reduced-motion: reduce)');
let poseAnim = false; // le point qu'elle vient de poser tombe sur la photo

function dessiner(garderScroll) {
  if (window.__sensArriere) { sens = 'arriere'; window.__sensArriere = false; }
  const change = location.hash !== derniere;
  derniere = location.hash;
  if (change && !garderScroll && document.startViewTransition && !reduit.matches && !document.hidden) {
    document.documentElement.dataset.sens = sens;
    const t = document.startViewTransition(() => peindre(garderScroll, true));
    for (const p of [t.ready, t.finished, t.updateCallbackDone]) p?.catch(() => {}); // transition sautée : rien de grave
  } else peindre(garderScroll, change);
  sens = 'avant';
}

function peindre(garderScroll, entree) {
  arreterCamera();
  dernierVerdict = '';
  const y = window.scrollY;
  let html;
  try { html = vue(); } catch (e) {
    console.error(e);
    html = `<div class="card espace"><b>Un souci est survenu sur cet écran.</b><p class="muted">${esc(e.message)}</p><button class="btn btn-main" data-act="accueil">Revenir à l'accueil</button></div>`;
  }
  app.innerHTML = fr(html);
  app.classList.toggle('entree', !!entree && !reduit.matches);
  poseAnim = false;
  window.scrollTo(0, garderScroll ? y : 0);
  hydrater(app);
  if (location.hash.startsWith('#verifier')) demarrerCamera(location.hash.split('/')[1]);
  if (location.hash.startsWith('#place/') === false) place = null;
}
setRender(dessiner);

// Clics : data-go change d'écran, data-act lance une action.
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if (g) { e.preventDefault(); return go(g.dataset.go); }
  const a = e.target.closest('[data-act]');
  if (a && ACTIONS[a.dataset.act] && !a.disabled) { e.preventDefault(); ACTIONS[a.dataset.act](a, e); }
});
document.addEventListener('input', e => {
  const f = e.target.closest('[data-in]');
  if (f && INPUTS[f.dataset.in]) INPUTS[f.dataset.in](f);
});
// Entrée dans le champ du nom = Continuer
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'nom') ACTIONS['arr-valider']();
  if (e.target.id === 'nom2') ACTIONS['nom-ok'](document.querySelector('[data-act="nom-ok"]'));
  if (e.target.id === 'q') e.target.blur();
});
window.addEventListener('popstate', () => { sens = 'arriere'; render(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) arreterCamera(); else if (location.hash.startsWith('#verifier')) demarrerCamera(location.hash.split('/')[1]); });

// ---------- Démarrage ----------
(async () => {
  try {
    await charger();
  } catch (e) {
    app.innerHTML = `<div class="card espace"><b>Impossible d'ouvrir vos données.</b><p class="muted">${esc(e.message)}</p></div>`;
    return;
  }
  document.documentElement.dataset.taille = state.reglages.taille;
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();

// Pour les essais automatiques
window.__colis = { state: () => state, candidats, codesDe, lireEtiquette };
