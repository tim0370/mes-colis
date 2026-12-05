// Lecture de l'étiquette, dans le téléphone, sans internet :
// - le texte avec Tesseract (lib/tesseract, licence Apache 2.0, français),
// - les codes-barres avec ZXing (lib/zxing, licence MIT).
// Puis candidats() devine qui est le destinataire.
import { PRENOMS } from './prenoms.js';
import { simple, joli } from './ui.js';
import { prepareZXingModule, readBarcodes } from '../lib/zxing/reader/index.js';

const ici = p => new URL(p, import.meta.url).href;

// ---------- Codes-barres ----------
let zxPret = null;
function zxing() {
  if (!zxPret) {
    zxPret = prepareZXingModule({
      overrides: { locateFile: (p, prefix) => p.endsWith('.wasm') ? ici('../lib/zxing/zxing_reader.wasm') : prefix + p },
      fireImmediately: true,
    });
  }
  return zxPret;
}

// Tous les codes lisibles d'une image (photo de l'étiquette ou image de la caméra).
export async function codesDe(image) {
  await zxing();
  const res = await readBarcodes(image, { tryHarder: true, formats: [], maxNumberOfSymbols: 8 });
  return [...new Set(res.filter(r => r.isValid && r.text && r.text.trim().length >= 6).map(r => r.text.trim()))];
}

// QR code de pourboire Pickme, trouvé sur une capture d'écran : renvoie { texte, image } avec l'image recadrée sur le QR code.
export async function qrDe(fichier) {
  await zxing();
  const res = (await readBarcodes(fichier, { tryHarder: true, formats: ['QRCode'], maxNumberOfSymbols: 1 })).filter(r => r.isValid);
  if (!res.length) return null;
  const p = res[0].position;
  const xs = [p.topLeft.x, p.topRight.x, p.bottomLeft.x, p.bottomRight.x], ys = [p.topLeft.y, p.topRight.y, p.bottomLeft.y, p.bottomRight.y];
  const bm = await createImageBitmap(fichier);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  const m = Math.max(w, h) * 0.1;
  const sx = Math.max(0, x0 - m), sy = Math.max(0, y0 - m);
  const sw = Math.min(bm.width - sx, w + 2 * m), sh = Math.min(bm.height - sy, h + 2 * m);
  const cv = document.createElement('canvas');
  cv.width = 600; cv.height = Math.round(600 * sh / sw);
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(bm, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
  const image = await new Promise(r => cv.toBlob(r, 'image/png'));
  return { texte: res[0].text, image };
}

// Deux codes sont « les mêmes » s'ils sont égaux sans les espaces et majuscules
// (certains lecteurs ajoutent un préfixe : on accepte qu'un long code contienne l'autre).
const net = s => String(s).replace(/[^0-9a-z]/gi, '').toUpperCase();
export function memeCode(a, b) {
  const x = net(a), y = net(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [c, l] = x.length < y.length ? [x, y] : [y, x];
  return c.length >= 10 && l.includes(c);
}

// ---------- Texte ----------
let tess = null;
function chargerScript(src) {
  return new Promise((res, rej) => {
    if (window.Tesseract) return res();
    const s = document.createElement('script');
    s.src = src;
    s.onload = res;
    s.onerror = () => rej(new Error('Lecteur introuvable'));
    document.head.appendChild(s);
  });
}
// Préparé dès qu'elle ouvre « Un colis arrive », pour que la lecture soit prête quand la photo arrive.
export function preparer() {
  if (!tess) {
    tess = (async () => {
      await chargerScript(ici('../lib/tesseract/tesseract.min.js'));
      return window.Tesseract.createWorker('fra', 1, {
        workerPath: ici('../lib/tesseract/worker.min.js'),
        corePath: ici('../lib/tesseract/core'),
        langPath: ici('../lib/tesseract/lang'),
        gzip: true,
        cacheMethod: 'none',
        workerBlobURL: false,
      });
    })();
    tess.catch(() => { tess = null; });
  }
  return tess;
}

// Image tournée d'un quart de tour (0, 90, 180, 270) dans un canvas, en gris et plus contrastée.
async function versCanvas(fichier, angle, max = 2000) {
  const bm = await createImageBitmap(fichier);
  const k = Math.min(1, max / Math.max(bm.width, bm.height));
  const w = Math.round(bm.width * k), h = Math.round(bm.height * k);
  const droit = angle % 180 === 0;
  const cv = document.createElement('canvas');
  cv.width = droit ? w : h;
  cv.height = droit ? h : w;
  const g = cv.getContext('2d');
  g.filter = 'grayscale(1) contrast(1.35)';
  g.translate(cv.width / 2, cv.height / 2);
  g.rotate(angle * Math.PI / 180);
  g.drawImage(bm, -w / 2, -h / 2, w, h);
  return cv;
}

// Lit l'étiquette. Si rien qui ressemble à un nom n'est trouvé, on retourne la photo (étiquette de travers).
export async function lireEtiquette(fichier) {
  const w = await preparer();
  let meilleur = { texte: '', cands: [] };
  for (const angle of [0, 90, 270, 180]) {
    const cv = await versCanvas(fichier, angle);
    const { data } = await w.recognize(cv);
    const texte = (data.text || '').trim();
    const cands = candidats(texte);
    if (cands.length && cands[0].score >= 4) return { texte, cands };
    if (cands.length > meilleur.cands.length || (!meilleur.texte && texte)) meilleur = { texte, cands };
  }
  return meilleur;
}

// ---------- Qui est le destinataire ? ----------
const MOTS_DEST = /(ship\s*to|deliver\s*to|destinataire|livrer\s*a|livraison\s*a|recipient|consignee|\bto\s*:|\ba\s*:)/i;
const MOTS_EXP = /(ship\s*from|\bfrom\b|exp[ée]diteur|sender|retour|return|shipper)/i;
// Mots qui ne sont jamais un nom de personne sur une étiquette.
const PAS_UN_NOM = new Set(`ups standard express saver colissimo chronopost dhl gls dpd fedex tnt relais colis mondial pickme amazon vinted shein temu zalando cdiscount fnac
leboncoin aliexpress zara asos france fr fra rue avenue av bd boulevard chemin allee impasse place route lieu dit residence batiment bat appartement apt etage cedex bp
cs tel phone poids weight kg ref reference tracking suivi numero no nr date pays country sas sarl sa eurl ltd gmbh inc srl bv logistics logistique entrepot warehouse
service client order commande colis parcel package pkg billing bill edi of de du des la le les et pour par sur avec chez mr mme mlle monsieur madame m to from ship deliver
point retrait shop store hub center centre cedex zone za zi parc nord sud est ouest saint st ste`.split(/\s+/));

const mots = ligne => (ligne.match(/[\p{L}][\p{L}'-]*/gu) || []).filter(m => m.replace(/['-]/g, '').length >= 2);

export function candidats(texte) {
  const lignes = String(texte || '').split(/\n+/).map(l => l.trim()).filter(Boolean);
  const res = [];
  let bonus = [], malus = 0;
  const cp = lignes.map(l => /\b\d{5}\b/.test(l)); // lignes avec un code postal
  lignes.forEach((l, i) => {
    const s = simple(l);
    if (MOTS_DEST.test(s)) { bonus = [3, 2, 1]; malus = 0; if (!/:\s*\S/.test(l)) return; }
    else if (MOTS_EXP.test(s)) { malus = 3; bonus = []; if (!/:\s*\S/.test(l)) return; }
    const b = bonus.shift() || 0;
    if (malus) malus--;
    const ms = mots(l.replace(/^.*?(ship\s*to|destinataire|livrer\s*à|to)\s*:\s*/i, ''));
    const garde = ms.filter(m => !PAS_UN_NOM.has(simple(m)));
    if (!garde.length || garde.length > 4) return;
    // Un chiffre : une adresse ou une référence, pas un nom.
    if (/\d/.test(l)) return;
    let score = b - (malus ? 3 : 0);
    const prenom = garde.find(m => PRENOMS.has(simple(m).replace(/'/g, '')));
    if (prenom) score += 4;
    // Le nom est souvent 1 à 3 lignes au-dessus du code postal.
    if (cp.slice(i + 1, i + 4).some(Boolean)) score += 1;
    if (garde.length >= 2 && garde.length <= 3) score += 1;
    if (garde.some(m => m.replace(/['-]/g, '').length < 3) && !prenom) score -= 1;
    if (score < 1) return;
    // Le prénom en premier : « MARTIN JULIE » -> « Julie Martin »
    let ordre = garde.slice(0, 3);
    if (prenom && ordre[0] !== prenom) ordre = [prenom, ...ordre.filter(m => m !== prenom)];
    const nom = joli(ordre.join(' '));
    if (nom.length < 3) return;
    res.push({ nom, prenom: prenom ? joli(prenom) : '', score });
  });
  const vus = new Set();
  res.sort((a, b) => b.score - a.score);
  const seuil = res.length ? Math.max(2, res[0].score - 5) : 0;
  return res.filter(c => c.score >= seuil).filter(c => {
    const k = simple(c.nom);
    if (vus.has(k)) return false;
    vus.add(k);
    return true;
  }).slice(0, 3);
}
