// Archives des cellules — interface joueurs et MJ
{
const app = document.getElementById('app');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const api = window.API_OVERRIDE || window.createApi(window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey));

/* ------------------------------------------------------------ état */
const D = { msgs: [], prep: {}, dossiers: [], illus: [], badges: {}, groupes: [], agents: [], secrets: {}, ops: [], seances: [], aides: [], notesC: {}, notePerso: '', profils: [] };
const U = { uid: null, profil: null, discord: '', state: 'loading', err: '', group: null, view: 'tableau', op: null, agent: null, lb: null, filter: 'all', lastLoad: 0, preview: null, savedGroup: null };
const VIEWS = [['tableau', 'Tableau'], ['agents', 'Agents'], ['operations', 'Opérations'], ['notes', 'Notes'], ['aides', 'Aides de jeu']];
const STATS = ['FOR', 'CON', 'DEX', 'INT', 'POU', 'CHA'];
const BASE_SK = [['Armes à feu', 20], ['Athlétisme', 30], ['Bureaucratie', 10], ['Combat à mains nues', 40], ['Combat au contact', 30], ['Comptabilité', 10], ['Conduite', 20], ['Criminologie', 10], ['Déguisement', 10], ['Discrétion', 10], ['Engins lourds', 10], ['Esquive', 30], ['Fouille', 20], ['Natation', 20], ['Occultisme', 10], ['Orientation', 10], ['Persuasion', 20], ['Premiers soins', 10], ['Psychothérapie', 10], ['Renseignement humain', 10], ['Survie', 10], ['Vigilance', 20]];

const realMJ = () => U.profil && U.profil.role === 'mj';
const isMJ = () => realMJ() && !U.preview;
const G = () => U.group;
const agentById = id => D.agents.find(a => a.id === id);
const groupById = id => D.groupes.find(g => g.id === id) || { id, nom: '—', monde: '', annee: '' };
const groupLabel = g => g.nom + (g.annee ? ' · ' + g.annee : '');
const opById = id => D.ops.find(o => o.id === id);
const codeName = d => [d.cellule && 'Cellule ' + d.cellule, d.alias && 'Agent ' + d.alias].filter(Boolean).join(' – ');
const myAgent = () => U.preview ? agentById(U.preview) : D.agents.find(a => a.joueur === U.uid);
const playerOf = a => (D.profils.find(p => p.id === a.joueur) || {}).discord || '';
const canEdit = a => !U.preview && (isMJ() || a.joueur === U.uid);
const groupAgents = () => D.agents.filter(a => a.groupe === G());
const groupOps = () => D.ops.filter(o => o.groupe === G() && (!U.preview || o.statut !== 'verrouillee'));
const groupAides = () => D.aides.filter(h => h.groupe === G() && (!U.preview || (h.visible && (!h.operation || (opById(h.operation) || {}).statut !== 'verrouillee'))));
const dureeTxt = s => s.duree ? ' · ' + s.duree + ' de jeu' : '';
const seancesOf = id => D.seances.filter(s => s.operation === id).sort((a, b) => a.numero - b.numero);

/* ------------------------------------------------------------ outils */
const num = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; };
const str = (v, d = '') => typeof v === 'string' ? v : d;
const arr = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];
const bools = v => [0, 1, 2].map(i => !!(Array.isArray(v) && v[i]));
function norm(d) {
  d = d && typeof d === 'object' ? d : {};
  const st = d.stats || {}, stats = {};
  STATS.forEach(k => { stats[k] = num(st[k], 10); });
  const pvMax = Math.ceil((stats.FOR + stats.CON) / 2);
  return {
    name: str(d.name, 'Agent sans nom'), prof: str(d.prof), cellule: str(d.cellule), alias: str(d.alias), stats,
    pv: { cur: num(d.pv && d.pv.cur, pvMax), max: num(d.pv && d.pv.max, pvMax) },
    vol: { cur: num(d.vol && d.vol.cur, stats.POU), max: num(d.vol && d.vol.max, stats.POU) },
    motiv: str(d.motiv), liens: arr(d.liens).map(l => ({ n: str(l.n), s: num(l.s, 0) })),
    comps: Array.isArray(d.comps) ? arr(d.comps).map(c => ({ n: str(c.n), v: num(c.v, 0) })) : BASE_SK.map(([n, v]) => ({ n, v })),
    armes: arr(d.armes).map(w => ({ n: str(w.n), c: str(w.c), d: str(w.d), p: str(w.p) })),
    equip: str(d.equip), bless: str(d.bless), bio: str(d.bio),
    violence: bools(d.violence), impuiss: bools(d.impuiss),
  };
}
const fmtD = d => d ? new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const fmtDT = d => new Date(d).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const toLocalInput = d => { if (!d) return ''; const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
const today = () => toLocalInput(new Date()).slice(0, 10);
const initials = s => esc(String(s || '?').replace(/[^\p{L}\d]/gu, '').slice(0, 2).toUpperCase() || '?');
const statusStamp = s => s === 'terminee' ? '<span class="stamp dim">Classée</span>' : s === 'en_cours' ? '<span class="stamp">En cours</span>' : '<span class="stamp dim">Verrouillée</span>';
const SIL = '<svg viewBox="0 0 80 100" aria-hidden="true"><rect width="80" height="100" fill="#7d8274"/><circle cx="40" cy="38" r="17" fill="#5d6256"/><path d="M8 100 C10 72 26 62 40 62 S70 72 72 100Z" fill="#5d6256"/></svg>';
const okImg = u => typeof u === 'string' && (u.startsWith('data:image/') || u.startsWith('https://'));
const okMedia = u => okImg(u) || (typeof u === 'string' && u.startsWith('data:audio/'));
const isAudio = h => /\.(ogg|oga|opus|mp3|m4a|aac|wav|weba)$/i.test(String((h && h.image) || '').split('?')[0]);
const TAPE = '<svg class="tape" viewBox="0 0 120 76" aria-hidden="true"><rect x="2" y="2" width="116" height="72" rx="6" fill="#2b2d28"/><rect x="12" y="10" width="96" height="30" rx="3" fill="#efe3b8"/><circle cx="38" cy="25" r="9" fill="#2b2d28"/><circle cx="82" cy="25" r="9" fill="#2b2d28"/><circle cx="38" cy="25" r="3" fill="#efe3b8"/><circle cx="82" cy="25" r="3" fill="#efe3b8"/><path d="M30 74 L38 52 H82 L90 74" fill="#45483f"/><text x="60" y="66" text-anchor="middle" font-family="Courier Prime,monospace" font-size="9" fill="#efe3b8">AUDIO</text></svg>';
const portrait = (a, cls) => okImg(a.portrait) ? `<img class="${cls || ''}" src="${esc(a.portrait)}" alt="Portrait de ${esc(a.data.name)}">` : (cls ? `<span class="${cls}">${SIL}</span>` : SIL);

let toastT;
function toast(msg, err) {
  const t = document.getElementById('toast'); t.textContent = msg; t.classList.toggle('err', !!err); t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), err ? 4000 : 1100);
}
const fail = e => { console.error(e); toast('Erreur : ' + (e && e.message || 'enregistrement impossible'), true); };
const timers = {};
function later(key, fn, ms = 700) {
  clearTimeout(timers[key]);
  timers[key] = setTimeout(() => { delete timers[key]; Promise.resolve().then(fn).then(() => toast('Enregistré')).catch(fail); }, ms);
}
async function run(fn, msg) { try { await fn(); if (msg) toast(msg); } catch (e) { fail(e); } }

function dataUrlFile(url, name) {
  const [head, b64] = url.split(','), type = (head.match(/data:([^;]+)/) || [])[1] || 'image/jpeg';
  const bin = atob(b64), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return new File([buf], name || 'piece.jpg', { type });
}
async function importIllus(op, seIds, list) {
  let k = 0;
  for (const i of list || []) {
    const se = i.seance ? seIds[i.seance] || null : null; if (i.seance && !se) continue;
    await api.creerIllustration({ operation: op, seance: se, legende: i.legende || '', ordre: Number.isFinite(i.ordre) ? i.ordre : k++ }, okImg(i.image) ? dataUrlFile(i.image, i.fichier) : null);
  }
}
async function importOperation(x) {
  const op = x.operation, groupe = x.groupe && D.groupes.some(g => g.id === x.groupe) ? x.groupe : G();
  const o = await api.creerOp({ groupe, titre: op.titre || 'Opération', statut: op.statut || 'verrouillee', periode: op.periode || '', resume: op.resume || '', ordre: Number.isFinite(op.ordre) ? op.ordre : groupOps().length });
  for (const s of x.seances || []) await api.creerSeance({ operation: o.id, numero: s.numero || 1, date: s.date || null, compte_rendu: s.compte_rendu || '', ...(s.duree ? { duree: s.duree } : {}) });
  const seIds = {}; (await api.seances()).filter(s => s.operation === o.id).forEach(s => { seIds[s.numero] = s.id; });
  await importIllus(o.id, seIds, x.illustrations);
  for (const h of x.aides || []) await api.creerAide({ groupe, operation: o.id, titre: h.titre || 'Pièce', visible: !!h.visible }, okMedia(h.image) ? dataUrlFile(h.image, h.fichier) : null);
  return o;
}
async function importComplement(x) {
  const nom = String(x.complement_pour).trim().toLowerCase();
  const o = D.ops.find(y => y.titre.trim().toLowerCase() === nom && (!x.groupe || y.groupe === x.groupe)) || D.ops.find(y => y.titre.trim().toLowerCase() === nom);
  if (!o) throw new Error('Opération « ' + x.complement_pour + ' » introuvable');
  if (x.statut && ['verrouillee', 'en_cours', 'terminee'].includes(x.statut)) await api.majOp(o.id, { statut: x.statut });
  for (const s of x.seances || []) {
    const f = { date: s.date || null, compte_rendu: s.compte_rendu || '', ...(s.duree ? { duree: s.duree } : {}), ...(s.suite !== undefined ? { suite: s.suite } : {}) };
    const ex = seancesOf(o.id).find(y => y.numero === (s.numero || 1));
    if (ex) await api.majSeance(ex.id, f); else await api.creerSeance({ operation: o.id, numero: s.numero || 1, ...f });
  }
  const seIds = {}; (await api.seances()).filter(s => s.operation === o.id).forEach(s => { seIds[s.numero] = s.id; });
  await importIllus(o.id, seIds, x.illustrations);
  const deja = new Set(D.aides.filter(h => h.operation === o.id).map(h => h.titre.trim().toLowerCase()));
  for (const h of x.aides || []) if (!deja.has(String(h.titre || '').trim().toLowerCase()))
    await api.creerAide({ groupe: o.groupe, operation: o.id, titre: h.titre || 'Pièce', visible: !!h.visible }, okMedia(h.image) ? dataUrlFile(h.image, h.fichier) : null);
  return o;
}
async function badgeImage(file) {
  const bmp = await createImageBitmap(file), r = Math.min(1, 1000 / bmp.height, 800 / bmp.width);
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const webp = c.toDataURL('image/webp', .86);
  return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png');
}
async function imageFile(file, maxW, maxH, crop) {
  const bmp = await createImageBitmap(file);
  let W, H, sx = 0, sy = 0, sw = bmp.width, sh = bmp.height;
  if (crop) { W = maxW; H = maxH; const r = Math.max(W / sw, H / sh); sw = W / r; sh = H / r; sx = (bmp.width - sw) / 2; sy = (bmp.height - sh) / 2; }
  else { const r = Math.min(1, maxW / sw, maxH / sh); if (r === 1 && file.size < 1.5e6) return file; W = Math.round(sw * r); H = Math.round(sh * r); }
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  c.getContext('2d').drawImage(bmp, sx, sy, sw, sh, 0, 0, W, H);
  if (crop) return c.toDataURL('image/jpeg', .82);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .88));
  return new File([blob], (file.name || 'image').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
}

/* ------------------------------------------------------------ données */
async function reload() {
  U.profil = await api.profil(U.uid);
  if (!U.profil || U.profil.role === 'attente') { U.state = 'pending'; return; }
  if (U.profil.role === 'refuse') { U.state = 'refuse'; return; }
  const [g, a, o, s, h, n, p, il] = await Promise.all([api.groupes(), api.agents(), api.operations(), api.seances(), api.aides(), api.notesCommunes(), api.profils(), api.illustrations ? api.illustrations().catch(() => []) : []]);
  D.illus = il;
  D.dossiers = api.dossiersPerso ? await api.dossiersPerso().catch(() => []) : [];
  D.msgs = api.messages ? await api.messages().catch(() => []) : [];
  D.prep = Object.fromEntries((api.preparations ? await api.preparations().catch(() => []) : []).map(x => [x.joueur, x.coches || []]));
  D.groupes = g; D.ops = o; D.seances = s; D.aides = h; D.profils = p;
  D.agents = a.map(x => ({ ...x, data: norm(x.data) })).sort((x, y) => x.data.name.localeCompare(y.data.name));
  D.notesC = Object.fromEntries(n.map(x => [x.groupe, x]));
  if (realMJ()) { D.secrets = Object.fromEntries((await api.secrets()).map(x => [x.agent, x])); }
  else { D.secrets = {}; const np = await api.notePerso(U.uid); D.notePerso = np ? np.texte : ''; }
  if (U.preview && !agentById(U.preview)) { U.preview = null; U.group = U.savedGroup; }
  if (realMJ()) { if (!D.groupes.some(x => x.id === U.group)) U.group = (D.groupes[0] || {}).id || null; }
  else U.group = U.profil.groupe;
  U.state = 'app'; U.lastLoad = Date.now();
}
let entering = false;
async function enter(session) {
  if (entering) return; entering = true;
  U.uid = session.user.id;
  const m = session.user.user_metadata || {};
  U.discord = (m.custom_claims && m.custom_claims.global_name) || m.full_name || m.name || '';
  U.state = 'loading'; render();
  try { await reload(); } catch (e) { console.error(e); U.state = 'error'; U.err = e.message || String(e); }
  entering = false; route();
}

/* ------------------------------------------------------------ pages hors connexion */
function outside() {
  const box = inner => `<div class="login"><div class="box">${inner}</div></div>`;
  if (U.state === 'loading') return '<div class="loading">Ouverture des archives…</div>';
  if (U.state === 'pending') return box(`<span class="stamp">Accréditation en attente</span>
    <h1 style="margin:18px 0 10px">Votre compte Discord est reconnu.</h1>
    <p>Le meneur doit encore vous rattacher à votre agent. Revenez un peu plus tard.</p>
    <p class="muted sm">Connecté en tant que <b>${esc(U.discord || (U.profil && U.profil.discord))}</b>.</p>
    <div class="row"><button class="primary" data-act="refresh">Actualiser</button><button data-act="logout">Se déconnecter</button></div>`);
  if (U.state === 'refuse') return box(`<span class="stamp">Accès refusé</span><h1 style="margin:18px 0 10px">Ce compte n’a pas accès aux archives.</h1><button data-act="logout">Se déconnecter</button>`);
  if (U.state === 'error') return box(`<span class="stamp">Erreur</span><h1 style="margin:18px 0 10px">Impossible d’ouvrir les archives.</h1><p class="muted sm">${esc(U.err)}</p><div class="row"><button class="primary" data-act="refresh">Réessayer</button><button data-act="logout">Se déconnecter</button></div>`);
  return box(`<div class="loghead">${EMBLEM(96)}<span class="stamp">Accès restreint</span></div>
    <h1 style="margin:18px 0 8px">Archives des cellules</h1>
    <p>Dossiers des agents, comptes rendus d’opérations, notes et pièces à conviction. Identifiez-vous avec votre compte Discord.</p>
    <div style="margin-top:22px"><button class="discord" data-act="login"><svg width="22" height="16" viewBox="0 0 22 16" aria-hidden="true"><path fill="#fff" d="M18.6 1.3A18 18 0 0 0 14.1 0l-.6 1.2a16.7 16.7 0 0 0-5 0L7.9 0a18 18 0 0 0-4.5 1.3C.6 5.6-.2 9.8.2 13.9A18 18 0 0 0 5.7 16l1.1-1.8c-.6-.2-1.2-.5-1.8-.9l.4-.3a12.8 12.8 0 0 0 11.2 0l.4.3c-.6.4-1.2.7-1.8.9l1.1 1.8a18 18 0 0 0 5.5-2.1c.5-4.8-.8-8.9-3.2-12.6ZM7.4 11.4c-1.1 0-2-1-2-2.2S6.3 7 7.4 7s2 1 2 2.2-.9 2.2-2 2.2Zm7.2 0c-1.1 0-2-1-2-2.2s.9-2.2 2-2.2 2 1 2 2.2-.9 2.2-2 2.2Z"/></svg>Se connecter avec Discord</button></div>`);
}

/* ------------------------------------------------------------ cadre */
function header() {
  const me = myAgent();
  if (U.preview) {
    const who = playerOf(me) || 'joueur non rattaché';
    return `<div class="pvbar" role="status"><span><b>Aperçu joueur</b> · ce que voit ${esc(who)} (${esc(me.data.name)}). Lecture seule.</span><button class="small" data-act="preview-off">Quitter l’aperçu</button></div>
    <header class="top"><div class="brand">${EMBLEM(52)}<span>Archives des cellules<small>${esc(groupLabel(groupById(G())))}</small></span></div>
    <span class="chip"><span class="av">${initials(who)}</span><span>${esc(who)}<br><span style="opacity:.7;font-size:13px">${esc(me.data.name)}</span></span></span></header>`;
  }
  const av = okImg(U.profil.avatar) ? `<img class="av" src="${esc(U.profil.avatar)}" alt="">` : `<span class="av"${isMJ() ? ' style="background:#b3261e"' : ''}>${isMJ() ? 'MJ' : initials(U.profil.discord)}</span>`;
  return `<div class="classif" aria-hidden="true"><span>Confidentiel · Accès restreint · Ne pas diffuser · Confidentiel · Accès restreint · Ne pas diffuser · Confidentiel · Accès restreint · Ne pas diffuser</span></div>
  <header class="top"><div class="brand">${EMBLEM(52)}<span>Archives des cellules<small>${isMJ() ? 'Meneur de jeu' : esc(groupLabel(groupById(G())))}</small></span></div>
   ${isMJ() ? `<label class="chip" style="margin:0">Groupe <select data-in="group" aria-label="Groupe affiché">${D.groupes.map(x => `<option value="${esc(x.id)}"${x.id === U.group ? ' selected' : ''}>${esc(groupLabel(x))}</option>`).join('')}</select></label>` : ''}
   <span class="chip">${av}<span>${esc(U.profil.discord)}<br><span style="opacity:.7;font-size:13px">${isMJ() ? 'Accès complet' : esc(me ? me.data.name : 'Sans agent')}</span></span></span>
   <button class="small" data-act="logout">Se déconnecter</button></header>`;
}
function tabs() {
  const v = [...VIEWS]; if (isMJ()) v.push(['mj', 'Espace MJ']);
  const nb = unreadTotal();
  return `<nav class="tabs" aria-label="Sections">${v.map(([k, l]) => `<a href="#${k}"${k === 'mj' ? ' class="mj"' : ''}${U.view === k ? ' aria-current="page"' : ''}>${icon(TABICO[k])}${l}${k === 'notes' && nb ? `<span class="badge" title="Nouveaux messages">${nb}</span>` : ''}</a>`).join('')}</nav>`;
}

/* ------------------------------------------------------------ tableau */
function vit(a) {
  const m = (l, c, x, bad) => `<div class="sm" style="margin-top:6px">${l} <span class="val">${c}/${x}</span><div class="meter${bad ? ' bad' : ''}"><i style="width:${x > 0 ? Math.max(0, Math.min(100, c / x * 100)) : 0}%"></i></div></div>`;
  const s = D.secrets[a.id];
  return m('PV', a.data.pv.cur, a.data.pv.max, a.data.pv.cur <= 2) + m('VOL', a.data.vol.cur, a.data.vol.max, a.data.vol.cur <= 2)
    + (isMJ() && s ? m('SAN', s.san, s.san_max, s.san <= s.seuil) + `<div class="sm muted">Seuil de rupture : <span class="val">${s.seuil}</span></div>` : '');
}
const arrOf = v => Array.isArray(v) ? v : [];
const lienVal = l => l && l.type && l.titre ? l.type + ':' + l.titre : '';
function resolveLien(l) {
  if (!l || !l.type) return null;
  const t = String(l.titre || '').trim().toLowerCase();
  if (l.type === 'op') { const o = groupOps().find(x => x.titre.trim().toLowerCase() === t); return o ? { act: 'openop', id: o.id, label: 'Lire le dossier' } : null; }
  if (l.type === 'piece') { const h = groupAides().find(x => x.titre.trim().toLowerCase() === t && (isMJ() || x.visible)); return h ? { act: 'openpiece', id: h.id, label: 'Voir la pièce' } : null; }
  if (l.type === 'aides') { const o = groupOps().find(x => x.titre.trim().toLowerCase() === t); return o ? { act: 'openaides', id: o.id, label: 'Voir les pièces' } : null; }
  if (l.type === 'dossier') { const me = myAgent(); if (!me) return null; const d = D.dossiers.find(x => x.agent === me.id && x.titre.trim().toLowerCase() === t && (isMJ() || x.visible)); return d ? { act: 'opendossier', id: d.id, label: 'Ouvrir mon dossier' } : null; }
  return null;
}
function lienOptions(sel) {
  const o = groupOps().map(x => ['op:' + x.titre, 'Opération : ' + x.titre]);
  const p = groupAides().map(x => ['piece:' + x.titre, 'Pièce : ' + x.titre]);
  const d = [...new Set(D.dossiers.filter(x => groupAgents().some(a => a.id === x.agent)).map(x => x.titre))].map(x => ['dossier:' + x, 'Dossier personnel : ' + x]);
  const ap = groupOps().map(x => ['aides:' + x.titre, 'Pièces de l’opération : ' + x.titre]);
  const all = [...o, ...ap, ...p, ...d]; if (sel && !all.some(x => x[0] === sel)) all.push([sel, sel.replace(/^op:/, 'Opération : ').replace(/^piece:/, 'Pièce : ').replace(/^dossier:/, 'Dossier personnel : ').replace(/^aides:/, 'Pièces de l’opération : ') + ' (introuvable pour l’instant)']);
  return `<option value="">Pas de lien</option>${all.map(([v, l]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(l)}</option>`).join('')}`;
}
const parseLien = v => { if (!v) return null; const k = v.indexOf(':'); return { type: v.slice(0, k), titre: v.slice(k + 1) }; };
function seanceTxt(g) { return g.prochaine_seance ? new Date(g.prochaine_seance).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : 'prochaine séance'; }
const itemText = (it, g) => String(it.texte || '').replace('{seance}', seanceTxt(g)).replace('le prochaine séance', 'à la prochaine séance');
function daysTo(d) { if (!d) return null; const a = new Date(); a.setHours(0, 0, 0, 0); const b = new Date(d); b.setHours(0, 0, 0, 0); return Math.round((b - a) / 86400000); }
function sealed(g) {
  const n = daysTo(g.prochaine_seance);
  const cd = n === null ? '<div class="countdown"><span class="cdl">Date d’activation à venir</span></div>'
    : n > 1 ? `<div class="countdown"><span class="cdn">${n}</span><span class="cdl">jours avant activation</span></div>`
    : n === 1 ? '<div class="countdown"><span class="cdl big">Activation demain</span></div>'
    : n === 0 ? '<div class="countdown"><span class="cdl big">Activation aujourd’hui</span></div>'
    : '<div class="countdown"><span class="cdl">Activation imminente</span></div>';
  return `<div class="sealed"><div class="dosno">Ordre de mission · pli scellé</div>
    <h2 class="mt"><span class="caviar">OPÉRATION</span> <span class="bar" aria-label="nom caviardé">██████████</span></h2>
    <span class="stamp big">Activation imminente</span>${cd}
    ${g.accroche ? `<p class="accroche">${esc(g.accroche)}</p>` : ''}
    ${isMJ() ? `<label for="acc" style="margin-top:14px">Accroche affichée aux joueurs (facultatif)</label><input id="acc" data-g="accroche" value="${esc(g.accroche || '')}" placeholder="ex. Restez joignables. Valise prête.">
      <p class="sm muted" style="margin-bottom:0">Ce panneau s’affiche tant qu’aucune opération n’est « En cours ».</p>` : ''}</div>`;
}
function filView(g) {
  const fil = arrOf(g.fil);
  const lastOp = groupOps().filter(o => o.statut === 'terminee').slice(-1)[0];
  const title = lastOp ? 'Depuis l’' + lastOp.titre.replace(/^Opération\s+/i, 'opération ') : 'Depuis la dernière opération';
  const lis = fil.map((e, i) => { const r = resolveLien(e.lien); return isMJ()
    ? `<li class="fe ed"><input data-fil="${i}" data-ff="date" value="${esc(e.date)}" aria-label="Date" placeholder="Date"><textarea data-fil="${i}" data-ff="texte" aria-label="Texte" rows="2">${esc(e.texte)}</textarea>
       <div class="row"><select data-fil="${i}" data-ff="lien" aria-label="Lien" style="flex:1 1 200px">${lienOptions(lienVal(e.lien))}</select><button class="small danger" data-act="fildel" data-id="${i}" data-confirm>Retirer</button></div></li>`
    : `<li class="fe"><span class="fd">${esc(e.date)}</span><span class="ft">${esc(e.texte)}${r ? ` <button class="lnk" data-act="${r.act}" data-id="${r.id}">${r.label} →</button>` : ''}</span></li>`; }).join('');
  return panel('motiv', title, `${fil.length ? `<ol class="fil">${lis}</ol>` : '<p class="muted">Rien à signaler.</p>'}${isMJ() ? '<button class="small" data-act="filadd">+ Événement</button><p class="sm muted">Les liens vers un dossier personnel mènent chaque joueur vers le sien, s’il est visible.</p>' : ''}`);
}
function prepView(g, titre) {
  const T = titre || 'Avant l’activation';
  const items = arrOf(g.checklist);
  if (isMJ()) {
    const team = groupAgents().filter(a => a.joueur);
    const editor = items.map((it, i) => `<li class="fe ed"><input data-chk="${i}" data-cf="texte" value="${esc(it.texte)}" aria-label="Élément"><div class="row"><select data-chk="${i}" data-cf="lien" aria-label="Lien" style="flex:1 1 200px">${lienOptions(lienVal(it.lien))}</select><button class="small danger" data-act="chkdel" data-id="${i}" data-confirm>Retirer</button></div></li>`).join('');
    const grid = team.length && items.length ? `<table class="stack prep"><thead><tr><th>Agent</th>${items.map((it, i) => `<th>${i + 1}</th>`).join('')}</tr></thead><tbody>${team.map(a => { const c = D.prep[a.joueur] || []; return `<tr><td>${esc(a.data.name)}</td>${items.map(it => `<td class="n">${c.includes(itemText(it, g)) ? '<span class="ok">✔</span>' : '<span class="muted">—</span>'}</td>`).join('')}</tr>`; }).join('')}</tbody></table>` : '<p class="muted sm">Aucun joueur accrédité pour l’instant.</p>';
    return panel('skills', T, `${grid}<h4 class="subh4">Éléments (1, 2, 3…)</h4><ol class="fil">${editor}</ol><button class="small" data-act="chkadd">+ Élément</button><p class="sm muted">« {seance} » est remplacé par la date de la prochaine séance. Si tu changes la date, la confirmation de présence est à refaire.</p>`);
  }
  const me = myAgent(); const uid = U.preview ? (me && me.joueur) : U.uid; const c = (uid && D.prep[uid]) || [];
  const lis = items.map((it, i) => { const t = itemText(it, g), r = resolveLien(it.lien), on = c.includes(t);
    return `<li class="chk${on ? ' on' : ''}"><label><input type="checkbox" data-prep="${esc(t)}"${on ? ' checked' : ''}${U.preview ? ' disabled' : ''}><span>${esc(t)}</span></label>${r ? `<button class="lnk" data-act="${r.act}" data-id="${r.id}">${r.label} →</button>` : ''}</li>`; }).join('');
  const done = items.filter(it => c.includes(itemText(it, g))).length;
  return panel('skills', T, items.length ? `<p class="sm muted" style="margin-top:0">${done} sur ${items.length} · le meneur voit vos réponses.</p><ul class="chks">${lis}</ul>` : '<p class="muted">Rien à préparer.</p>');
}
function tableau() {
  const g = groupById(G()), cur = groupOps().find(o => o.statut === 'en_cours');
  const ss = cur ? seancesOf(cur.id) : [], last = ss[ss.length - 1];
  const me = !isMJ() && myAgent(), team = groupAgents();
  const recent = groupAides().filter(h => h.visible).slice(-4).reverse();
  const nd = g.prochaine_seance ? new Date(g.prochaine_seance) : null;
  const cal = nd ? `<div class="cal"><span class="cm">${esc(nd.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))}</span><span class="cd">${nd.getDate()}</span><span class="cw">${esc(nd.toLocaleDateString('fr-FR', { weekday: 'long' }))} · ${esc(nd.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }))}</span></div>`
                 : '<div class="cal off"><span class="cm">Date</span><span class="cd">?</span><span class="cw">à fixer</span></div>';
  const mission = cur ? `<div class="hd" style="margin-bottom:4px"><h2 class="mt">${esc(cur.titre)}</h2>${statusStamp(cur.statut)}</div>${cur.periode ? `<p class="muted sm" style="margin:0 0 12px">${esc(cur.periode)}</p>` : ''}
     <button class="primary" data-act="openop" data-id="${cur.id}">Ouvrir le dossier de l’opération${last ? ` · rapport n°${last.numero}` : ''} →</button>
     ${last && last.suite ? `<div class="plan"><div class="plh">Plan de la cellule</div><div class="plb">${esc(last.suite)}</div></div>` : (last ? '' : '<p class="muted" style="margin-top:12px">Aucune séance pour l’instant.</p>')}` : '<div class="empty">Aucune opération en cours.</div>';
  const acard = a => `<button class="acard" data-act="goagent" data-id="${a.id}">${portrait(a, 'pt lg')}<span class="an"><b>${esc(a.data.name)}</b><span class="sm muted">${esc(a.data.prof)}</span>${vit(a)}</span></button>`;
  const agentsBody = me ? `${acard(me)}${team.length > 1 ? `<h4 class="subh4">Le reste de la cellule</h4><div class="mates">${team.filter(a => a.id !== me.id).map(a => `<button class="mate" data-act="goagent" data-id="${a.id}">${portrait(a, 'pt')}<span>${esc(a.data.name)}</span></button>`).join('')}</div>` : ''}`
    : (team.length ? `<div class="acards">${team.map(acard).join('')}</div>` : '<p class="muted">Aucun agent.</p>');
  return `<div class="hd"><h1 class="grp">${esc(g.nom)}${g.annee ? `<span class="yr">${esc(g.annee)}</span>` : ''}</h1></div>
  <div class="dash">
   ${cur ? panel('motiv', 'Opération en cours', mission, 'mission') : panel('key', 'Prochaine opération', sealed(g), 'mission red')}
   ${cur ? '<div class="colstack">' : ''}${panel('cal', 'Prochaine séance', cal + (isMJ() ? `<label for="nx" style="margin-top:14px">Modifier la date</label><input id="nx" type="datetime-local" data-in="next" value="${esc(toLocalInput(g.prochaine_seance))}">` : ''), 'calp')}${cur ? prepView(g, 'Avant la prochaine séance') + '</div>' : ''}
   ${cur ? '' : filView(g) + prepView(g)}
   ${panel(me ? 'person' : 'team', me ? 'Votre agent' : 'Agents de la cellule', agentsBody, 'wide')}
   ${panel('photo', 'Dernières pièces versées au dossier', recent.length ? `<div class="board"><div class="ev">${recent.map(card).join('')}</div></div>` : '<div class="empty">Aucune pour l’instant.</div>', 'wide')}
  </div>`;
}

/* ------------------------------------------------------------ fiches */
function inp(a, path, val, type, extra) {
  return `<input${type === 'n' ? ' type="number" inputmode="numeric"' : ''} data-a="${a.id}" data-f="${path}" value="${esc(val)}"${canEdit(a) ? '' : ' disabled'}${extra || ''}>`;
}
const ICO = {
  stats: '<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
  pulse: '<polyline points="2 12 7 12 10 5 14 19 17 12 22 12"/>',
  motiv: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  liens: '<path d="M10 14a4 4 0 0 1 0-5.6l2.8-2.8a4 4 0 0 1 5.6 5.6l-1.4 1.4"/><path d="M14 10a4 4 0 0 1 0 5.6l-2.8 2.8a4 4 0 0 1-5.6-5.6l1.4-1.4"/>',
  skills: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  arme: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  equip: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 12h18"/>',
  bless: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',
  bio: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h7"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.5-7 8-7s7 2.5 8 7"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="1"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
  key: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v3M21 12v2"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  sync: '<path d="M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2"/><path d="M20 4v5h-5M4 20v-5h5"/>',
  team: '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20c.8-4 3.4-6 6.5-6s5.7 2 6.5 6M15 14.5c2.6 0 4.8 1.6 5.5 5"/>',
};
const TABICO = { tableau: 'stats', agents: 'person', operations: 'motiv', notes: 'pen', aides: 'photo', mj: 'key' };
const EMBLEM = s => `<svg class="emblem" width="${s}" height="${s}" viewBox="0 0 120 120" aria-hidden="true"><defs><path id="ring" d="M60 60 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0"/></defs>
 <circle cx="60" cy="60" r="57" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="60" cy="60" r="50" fill="none" stroke="currentColor" stroke-width="1"/>
 <circle cx="60" cy="60" r="33" fill="none" stroke="currentColor" stroke-width="2"/>
 <text font-family="Special Elite,monospace" font-size="10.5" fill="currentColor" letter-spacing="1.2"><textPath href="#ring">ARCHIVES DES CELLULES · ACCÈS RESTREINT ·</textPath></text>
 <path d="M42 48h13l4 5h19v23H42z" fill="currentColor" opacity=".9"/><path d="M42 56h36" stroke="var(--embg,#3a4733)" stroke-width="2"/>
 <circle cx="60" cy="64" r="3.2" fill="var(--embg,#3a4733)"/><path d="M58.6 66h2.8l1 6h-4.8z" fill="var(--embg,#3a4733)"/>
 <path d="M60 30l1.8 3.7 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill="currentColor"/></svg>`;
const icon = k => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;
const panel = (k, title, body, cls) => `<section class="panel ${cls || ''}"><h3 class="phd">${icon(k)}<span>${title}</span></h3><div class="pb">${body}</div></section>`;
function richMotiv(t) {
  let mode = 'm'; const m = [], tr = [];
  String(t || '').split('\n').map(l => l.trim()).filter(Boolean).forEach(l => {
    if (/^troubles?\s*:?$/i.test(l)) { mode = 't'; return; }
    (mode === 'm' ? m : tr).push(l);
  });
  if (!m.length && !tr.length) return '<p class="muted sm">Rien d’indiqué.</p>';
  return (m.length ? `<ul class="mlist">${m.map(l => { const [a, ...b] = l.split(' — '); return `<li><b>${esc(a)}</b>${b.length ? `<span>${esc(b.join(' — '))}</span>` : ''}</li>`; }).join('')}</ul>` : '')
    + (tr.length ? `<div class="troubles"><span class="tlabel">Troubles</span>${tr.map(l => `<span class="tag">${esc(l)}</span>`).join('')}</div>` : '');
}
function badgeBlock(a, ed) {
  const b = D.badges[a.id];
  if (b === undefined) { D.badges[a.id] = null; api.badge(a.id).then(img => { if (img) { D.badges[a.id] = img; if (U.view === 'agents' && U.agent === a.id) render(); } }).catch(() => {}); }
  return `<div class="badgebox">${okImg(b) ? `<button class="badge-th" data-act="badge" data-id="${a.id}" aria-label="Voir le badge de ${esc(a.data.name)}"><img src="${esc(b)}" alt=""><span>Badge</span></button>` : ''}
    ${ed ? `<div class="pbtns"><label class="btn small" for="bf-${a.id}">${okImg(b) ? 'Changer le badge' : 'Ajouter un badge'}</label><input class="vis" type="file" accept="image/*" id="bf-${a.id}" data-badgefile="${a.id}">${okImg(b) ? `<button class="small" data-act="delbadge" data-id="${a.id}">Retirer le badge</button>` : ''}</div>` : ''}</div>`;
}
function agents() {
  const list = groupAgents();
  if (!list.length) return `<h1>Agents</h1><div class="empty" style="margin-top:20px">Aucun agent dans ce groupe.${isMJ() ? ' Crée-les ou importe-les depuis l’Espace MJ.' : ''}</div>`;
  if (!U.agent || !list.some(a => a.id === U.agent)) U.agent = (myAgent() && myAgent().groupe === G() ? myAgent() : list[0]).id;
  const a = agentById(U.agent), d = a.data, ed = canEdit(a), s = D.secrets[a.id];
  const area = (path, ph) => ed ? `<textarea class="ruled" id="f-${path}" data-a="${a.id}" data-f="${path}" placeholder="${ph || ''}" aria-label="${path}">${esc(d[path])}</textarea>`
    : (d[path] ? `<div class="ro-text">${esc(d[path])}</div>` : '<p class="muted sm">Rien d’indiqué.</p>');
  const x = (k, i) => ed ? `<button class="x" data-act="del" data-a="${a.id}" data-k="${k}" data-i="${i}" aria-label="Supprimer">×</button>` : '';
  const meter = (l, c, m) => `<div class="vital"><div class="vl"><span>${l}</span><b class="val">${c} / ${m}</b></div><div class="meter${c <= 2 ? ' bad' : ''}"><i style="width:${m > 0 ? Math.max(0, Math.min(100, c / m * 100)) : 0}%"></i></div></div>`;
  const stamp = U.preview && a.id === U.preview ? '<span class="stamp ok">Son dossier · modifiable par lui</span>' : ed ? (isMJ() ? '<span class="stamp">Édition MJ</span>' : '<span class="stamp ok">Votre dossier</span>') : '<span class="stamp dim">Lecture seule</span>';
  const dossier = String(a.foundry_id || a.id).replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase();
  const liens = d.liens.length || ed ? `<ul class="bonds">${d.liens.map((l, i) => ed
      ? `<li class="bond"><input class="score" type="number" data-a="${a.id}" data-f="liens.${i}.s" value="${esc(l.s)}" aria-label="Score"><textarea class="bn-ed" rows="2" data-a="${a.id}" data-f="liens.${i}.n" aria-label="Lien">${esc(l.n)}</textarea>${x('liens', i)}</li>`
      : `<li class="bond"><span class="score">${esc(l.s)}</span><span class="bn">${esc(l.n)}</span></li>`).join('')}</ul>${ed ? '<button class="small" data-act="add" data-k="liens">+ Lien</button>' : ''}` : '<p class="muted sm">Aucun lien.</p>';
  const adapt = `<div class="adapt"><div class="checks"><span>Adapté à la violence</span>${d.violence.map((c, i) => `<input type="checkbox" data-a="${a.id}" data-f="violence.${i}"${c ? ' checked' : ''}${ed ? '' : ' disabled'} aria-label="Violence ${i + 1}">`).join('')}</div>
     <div class="checks"><span>Adapté à l’impuissance</span>${d.impuiss.map((c, i) => `<input type="checkbox" data-a="${a.id}" data-f="impuiss.${i}"${c ? ' checked' : ''}${ed ? '' : ' disabled'} aria-label="Impuissance ${i + 1}">`).join('')}</div></div>`;
  return `<div class="grid side">
  <div><h2 style="margin-bottom:10px">Agents</h2><ul class="list">${list.map(y => `<li><button class="pick" data-act="agent" data-id="${y.id}"${y.id === a.id ? ' aria-current="true"' : ''}>${portrait(y, 'pt')}<span><b>${esc(y.data.name)}</b><span class="sm muted">${y.data.alias ? 'Agent ' + esc(y.data.alias) + ' · ' : ''}${esc(playerOf(y) || 'pas de joueur')}${y.joueur === U.uid ? ' · vous' : ''}</span></span></button></li>`).join('')}</ul></div>
  <article class="dossier">
   <div class="idcard"><div><div class="portrait">${portrait(a)}</div>
     ${ed ? `<div class="pbtns"><label class="btn small" for="pf-${a.id}">${a.portrait ? 'Changer la photo' : 'Ajouter une photo'}</label><input class="vis" type="file" accept="image/*" id="pf-${a.id}" data-portrait="${a.id}">${a.portrait ? `<button class="small" data-act="delportrait" data-id="${a.id}">Retirer</button>` : ''}</div>` : ''}
     ${badgeBlock(a, ed)}</div>
    <div><div class="dosno">Dossier n° ${esc(dossier)}</div>
     <div class="hd" style="margin-bottom:6px"><h1>${esc(d.name)}</h1>${stamp}</div>
     ${codeName(d) ? `<p class="codename">${esc(codeName(d))}</p>` : ''}
     <p class="prof">${esc(d.prof) || '<span class="muted">Profession non renseignée</span>'}${playerOf(a) ? `<span class="muted"> · joué par ${esc(playerOf(a))}</span>` : ''}</p>
     <div class="vitals">${meter('Points de vie', d.pv.cur, d.pv.max)}${meter('Volonté', d.vol.cur, d.vol.max)}
      ${isMJ() && s ? meter('Santé mentale', s.san, s.san_max) : '<div class="vital"><div class="vl"><span>Santé mentale</span></div><span class="redact">CLASSIFIÉ</span></div>'}</div>
     ${ed ? `<details class="idedit"><summary>Modifier l’identité</summary><div class="grid g2"><div><label>Nom de l’agent</label>${inp(a, 'name', d.name)}</div><div><label>Profession</label>${inp(a, 'prof', d.prof)}</div>
      <div><label>Cellule (lettre)</label>${inp(a, 'cellule', d.cellule, '', ' placeholder="ex. K" maxlength="12"')}</div><div><label>Nom de code</label>${inp(a, 'alias', d.alias, '', ' placeholder="ex. Kate"')}</div></div></details>` : ''}</div></div>
   <div class="sheetgrid">
    ${panel('stats', 'Caractéristiques', `<div class="stats">${STATS.map(k => `<div class="stat"><label>${k}</label>${inp(a, 'stats.' + k, d.stats[k], 'n', ` aria-label="${k}"`)}<div class="x5" id="x5-${k}">×5 = ${d.stats[k] * 5}</div></div>`).join('')}</div>`, 'wide')}
    ${panel('pulse', 'Attributs dérivés', `<div class="derived">
     <div><label>Points de vie</label><div class="pair">${inp(a, 'pv.cur', d.pv.cur, 'n', ' aria-label="PV actuels"')}<span>/</span>${inp(a, 'pv.max', d.pv.max, 'n', ' aria-label="PV max"')}</div></div>
     <div><label>Volonté</label><div class="pair">${inp(a, 'vol.cur', d.vol.cur, 'n', ' aria-label="VOL actuelle"')}<span>/</span>${inp(a, 'vol.max', d.vol.max, 'n', ' aria-label="VOL max"')}</div></div>
     <div><label>Santé mentale</label>${isMJ() && s ? `<div class="pair"><input type="number" data-secret="${a.id}" data-f="san" value="${s.san}" aria-label="SAN"><span>/</span><input type="number" data-secret="${a.id}" data-f="san_max" value="${s.san_max}" aria-label="SAN max"></div>` : '<span class="redact">CLASSIFIÉ</span>'}</div>
     <div><label>Seuil de rupture</label>${isMJ() && s ? `<input type="number" data-secret="${a.id}" data-f="seuil" value="${s.seuil}" aria-label="Seuil de rupture">` : '<span class="redact">CLASSIFIÉ</span>'}</div>
    </div>${adapt}`, 'wide')}
    ${panel('motiv', 'Motivations et troubles', ed ? area('motiv', 'Une motivation par ligne. Écrire « Troubles : » puis un trouble par ligne.') : richMotiv(d.motiv), 'm')}
    ${panel('liens', 'Liens', liens, 'l')}
    ${panel('skills', 'Compétences', `<div class="skills">${d.comps.map((c, i) => `<div class="sk${ed ? '' : ' ro'}">${inp(a, `comps.${i}.n`, c.n, '', ' aria-label="Compétence"')}${inp(a, `comps.${i}.v`, c.v, 'n', ' aria-label="Pourcentage"')}${x('comps', i)}</div>`).join('')}</div>
      ${ed ? '<button class="small" data-act="add" data-k="comps" style="margin-top:10px">+ Compétence</button>' : ''}`, 'wide')}
    ${panel('arme', 'Armes', `${d.armes.length ? `<div class="weap${ed ? '' : ' ro'} sm muted"><span>Arme</span><span>Compétence</span><span>Dégâts</span><span>Portée</span></div>` : ''}
      ${d.armes.map((w, i) => `<div class="weap${ed ? '' : ' ro'}">${inp(a, `armes.${i}.n`, w.n, '', ' aria-label="Arme"')}${inp(a, `armes.${i}.c`, w.c, '', ' aria-label="Compétence"')}${inp(a, `armes.${i}.d`, w.d, '', ' aria-label="Dégâts"')}${inp(a, `armes.${i}.p`, w.p, '', ' aria-label="Portée"')}${x('armes', i)}</div>`).join('') || '<p class="muted sm">Aucune arme.</p>'}
      ${ed ? '<button class="small" data-act="add" data-k="armes" style="margin-top:6px">+ Arme</button>' : ''}`, 'wide')}
    ${panel('equip', 'Équipement', area('equip', 'Un objet par ligne'), 'm')}
    ${panel('bless', 'Blessures et séquelles', area('bless', 'Blessures en cours, séquelles…'), 'l red')}
    ${panel('bio', 'Historique et notes', area('bio', 'Origines, carrière, faits marquants…'), 'wide')}
   </div>
  </article></div>`;
}

/* ------------------------------------------------------------ opérations */
const illusOf = (op, se) => D.illus.filter(i => i.operation === op && (se === null ? !i.seance : i.seance === se)).sort((a, b) => a.ordre - b.ordre);
function pinFig(i, n) {
  const r = (((i.id.charCodeAt(0) + n * 7) % 5) - 2) * .9;
  return `<figure class="pin" style="--r:${r}deg"><button class="pinimg" data-act="ill" data-id="${i.id}" aria-label="Agrandir ${esc(i.legende || 'l’image')}">${i.url ? `<img src="${esc(i.url)}" alt="${esc(i.legende)}" loading="lazy">` : '<span class="noimg">Pas d’image</span>'}</button>${i.legende ? `<figcaption>${esc(i.legende)}</figcaption>` : ''}</figure>`;
}
function edFig(i) {
  return `<figure class="pin ed"><button class="pinimg" data-act="ill" data-id="${i.id}" aria-label="Agrandir">${i.url ? `<img src="${esc(i.url)}" alt="">` : '<span class="noimg">Pas d’image</span>'}</button>
    <input data-ill="${i.id}" value="${esc(i.legende)}" placeholder="Légende" aria-label="Légende"><button class="small danger" data-act="delill" data-id="${i.id}" data-confirm>Retirer</button></figure>`;
}
const addIll = (op, se, label) => `<label class="btn small addill">${label}<input class="vis" type="file" accept="image/*" multiple data-illop="${op}" data-illse="${se || ''}"></label>`;
function operations() {
  const list = groupOps(), mj = isMJ();
  if (!U.op || !list.some(o => o.id === U.op)) U.op = (list.find(o => o.statut === 'en_cours') || list[0] || {}).id;
  const o = opById(U.op);
  const side = `<div><div class="hd" style="margin-bottom:12px"><h2>Opérations</h2>${mj ? '<button class="small" data-act="newop">+ Nouvelle</button>' : ''}</div>
   ${list.length ? `<div class="tl">${list.map(x => `<div class="op${x.statut === 'en_cours' ? ' cur' : ''}${x.statut === 'verrouillee' ? ' locked' : ''}"><button data-act="op" data-id="${x.id}"${x.id === U.op ? ' aria-current="true"' : ''}><span class="typed" style="font-size:17px">${esc(x.titre)}</span><br><span class="sm muted">${esc(x.periode || '')}${x.statut === 'verrouillee' ? ' · verrouillée' : ''}</span></button></div>`).join('')}</div>` : '<p class="muted">Aucune opération.</p>'}</div>`;
  if (!o) return `<div class="grid side">${side}<article><div class="empty">${mj ? 'Crée ta première opération avec « + Nouvelle ».' : 'Aucune opération pour l’instant.'}</div></article></div>`;
  const ss = seancesOf(o.id), pieces = groupAides().filter(h => h.operation === o.id && (mj || h.visible));
  const piecesHtml = panel('photo', 'Pièces liées', pieces.length ? `<div class="board"><div class="ev">${pieces.map(card).join('')}</div></div>` : '<p class="muted">Aucune pièce pour cette opération.</p>');
  const cov = illusOf(o.id, null)[0];
  const head = `<div class="dosno">Opération${o.periode ? ' · ' + esc(o.periode) : ''}</div><div class="hd"><h1>${esc(o.titre)}</h1>${statusStamp(o.statut)}</div>
    ${cov && cov.url ? `<figure class="cover"><button class="pinimg" data-act="ill" data-id="${cov.id}" aria-label="Agrandir la couverture"><img src="${esc(cov.url)}" alt="${esc(cov.legende)}"></button>${cov.legende ? `<figcaption>${esc(cov.legende)}</figcaption>` : ''}</figure>` : ''}`;
  if (!mj) return `<div class="grid side">${side}<article class="opdoc">${head}
    ${o.resume ? panel('bio', 'Synthèse de l’opération', `<div class="ro-text plain">${esc(o.resume)}</div>`, 'brass') : ''}
    <h2 class="subh">Rapports de séance</h2>
    ${ss.length ? ss.map(s => { const pics = illusOf(o.id, s.id); return `<article class="report"><div class="rh"><span>Rapport de séance n°${s.numero}${esc(dureeTxt(s))}</span><span>${fmtD(s.date)}</span></div><div class="rbody">${pics.length ? `<div class="pics">${pics.map(pinFig).join('')}</div>` : ''}<div class="rb">${esc(s.compte_rendu)}</div></div></article>`; }).join('') : '<p class="muted">Aucun rapport pour l’instant.</p>'}
    ${piecesHtml}</article></div>`;
  return `<div class="grid side">${side}<article class="opdoc">${head}
    ${panel('bio', 'Fiche de l’opération', `<div class="mjbar"><div style="flex:3 1 260px"><label for="op-t">Titre</label><input id="op-t" class="edit-title" data-op="${o.id}" data-of="titre" value="${esc(o.titre)}"></div>
     <div><label for="op-s">Statut</label><select id="op-s" data-opst="${o.id}">${[['verrouillee', 'Verrouillée (invisible)'], ['en_cours', 'En cours'], ['terminee', 'Classée']].map(([k, l]) => `<option value="${k}"${o.statut === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div></div>
     <div class="mjbar"><div><label for="op-p">Période</label><input id="op-p" data-op="${o.id}" data-of="periode" value="${esc(o.periode)}" placeholder="ex. Depuis novembre 2026"></div>
      <div style="flex:0 0 auto"><button class="small danger" data-act="delop" data-id="${o.id}" data-confirm>Supprimer l’opération</button></div></div>
     <div class="covered"><span class="sm muted">Couverture</span>${cov ? edFig(cov) : addIll(o.id, null, '+ Image de couverture')}</div>
     <label for="op-r">Synthèse (à remplir quand l’opération est classée)</label><textarea class="ruled" id="op-r" data-op="${o.id}" data-of="resume">${esc(o.resume)}</textarea>`, 'brass')}
    <div class="hd" style="margin-top:26px"><h2 class="subh" style="margin:0">Rapports de séance</h2><button class="primary" data-act="addseance" data-id="${o.id}">+ Nouveau rapport</button></div>
    ${ss.length ? ss.map(s => `<article class="report"><div class="rh ed"><span class="row">Rapport n°<input type="number" data-se="${s.id}" data-sf="numero" value="${s.numero}" aria-label="Numéro"><input class="duree" data-se="${s.id}" data-sf="duree" value="${esc(s.duree || '')}" placeholder="durée, ex. 2h15" aria-label="Durée de jeu"></span>
      <span class="row"><input type="date" data-se="${s.id}" data-sf="date" value="${esc(s.date || '')}" aria-label="Date"><button class="small danger" data-act="delseance" data-id="${s.id}" data-confirm>Supprimer</button></span></div>
      <div class="pics ed">${illusOf(o.id, s.id).map(edFig).join('')}${addIll(o.id, s.id, '+ Image')}</div>
      <textarea class="ruled rb" data-se="${s.id}" data-sf="compte_rendu" aria-label="Compte rendu" placeholder="Ce qui s’est passé pendant la séance…">${esc(s.compte_rendu)}</textarea>
      <label for="su-${s.id}" style="margin:10px 0 3px 14px">Plan de la cellule pour la suite (affiché sur le Tableau)</label><textarea id="su-${s.id}" class="ruled" style="margin-left:14px;width:calc(100% - 14px);min-height:90px" data-se="${s.id}" data-sf="suite" placeholder="Ce que les agents ont décidé de faire ensuite…">${esc(s.suite || '')}</textarea></article>`).join('') : '<p class="muted">Aucun rapport.</p>'}
    ${piecesHtml}</article></div>`;
}

/* ------------------------------------------------------------ notes */
function richText(t) {
  const out = []; let para = [];
  const flush = () => { if (para.length) { out.push(`<p>${para.map(esc).join('<br>')}</p>`); para = []; } };
  String(t || '').split('\n').forEach(l => {
    const x = l.trim();
    if (!x) { flush(); return; }
    if (x.startsWith('## ')) { flush(); out.push(`<h3 class="dh">${esc(x.slice(3))}</h3>`); return; }
    if (x.startsWith('!! ')) { flush(); out.push(`<div class="conseq">${esc(x.slice(3))}</div>`); return; }
    para.push(x);
  });
  flush(); return out.join('');
}
const dossiersOf = agentId => D.dossiers.filter(d => d.agent === agentId && (isMJ() || d.visible)).sort((a, b) => a.ordre - b.ordre);
function dfolder(d) {
  const pk = d.images.filter(i => i.url).slice(0, 2);
  return `<button class="folder sm" data-act="dossier" data-id="${d.id}"><span class="ftab">${esc(d.sous_titre || 'Dossier')}</span>
    <span class="fbody"><span class="peek">${pk.map((im, n) => `<img src="${esc(im.url)}" alt="" style="--n:${n}">`).join('')}</span><span class="fname">${esc(d.titre)}</span>
    ${isMJ() ? `<span class="fstamp">${d.visible ? 'Visible' : 'Masqué'}</span>` : ''}</span></button>`;
}
function dossierView(d) {
  const a = agentById(d.agent), mj = isMJ();
  const crumbs = `<nav class="crumbs"><button class="small" data-act="dossier" data-id="">← Retour aux notes</button><span class="muted">Dossier personnel · ${esc(a ? a.data.name : '')}</span></nav>`;
  if (!mj) return `${crumbs}<article class="dossier-perso"><div class="dosno">${esc(d.sous_titre)}</div><h1>${esc(d.titre)}</h1>
    ${d.images.length ? `<div class="pics">${d.images.map((im, n) => im.url ? `<figure class="pin" style="--r:${(n % 2 ? 1.5 : -1.2)}deg"><button class="pinimg" data-act="dimg" data-id="${n}">${`<img src="${esc(im.url)}" alt="${esc(im.legende)}">`}</button>${im.legende ? `<figcaption>${esc(im.legende)}</figcaption>` : ''}</figure>` : '').join('')}</div>` : ''}
    <div class="dtext">${richText(d.texte)}</div></article>`;
  return `${crumbs}<article class="dossier-perso">
    ${panel('bio', 'Dossier de ' + esc(a ? a.data.name : '?'), `<div class="mjbar"><div style="flex:3 1 240px"><label for="d-t">Titre</label><input id="d-t" class="edit-title" data-dos="${d.id}" data-df="titre" value="${esc(d.titre)}"></div>
      <div><label for="d-s">Sous-titre (onglet de la chemise)</label><input id="d-s" data-dos="${d.id}" data-df="sous_titre" value="${esc(d.sous_titre)}"></div></div>
      <div class="row" style="margin-bottom:14px"><button class="small${d.visible ? '' : ' primary'}" data-act="dvis" data-id="${d.id}">${d.visible ? 'Masquer au joueur' : 'Montrer au joueur'}</button><button class="small danger" data-act="ddel" data-id="${d.id}" data-confirm>Supprimer le dossier</button>
       <span class="sm muted">${d.visible ? 'Visible par ' + esc(playerOf(a) || 'le joueur') : 'Masqué : le joueur ne le voit pas encore'}</span></div>
      <div class="pics ed">${d.images.map((im, n) => `<figure class="pin ed"><button class="pinimg" data-act="dimg" data-id="${n}">${im.url ? `<img src="${esc(im.url)}" alt="">` : '<span class="noimg">Pas d’image</span>'}</button><input data-dimg="${n}" value="${esc(im.legende)}" placeholder="Légende" aria-label="Légende"><button class="small danger" data-act="dimgdel" data-id="${n}" data-confirm>Retirer</button></figure>`).join('')}
       <label class="btn small addill">+ Image<input class="vis" type="file" accept="image/*" multiple data-dosimg="${d.id}"></label></div>
      <label for="d-x">Texte · « ## » en début de ligne pour un intertitre, « !! » pour un encadré de conséquences</label>
      <textarea id="d-x" class="ruled tall" data-dos="${d.id}" data-df="texte">${esc(d.texte)}</textarea>`, 'brass')}
    <h2 class="subh">Aperçu</h2><div class="dtext">${richText(d.texte)}</div></article>`;
}
/* ------------------------------------------------------------ liaison sécurisée */
const seenKey = id => `liaison-vu-${U.uid}-${id}`;
const seenAt = id => { try { return localStorage.getItem(seenKey(id)) || ''; } catch (e) { return ''; } };
const markSeen = id => { try { localStorage.setItem(seenKey(id), new Date().toISOString()); } catch (e) {} };
const msgsOf = id => D.msgs.filter(m => m.agent === id).sort((a, b) => a.cree_le < b.cree_le ? -1 : 1);
const unreadOf = id => { const t = seenAt(id); return msgsOf(id).filter(m => m.de_mj !== realMJ() && m.cree_le > t).length; };
function unreadTotal() {
  if (U.preview) return 0;
  if (realMJ()) return groupAgents().reduce((n, a) => n + unreadOf(a.id), 0);
  const me = myAgent(); return me ? unreadOf(me.id) : 0;
}
function rollDG(cible, fixe) {
  let d = +fixe;
  if (!d) { const b = new Uint32Array(1); crypto.getRandomValues(b); d = (b[0] % 100) + 1; }
  const ok = d <= cible, dbl = d < 100 && d % 11 === 0;
  const r = d === 1 || (ok && dbl) ? 'Réussite critique' : d === 100 || (!ok && dbl) ? 'Échec critique' : ok ? 'Réussite' : 'Échec';
  return { d, r };
}
function rollOptions(a) {
  const comps = [...a.data.comps].filter(c => c.n).sort((x, y) => x.n.localeCompare(y.n));
  return `<optgroup label="Compétences">${comps.map(c => `<option value="${esc(c.n)}|${c.v}">${esc(c.n)} (${c.v} %)</option>`).join('')}</optgroup>
    <optgroup label="Caractéristiques ×5">${STATS.map(k => `<option value="${k} ×5|${a.data.stats[k] * 5}">${k} ×5 (${a.data.stats[k] * 5} %)</option>`).join('')}</optgroup>`;
}
const fold = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const ALIAS = { rohum: 'renseignement humain', humint: 'renseignement humain', roem: 'sigint', 'premiers secours': 'premiers soins', psycho: 'psychotherapie' };
function skillOf(a, label) {
  let k = fold(label); k = ALIAS[k] || k;
  if (k === 'san' || k === 'sante mentale') return { label: 'SAN', base: null, hidden: true };
  const st = k.match(/^(for|con|dex|int|pou|cha)\s*[x×*]\s*5$/);
  if (st) { const K = st[1].toUpperCase(); return { label: K + ' ×5', base: a.data.stats[K] * 5 }; }
  const c = a.data.comps.find(c => fold(c.n) === k) || a.data.comps.find(c => fold(c.n).startsWith(k));
  return c ? { label: c.n, base: c.v } : null;
}
function testTokens(text, m, a) {
  const canRoll = a && !U.preview && !realMJ() && a.joueur === U.uid;
  return esc(text).replace(/\[\[([^\]|]{1,60})(?:\|([+-]?\d{1,3}))?\]\]/g, (all, lbl, mod) => {
    const label = lbl.trim(), md = +mod || 0, sk = a ? skillOf(a, label) : null;
    const done = D.msgs.find(x => x.jet && x.jet.ref === m.id && fold(x.jet.ask) === fold(label));
    const shown = sk ? sk.label : label, tgt = sk && !sk.hidden ? Math.max(0, Math.min(99, sk.base + md)) : null;
    const desc = `Test de ${shown}${tgt !== null ? ` (${tgt} %)` : ''}${md ? ` [${md > 0 ? '+' : ''}${md}]` : ''}`;
    if (done) return `<span class="ask done">${icon('stats')}${desc} : <b>${esc(done.jet.d)}</b> · ${esc(sanVerdict(done.jet, m.agent))}</span>`;
    if (canRoll && sk) return `<button class="ask" data-act="rollask" data-id="${m.id}" data-ask="${esc(label)}" data-mod="${md}">${icon('stats')}Lancer : ${desc}</button>`;
    return `<span class="ask">${icon('stats')}${desc}${!sk && a ? ' — compétence introuvable sur la fiche' : ''}</span>`;
  });
}
function sanVerdict(j, agentId) {
  if (!j.hidden) return j.r;
  const s = D.secrets[agentId];
  if (!realMJ() || !s) return 'transmis au meneur';
  const cible = Math.max(0, Math.min(99, (+s.san || 0) + (+j.mod || 0)));
  return rollDG(cible, j.d).r + ` (SAN ${cible})`;
}
function msgHtml(m, a) {
  const who = m.de_mj ? 'Meneur' : esc(a ? a.data.name : 'Agent');
  const j = m.jet;
  const jr = j ? sanVerdict(j, m.agent) : '', jr0 = jr.replace(/ \(SAN.*$/, '');
  const body = j ? `<div class="jet ${j.hidden && jr0 === 'transmis au meneur' ? 'hid' : jr0 === 'Réussite critique' ? 'crit' : jr0 === 'Échec critique' ? 'fumble' : jr0 === 'Réussite' ? 'ok' : 'ko'}">
      <span class="jl">Test de ${esc(j.label)}${j.hidden ? '' : ` · ${esc(j.cible)} %`}${j.mod ? ` (${j.mod > 0 ? '+' : ''}${esc(j.mod)})` : ''}</span><span class="jd">${esc(j.d)}</span><span class="jr">${esc(jr)}</span></div>${m.texte ? `<div class="mb">${esc(m.texte)}</div>` : ''}`
    : `<div class="mb">${m.de_mj ? testTokens(m.texte, m, a) : esc(m.texte)}</div>`;
  return `<li class="msg ${m.de_mj ? 'from-mj' : 'from-pj'}"><div class="mh"><b>${who}</b><span>${esc(fmtDT(m.cree_le))}</span>${realMJ() && !U.preview ? `<button class="x" data-act="delmsg" data-id="${m.id}" data-confirm aria-label="Supprimer le message">×</button>` : ''}</div>${body}</li>`;
}
function liaisonThread(a) {
  const list = msgsOf(a.id), mine = !U.preview && (realMJ() || a.joueur === U.uid);
  const composer = !mine ? '' : `<div class="composer"><label for="lz-${a.id}">${realMJ() ? 'Message à ' + esc(a.data.name) + ' · écris [[Médecine]], [[ROHUM|-20]] ou [[SAN]] pour un bouton de test' : 'Votre réponse au meneur'}</label>
    <textarea id="lz-${a.id}" class="ruled" data-lzdraft="${a.id}" placeholder="${realMJ() ? 'Ce que vit l’agent, les tests à faire…' : 'Ce que fait votre agent, vos choix…'}"></textarea>
    <div class="row"><button class="primary" data-act="sendmsg" data-id="${a.id}">Transmettre</button><button class="small" data-act="refreshmsg">Actualiser</button></div></div>
    ${!realMJ() ? `<div class="dice"><h4 class="subh4">Faire un test</h4><div class="row"><select id="dz-${a.id}" aria-label="Compétence" style="flex:2 1 220px">${rollOptions(a)}</select>
      <select id="dm-${a.id}" aria-label="Modificateur" style="flex:0 1 120px">${[-40, -20, 0, 20, 40].map(v => `<option value="${v}"${v === 0 ? ' selected' : ''}>${v > 0 ? '+' : ''}${v} %</option>`).join('')}</select>
      <button class="primary" data-act="rollmsg" data-id="${a.id}">Lancer le D100</button></div><p class="sm muted">Le résultat est envoyé directement au meneur. Ajoutez le modificateur seulement s’il vous l’a annoncé.</p></div>` : ''}`;
  return `<ol class="thread">${list.length ? list.map(m => msgHtml(m, a)).join('') : '<li class="muted sm">Aucune transmission pour l’instant.</li>'}</ol>${composer}`;
}
function liaisonView(a) {
  markSeen(a.id);
  return `<nav class="crumbs"><button class="small" data-act="liaison" data-id="">← Retour aux notes</button><span class="muted">Liaison sécurisée</span></nav>
   <div class="hd"><h1 class="row">${portrait(a, 'pt')}${esc(a.data.name)}</h1><span class="muted sm">${esc(playerOf(a) || 'pas de joueur')}</span></div>
   ${panel('key', 'Liaison sécurisée', liaisonThread(a), 'wide red')}`;
}
function notes() {
  if (U.liaison) { const a = agentById(U.liaison); if (a && realMJ() && !U.preview) return liaisonView(a); U.liaison = null; }
  if (U.dossier) { const d = D.dossiers.find(x => x.id === U.dossier); if (d && (isMJ() || d.visible)) return dossierView(d); U.dossier = null; }
  const c = D.notesC[G()] || { texte: '', modifie_par: '', modifie_le: null };
  const commune = `<p class="sm muted" id="cby" style="margin-top:0">${c.modifie_par ? `Dernière modification : ${esc(c.modifie_par)}, ${esc(fmtDT(c.modifie_le))}` : 'Vide pour l’instant.'}</p>
    <textarea class="ruled tall" data-note="commune" aria-label="Note commune" placeholder="Pistes, noms, lieux, questions en suspens…"${U.preview ? ' disabled' : ''}>${esc(c.texte)}</textarea>
    <p class="sm muted">Visible et modifiable par toute la cellule et le meneur. Évitez d’écrire à plusieurs en même temps : le dernier enregistrement l’emporte.</p>`;
  const perso = isMJ() ? '<p>Chaque joueur dispose d’un carnet privé, visible de lui seul sur le site.</p>'
    : U.preview ? '<p class="sm muted" style="margin-top:0">Ici, le joueur a son carnet privé. Son contenu ne t’est pas accessible, même en aperçu.</p><div class="empty">Carnet privé</div>'
    : `<p class="sm muted" style="margin-top:0">Privé : personne d’autre ne le voit sur le site.</p><textarea class="ruled tall" data-note="perso" aria-label="Note personnelle" placeholder="Vos soupçons, vos secrets…">${esc(D.notePerso)}</textarea>`;
  let dos;
  if (isMJ()) {
    dos = groupAgents().map(a => { const l = dossiersOf(a.id); return `<div class="dagent"><div class="hd" style="margin-bottom:10px"><span class="row">${portrait(a, 'pt')}<b>${esc(a.data.name)}</b><span class="sm muted">${esc(playerOf(a) || 'pas de joueur')}</span></span><span class="row"><button class="small" data-act="liaison" data-id="${a.id}">Liaison${unreadOf(a.id) ? ` <span class="badge">${unreadOf(a.id)}</span>` : ''}</button><button class="small" data-act="newdossier" data-id="${a.id}">+ Nouveau dossier</button></span></div>
      ${l.length ? `<div class="folders">${l.map(dfolder).join('')}</div>` : '<p class="muted sm">Aucun dossier.</p>'}</div>`; }).join('') || '<p class="muted">Aucun agent dans ce groupe.</p>';
  } else {
    const me = myAgent(), l = me ? dossiersOf(me.id) : [];
    dos = l.length ? `<div class="folders">${l.map(dfolder).join('')}</div>` : '<div class="empty">Rien pour l’instant. Le meneur y déposera les épisodes de la vie de votre agent entre les opérations.</div>';
  }
  const meA = !isMJ() && myAgent();
  const liaison = meA && (msgsOf(meA.id).length || U.preview) ? panel('key', 'Liaison sécurisée avec le meneur', '<p class="sm muted" style="margin-top:0">Fil privé entre vous et le meneur, pour jouer à distance. Personne d’autre n’y a accès.</p>' + liaisonThread(meA), 'wide red') : '';
  if (meA && !U.preview) markSeen(meA.id);
  return `<div class="hd"><h1>Notes</h1></div><div class="sheetgrid">
   ${liaison}
   ${panel('team', 'Note de la cellule', commune)}
   ${panel('key', isMJ() ? 'Carnets des joueurs' : 'Mon carnet', perso, 'brass')}
   ${panel('bio', isMJ() ? 'Dossiers personnels des agents' : 'Mon dossier personnel', (isMJ() ? '<p class="sm muted" style="margin-top:0">Interludes, vie quotidienne, pièces privées. Chaque joueur ne voit que les dossiers visibles de son agent.</p>' : '<p class="sm muted" style="margin-top:0">Ce que vit votre agent entre deux opérations. Vous seul y avez accès.</p>') + dos, 'wide')}</div>`;
}

/* ------------------------------------------------------------ aides */
function card(h) {
  const r = ((h.id.charCodeAt(0) * 7 + h.id.charCodeAt(2)) % 5 - 2) * .8, op = opById(h.operation);
  const img = isAudio(h) ? `<div class="audio-th">${TAPE}<span>Enregistrement</span></div>` : h.url ? `<img src="${esc(h.url)}" alt="" loading="lazy">` : '<div class="noimg">Pas d’image</div>';
  return `<button class="card${h.visible ? '' : ' lock'}" data-act="lb" data-id="${h.id}" style="--r:${r}deg"><div class="ph">${img}</div><div class="cap"><b>${esc(h.titre)}</b><br><span class="muted">${esc(op ? op.titre : 'Hors opération')}${h.visible ? '' : ' · cachée aux joueurs'}</span></div></button>`;
}
function aidesView() {
  const all = groupAides().filter(h => isMJ() || h.visible);
  const keys = [...groupOps().map(o => o.id).filter(id => all.some(h => h.operation === id)), ...(all.some(h => !h.operation || !opById(h.operation)) ? [''] : [])];
  const inFolder = k => all.filter(h => k ? h.operation === k : (!h.operation || !opById(h.operation)));
  const name = k => k ? (opById(k) || {}).titre : 'Hors opération';
  if (U.filter !== 'all' && !keys.includes(U.filter)) U.filter = 'all';
  if (U.filter === 'all') {
    return `<div class="hd"><h1>Pièces à conviction</h1><span class="muted sm">${all.length} pièce${all.length > 1 ? 's' : ''} · ${keys.length} dossier${keys.length > 1 ? 's' : ''}${isMJ() ? ' · ajout depuis l’Espace MJ' : ''}</span></div>
    ${keys.length ? `<div class="folders">${keys.map(k => { const items = inFolder(k), o = opById(k), shown = items.filter(h => h.url && !isAudio(h)).slice(0, 3), hidden = items.filter(h => !h.visible).length;
      return `<button class="folder" data-act="filter" data-id="${esc(k)}"><span class="ftab">${o && o.periode ? esc(o.periode.split('·')[0].trim()) : 'Dossier'}</span>
        <span class="fbody"><span class="peek">${shown.map((h, n) => `<img src="${esc(h.url)}" alt="" style="--n:${n}">`).join('')}</span>
        <span class="fname">${esc(name(k))}</span><span class="fcount">${items.length} pièce${items.length > 1 ? 's' : ''}${isMJ() && hidden ? ` · ${hidden} cachée${hidden > 1 ? 's' : ''}` : ''}</span>
        ${o ? `<span class="fstamp">${o.statut === 'terminee' ? 'Classé' : o.statut === 'en_cours' ? 'En cours' : 'Verrouillé'}</span>` : ''}</span></button>`; }).join('')}</div>`
      : '<div class="empty">Aucune aide de jeu pour l’instant.</div>'}`;
  }
  const list = inFolder(U.filter);
  return `<nav class="crumbs" aria-label="Fil d’Ariane"><button class="small" data-act="filter" data-id="all">← Tous les dossiers</button><span class="muted">Pièces à conviction ›</span></nav>
   <div class="hd"><h1>${esc(name(U.filter))}</h1><span class="muted sm">${list.length} pièce${list.length > 1 ? 's' : ''}</span></div>
   ${list.length ? `<div class="board"><div class="ev">${list.map(card).join('')}</div></div>` : '<div class="empty">Ce dossier est vide.</div>'}`;
}
function lightbox() {
  if (U.lbDos !== null && U.lbDos !== undefined && U.dossier) {
    const d = D.dossiers.find(x => x.id === U.dossier); const list = d ? d.images.filter(i => i.url) : [];
    const k = Math.min(U.lbDos, list.length - 1), im = list[k]; if (!im) return '';
    const n = list.length;
    return `<div class="lb" role="dialog" aria-modal="true" aria-label="${esc(im.legende || 'Image')}"><div class="bar"><span class="typed" style="font-size:19px">${esc(im.legende || '')}</span><button data-act="lbclose">Fermer</button></div>
     <div class="img"><img src="${esc(im.url)}" alt="${esc(im.legende)}"></div>
     <div class="bar">${n > 1 ? `<button data-act="dimg" data-id="${(k - 1 + n) % n}">← Précédente</button><span class="sm">${k + 1} / ${n}</span><button data-act="dimg" data-id="${(k + 1) % n}">Suivante →</button>` : ''}</div></div>`;
  }
  if (U.lbIll) {
    const cur = D.illus.find(i => i.id === U.lbIll); if (!cur) return '';
    const ss = seancesOf(cur.operation).map(s => s.id);
    const list = D.illus.filter(i => i.operation === cur.operation && i.url).sort((a, b) => (a.seance ? ss.indexOf(a.seance) + 1 : 0) - (b.seance ? ss.indexOf(b.seance) + 1 : 0) || a.ordre - b.ordre);
    const k = list.findIndex(i => i.id === cur.id), n = list.length;
    return `<div class="lb" role="dialog" aria-modal="true" aria-label="${esc(cur.legende || 'Illustration')}"><div class="bar"><span class="typed" style="font-size:19px">${esc(cur.legende || '')}</span><button data-act="lbclose">Fermer</button></div>
     <div class="img">${cur.url ? `<img src="${esc(cur.url)}" alt="${esc(cur.legende)}">` : ''}</div>
     <div class="bar">${n > 1 && k >= 0 ? `<button data-act="ill" data-id="${list[(k - 1 + n) % n].id}">← Précédente</button><span class="sm">${k + 1} / ${n}</span><button data-act="ill" data-id="${list[(k + 1) % n].id}">Suivante →</button>` : ''}</div></div>`;
  }
  if (U.lbBadge) {
    const a = agentById(U.lbBadge), b = D.badges[U.lbBadge];
    if (!a || !okImg(b)) return '';
    return `<div class="lb" role="dialog" aria-modal="true" aria-label="Badge de ${esc(a.data.name)}"><div class="bar"><span class="typed" style="font-size:19px">Badge · ${esc(a.data.name)}</span><button data-act="lbclose">Fermer</button></div>
     <div class="img"><img class="badge-big" src="${esc(b)}" alt="Badge de ${esc(a.data.name)}"></div><div class="bar"></div></div>`;
  }
  if (!U.lb) return '';
  const list = groupAides().filter(h => (isMJ() || h.visible) && (U.view !== 'aides' || U.filter === 'all' || (U.filter ? h.operation === U.filter : (!h.operation || !opById(h.operation)))));
  const i = list.findIndex(h => h.id === U.lb); if (i < 0) return '';
  const h = list[i], n = list.length;
  return `<div class="lb" role="dialog" aria-modal="true" aria-label="${esc(h.titre)}"><div class="bar"><span class="typed" style="font-size:19px">${esc(h.titre)}</span><span class="row">${h.url && !isAudio(h) ? `<a class="btn small" style="border-color:#8f9b84;color:#ecebdf" href="${esc(h.url)}" target="_blank" rel="noopener">Ouvrir en grand</a>` : ''}<button data-act="lbclose">Fermer</button></span></div>
   <div class="img">${isAudio(h) && h.url ? `<div class="audio-lb">${TAPE}<audio controls preload="metadata" src="${esc(h.url)}"></audio></div>` : h.url ? `<img src="${esc(h.url)}" alt="${esc(h.titre)}">` : '<div class="noimg" style="width:300px">Pas d’image</div>'}</div>
   <div class="bar">${n > 1 ? `<button data-act="lb" data-id="${list[(i - 1 + n) % n].id}">← Précédente</button><span class="sm">${i + 1} / ${n}</span><button data-act="lb" data-id="${list[(i + 1) % n].id}">Suivante →</button>` : ''}</div></div>`;
}

/* ------------------------------------------------------------ espace MJ */
function mj() {
  const g = groupById(G()), ag = groupAgents(), ops = groupOps(), aides = groupAides();
  const pend = D.profils.filter(p => p.role === 'attente'), joueurs = D.profils.filter(p => p.role === 'joueur'), refus = D.profils.filter(p => p.role === 'refuse');
  const free = (D.agents.find(a => !a.joueur) || {}).id;
  const opts = sel => D.groupes.map(gr => `<optgroup label="${esc(gr.nom)}">${D.agents.filter(a => a.groupe === gr.id).map(a => `<option value="${a.id}"${sel && a.id === free ? ' selected' : ''}>${esc(a.data.name)}${a.joueur ? ' (' + esc(playerOf(a)) + ')' : ''}</option>`).join('')}</optgroup>`).join('');
  const accr = `${pend.length ? pend.map(p => `<div class="pend"><p style="margin:0 0 6px"><b>${esc(p.discord)}</b> <span class="sm muted">connecté le ${fmtD(p.cree_le)}</span></p>
     ${D.agents.length ? `<div class="row"><select data-pend="${p.id}" aria-label="Rattacher à l’agent" style="flex:1 1 220px">${opts(true)}</select><button class="small primary" data-act="accr" data-id="${p.id}">Accréditer</button><button class="small danger" data-act="refuse" data-id="${p.id}" data-confirm>Refuser</button></div>` : '<p class="sm muted">Crée d’abord les agents pour pouvoir le rattacher.</p>'}</div>`).join('') : '<p class="muted" style="margin-top:0">Aucune demande en attente.</p>'}
   ${joueurs.length ? `<h4 class="subh4">Joueurs accrédités</h4><table class="stack"><thead><tr><th>Discord</th><th>Agent</th><th>Groupe</th><th></th></tr></thead><tbody>${joueurs.map(p => { const a = D.agents.find(x => x.joueur === p.id); return `<tr><td>${esc(p.discord)}</td><td>${esc(a ? a.data.name : '—')}</td><td>${esc(groupById(p.groupe).nom)}</td><td class="n"><button class="small danger" data-act="retirer" data-id="${p.id}" data-confirm>Retirer l’accès</button></td></tr>`; }).join('')}</tbody></table>` : ''}
   ${refus.length ? `<h4 class="subh4">Comptes refusés</h4>${refus.map(p => `<div class="row" style="margin-bottom:6px"><span>${esc(p.discord)}</span><button class="small" data-act="retirer" data-id="${p.id}">Remettre en attente</button></div>`).join('')}` : ''}
   <p class="sm muted">Chaque compte Discord qui se connecte arrive ici. Il ne voit rien tant que tu ne l’as pas rattaché à un agent.</p>`;
  const san = `${ag.length ? `<table class="stack"><thead><tr><th>Agent</th><th>Joueur</th><th>SAN</th><th>Max</th><th>Seuil</th><th></th></tr></thead><tbody>${ag.map(a => { const s = D.secrets[a.id] || { san: 0, san_max: 99, seuil: 0 }; return `<tr><td><span class="row">${portrait(a, 'pt')}${esc(a.data.name)}</span></td><td>${esc(playerOf(a) || '—')}</td>
     <td class="n"><input type="number" data-secret="${a.id}" data-f="san" value="${s.san}" style="width:80px" aria-label="SAN de ${esc(a.data.name)}"></td>
     <td class="n"><input type="number" data-secret="${a.id}" data-f="san_max" value="${s.san_max}" style="width:80px" aria-label="SAN max de ${esc(a.data.name)}"></td>
     <td class="n"><input type="number" data-secret="${a.id}" data-f="seuil" value="${s.seuil}" style="width:80px" aria-label="Seuil de ${esc(a.data.name)}"></td>
     <td class="n"><button class="small danger" data-act="delagent" data-id="${a.id}" data-confirm>Supprimer</button></td></tr>`; }).join('')}</tbody></table>` : '<p class="muted">Aucun agent dans ce groupe.</p>'}
   <p class="sm muted">Ces valeurs ne sont jamais envoyées aux navigateurs des joueurs.</p>`;
  const aidesHtml = `<div class="mjbar"><div><label for="ah-t">Titre</label><input id="ah-t" placeholder="ex. Carte de la côte"></div>
    <div><label for="ah-o">Opération</label><select id="ah-o"><option value="">Hors opération</option>${ops.map(o => `<option value="${o.id}"${o.id === U.op ? ' selected' : ''}>${esc(o.titre)}</option>`).join('')}</select></div>
    <div><label for="ah-f">Image ou enregistrement audio</label><input id="ah-f" type="file" accept="image/*,audio/*"></div>
    <div style="flex:0 0 auto"><button class="primary" data-act="addaide">Ajouter</button></div></div>
   <p class="sm muted" style="margin-top:-6px">Une nouvelle pièce est cachée aux joueurs : rends-la visible au bon moment.</p>
   ${aides.length ? `<ul class="list">${aides.map(h => `<li class="row" style="padding:8px 0;justify-content:space-between"><span><b>${esc(h.titre)}</b><br><span class="sm muted">${esc((opById(h.operation) || {}).titre || 'Hors opération')}${h.visible ? ' · visible' : ' · cachée'}</span></span>
     <span class="row"><button class="small${h.visible ? '' : ' primary'}" data-act="toggleaide" data-id="${h.id}">${h.visible ? 'Cacher' : 'Montrer aux joueurs'}</button><button class="small danger" data-act="delaide" data-id="${h.id}" data-confirm>Supprimer</button></span></li>`).join('')}</ul>` : ''}`;
  const sync = `<p style="margin-top:0">Pour <b>importer</b>, choisis le fichier préparé par Claude depuis Foundry. Les fiches déjà importées sont mises à jour, ce qui écrase les modifications faites ici par les joueurs. <b>Exporter</b> télécharge les fiches du groupe, SAN comprise, pour les reporter dans Foundry.</p>
   <label for="impf">Fichier d’import (.json)</label><input id="impf" type="file" accept=".json,application/json" style="margin-bottom:10px">
   <textarea id="imp" placeholder="[ { &quot;foundry_id&quot;: &quot;…&quot;, &quot;data&quot;: { … } } ]" aria-label="Données à importer"></textarea>
   <div class="row" style="margin-top:10px"><button class="primary" data-act="import">Importer dans ${esc(g.nom)}</button><button data-act="export">Exporter ${esc(g.nom)}</button></div>`;
  return `<div class="hd"><h1>Espace MJ</h1><span class="muted sm">${esc(g.nom)}</span></div>
  <div class="sheetgrid" style="margin-top:0">
   ${panel('person', 'Voir comme un joueur', `<p class="sm muted" style="margin-top:0">Affiche le site tel que le voit le joueur d’un agent : sans SAN, sans opérations verrouillées ni aides cachées.</p>
     ${D.agents.length ? `<div class="row"><select id="pv-a" aria-label="Agent" style="flex:1 1 220px">${opts(false)}</select><button class="primary small" data-act="preview-on">Voir comme ce joueur</button></div>` : '<p class="muted">Aucun agent.</p>'}`, 'wide brass')}
   ${panel('key', 'Accréditations' + (pend.length ? ` <span class="badge">${pend.length}</span>` : ''), accr, 'wide')}
   ${panel('stats', 'Groupe affiché', `<div class="grid" style="gap:12px"><div><label for="g-n">Nom</label><input id="g-n" data-g="nom" value="${esc(g.nom)}"></div><div><label for="g-a">Année de la campagne</label><input id="g-a" data-g="annee" value="${esc(g.annee || '')}" placeholder="ex. 2011"></div><div><label for="g-m">Monde Foundry</label><input id="g-m" data-g="monde" value="${esc(g.monde)}"></div></div><p class="sm muted">Change de groupe avec le menu en haut de la page.</p>`)}
   ${panel('person', 'Nouvel agent', `<label for="na">Nom</label><div class="row"><input id="na" style="flex:1 1 200px" placeholder="Nom de l’agent"><button class="small primary" data-act="newagent">Créer</button></div><p class="sm muted">Il rejoint ${esc(g.nom)}. Tu pourras compléter sa fiche dans l’onglet Agents.</p>`)}
   ${panel('pulse', 'Agents et santé mentale', san, 'wide red')}
   ${panel('photo', 'Aides de jeu', aidesHtml, 'wide')}
   ${panel('sync', 'Synchronisation Foundry', sync, 'wide brass')}
  </div>`;
}

/* ------------------------------------------------------------ rendu */
function render() {
  if (U.state !== 'app') { app.innerHTML = outside(); return; }
  const v = { tableau, agents, operations, notes, aides: aidesView, mj }[U.view] || tableau;
  const body = v();
  app.innerHTML = header() + tabs() + `<main class="sheet">${body}</main><p class="foot">Archives des cellules · les fiches s’enregistrent automatiquement.</p>` + lightbox();
}
function route() {
  const h = location.hash.slice(1);
  const ok = VIEWS.some(v => v[0] === h) || (h === 'mj' && isMJ());
  const prev = U.view;
  U.view = ok ? h : 'tableau'; if (prev !== U.view) window.scrollTo(0, 0); U.lb = U.pendingLb || null; U.pendingLb = null; U.lbBadge = null; U.lbIll = null; U.lbDos = null; if (U.view !== 'notes') { U.dossier = null; U.liaison = null; } render();
}
window.addEventListener('hashchange', route);

/* ------------------------------------------------------------ interactions */
function setPath(o, p, v) { const k = p.split('.'); let x = o; for (let i = 0; i < k.length - 1; i++) x = x[k[i]]; x[k[k.length - 1]] = v; }
const saveAgent = a => later('a' + a.id, () => api.majAgent(a.id, { data: a.data }));
const saveSecret = id => later('s' + id, () => { const s = D.secrets[id]; return api.majSecret(id, { san: s.san, san_max: s.san_max, seuil: s.seuil }); }, 600);
async function refreshAll() { await reload(); render(); }

document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  if (t.hasAttribute('data-confirm') && !t.dataset.armed) {
    t.dataset.armed = '1'; const old = t.textContent; t.textContent = 'Confirmer ?';
    setTimeout(() => { if (t.isConnected) { delete t.dataset.armed; t.textContent = old; } }, 4000); return;
  }
  const id = t.dataset.id;
  switch (t.dataset.act) {
    case 'login': try { const r = await api.login(); if (r && r.error) throw r.error; } catch (err) { fail(err); } return;
    case 'logout': await api.logout().catch(() => {}); U.uid = null; U.profil = null; U.state = 'login'; render(); return;
    case 'refresh': U.state = 'loading'; render(); try { await reload(); } catch (err) { U.state = 'error'; U.err = err.message; } route(); return;
    case 'preview-on': { const a = agentById(document.getElementById('pv-a').value); if (!a) return; U.savedGroup = U.group; U.preview = a.id; U.group = a.groupe; U.agent = a.id; U.op = null; U.filter = 'all'; location.hash = 'tableau'; route(); window.scrollTo(0, 0); return; }
    case 'preview-off': U.preview = null; U.group = U.savedGroup || U.group; U.agent = null; U.op = null; U.filter = 'all'; location.hash = 'mj'; route(); return;
    case 'openpiece': { const h = D.aides.find(x => x.id === id); if (!h) return; U.filter = h.operation || ''; U.pendingLb = id; location.hash = 'aides'; return; }
    case 'opendossier': U.dossier = id; location.hash = 'notes'; window.scrollTo(0, 0); return;
    case 'filadd': { const g = groupById(G()); g.fil = [...arrOf(g.fil), { date: '', texte: '' }]; await run(() => api.majGroupe(g.id, { fil: g.fil })); break; }
    case 'fildel': { const g = groupById(G()); g.fil = arrOf(g.fil).filter((_, i) => i !== +id); await run(() => api.majGroupe(g.id, { fil: g.fil }), 'Événement retiré'); break; }
    case 'chkadd': { const g = groupById(G()); g.checklist = [...arrOf(g.checklist), { texte: '' }]; await run(() => api.majGroupe(g.id, { checklist: g.checklist })); break; }
    case 'chkdel': { const g = groupById(G()); g.checklist = arrOf(g.checklist).filter((_, i) => i !== +id); await run(() => api.majGroupe(g.id, { checklist: g.checklist }), 'Élément retiré'); break; }
    case 'liaison': U.liaison = id || null; window.scrollTo(0, 0); break;
    case 'refreshmsg': await run(async () => { D.msgs = await api.messages(); }); break;
    case 'sendmsg': {
      const ta = document.getElementById('lz-' + id), texte = ta ? ta.value.trim() : '';
      if (!texte) { if (ta) ta.focus(); return; }
      t.disabled = true;
      await run(async () => { await api.envoyerMessage({ agent: id, de_mj: realMJ(), texte }); D.msgs = await api.messages(); }, 'Transmis');
      break;
    }
    case 'rollmsg': {
      const sel = document.getElementById('dz-' + id), mod = +(document.getElementById('dm-' + id) || {}).value || 0;
      if (!sel) return; const [label, v] = sel.value.split('|'), base = +v || 0, cible = Math.max(0, Math.min(99, base + mod));
      const { d, r } = rollDG(cible), ta = document.getElementById('lz-' + id), texte = ta ? ta.value.trim() : '';
      t.disabled = true;
      await run(async () => { await api.envoyerMessage({ agent: id, de_mj: false, texte, jet: { label, cible, mod, d, r } }); D.msgs = await api.messages(); }, `${label} : ${d} — ${r}`);
      break;
    }
    case 'rollask': {
      const m = D.msgs.find(x => x.id === id), a = m && agentById(m.agent); if (!a || a.joueur !== U.uid) return;
      const ask = t.dataset.ask, mod = +t.dataset.mod || 0, sk = skillOf(a, ask); if (!sk) return;
      if (D.msgs.some(x => x.jet && x.jet.ref === id && fold(x.jet.ask) === fold(ask))) return;
      if (sk.hidden) {
        const { d } = rollDG(0); t.disabled = true;
        await run(async () => { await api.envoyerMessage({ agent: a.id, de_mj: false, texte: '', jet: { label: 'SAN', ask, ref: id, hidden: true, mod, d, r: 'transmis au meneur' } }); D.msgs = await api.messages(); }, `SAN : ${d} — transmis au meneur`);
        break;
      }
      const cible = Math.max(0, Math.min(99, sk.base + mod)), { d, r } = rollDG(cible);
      t.disabled = true;
      await run(async () => { await api.envoyerMessage({ agent: a.id, de_mj: false, texte: '', jet: { label: sk.label, ask, ref: id, cible, mod, d, r } }); D.msgs = await api.messages(); }, `${sk.label} : ${d} — ${r}`);
      break;
    }
    case 'delmsg': await run(async () => { await api.supprMessage(id); D.msgs = await api.messages(); }, 'Message supprimé'); break;
    case 'goagent': U.agent = id; location.hash = 'agents'; return;
    case 'agent': U.agent = id; break;
    case 'op': U.op = id; break;
    case 'openop': U.op = id; location.hash = 'operations'; return;
    case 'openaides': U.filter = id; location.hash = 'aides'; if (U.view === 'aides') render(); return;
    case 'filter': U.filter = id; break;
    case 'lb': U.lb = id; break;
    case 'lbclose': U.lb = null; U.lbBadge = null; U.lbIll = null; U.lbDos = null; break;
    case 'dossier': U.dossier = id || null; U.lbDos = null; window.scrollTo(0, 0); break;
    case 'dimg': U.lbDos = +id; break;
    case 'newdossier': await run(async () => { const d = await api.creerDossier({ agent: id, titre: 'Nouveau dossier', sous_titre: '', texte: '', visible: false, ordre: D.dossiers.filter(x => x.agent === id).length }); await reload(); U.dossier = d.id; }); break;
    case 'dvis': { const d = D.dossiers.find(x => x.id === id); await run(async () => { await api.majDossier(id, { visible: !d.visible }); await reload(); }, d.visible ? 'Dossier masqué' : 'Dossier visible par le joueur'); break; }
    case 'ddel': { const d = D.dossiers.find(x => x.id === id); await run(async () => { await api.supprDossier(d); U.dossier = null; await reload(); }, 'Dossier supprimé'); break; }
    case 'dimgdel': { const d = D.dossiers.find(x => x.id === U.dossier), im = d.images[+id]; await run(async () => { if (im.path) await api.retirerFichierDossier(im.path); d.images.splice(+id, 1); await api.imagesDossier(d.id, d.images); await reload(); }, 'Image retirée'); break; }
    case 'ill': U.lbIll = id; break;
    case 'delill': { const il = D.illus.find(x => x.id === id); await run(async () => { await api.supprIllustration(il); await reload(); }, 'Image retirée'); break; }
    case 'badge': U.lbBadge = id; break;
    case 'delbadge': await run(async () => { await api.delBadge(id); D.badges[id] = null; }, 'Badge retiré'); break;
    case 'add': { const a = agentById(U.agent), k = t.dataset.k; a.data[k].push(k === 'liens' ? { n: '', s: 0 } : k === 'comps' ? { n: '', v: 0 } : { n: '', c: '', d: '', p: '' }); saveAgent(a); break; }
    case 'del': { const a = agentById(t.dataset.a); a.data[t.dataset.k].splice(+t.dataset.i, 1); saveAgent(a); break; }
    case 'delportrait': { const a = agentById(id); a.portrait = null; await run(() => api.majAgent(a.id, { portrait: null }), 'Photo retirée'); break; }
    case 'newop': await run(async () => { const o = await api.creerOp({ groupe: G(), titre: 'Nouvelle opération', statut: 'verrouillee', ordre: groupOps().length }); U.op = o.id; await reload(); }); break;
    case 'delop': await run(async () => { await api.supprOp(id); U.op = null; await reload(); }, 'Opération supprimée'); break;
    case 'addseance': await run(async () => { const ss = seancesOf(id); await api.creerSeance({ operation: id, numero: ss.length ? Math.max(...ss.map(s => s.numero)) + 1 : 1, date: today() }); await reload(); }); break;
    case 'delseance': await run(async () => { await api.supprSeance(id); await reload(); }, 'Séance supprimée'); break;
    case 'accr': { const sel = document.querySelector(`[data-pend="${id}"]`); await run(async () => { await api.accrediter(id, sel.value); await reload(); }, 'Joueur accrédité'); break; }
    case 'refuse': await run(async () => { await api.retirer(id, true); await reload(); }); break;
    case 'retirer': await run(async () => { await api.retirer(id, false); await reload(); }); break;
    case 'newagent': { const n = document.getElementById('na').value.trim(); if (!n) { document.getElementById('na').focus(); return; }
      await run(async () => { const a = await api.creerAgent(G(), norm({ name: n })); U.agent = a.id; await reload(); }, 'Agent créé'); break; }
    case 'delagent': await run(async () => { await api.supprAgent(id); await reload(); }, 'Agent supprimé'); break;
    case 'addaide': {
      const titre = document.getElementById('ah-t').value.trim(), f = document.getElementById('ah-f').files[0];
      if (!titre) { document.getElementById('ah-t').focus(); return; }
      t.disabled = true; t.textContent = 'Envoi…';
      await run(async () => { const file = f ? (f.type.startsWith('audio/') ? f : await imageFile(f, 2400, 2400, false)) : null; await api.creerAide({ groupe: G(), operation: document.getElementById('ah-o').value || null, titre, visible: false }, file); await reload(); }, 'Pièce ajoutée');
      break;
    }
    case 'toggleaide': { const h = D.aides.find(x => x.id === id); await run(async () => { await api.majAide(id, { visible: !h.visible }); await reload(); }); break; }
    case 'delaide': { const h = D.aides.find(x => x.id === id); await run(async () => { await api.supprAide(h); await reload(); }, 'Pièce supprimée'); break; }
    case 'import': {
      let liste; try { liste = JSON.parse(document.getElementById('imp').value); } catch (err) { toast('Données illisibles : ' + err.message, true); return; }
      if (liste && !Array.isArray(liste) && Array.isArray(liste.dossiers_perso)) {
        t.disabled = true; t.textContent = 'Import en cours…';
        await run(async () => {
          let n = 0, manquants = [];
          for (const x of liste.dossiers_perso) {
            const a = D.agents.find(y => (x.foundry_id && y.foundry_id === x.foundry_id)) || D.agents.find(y => y.data.name.toLowerCase() === String(x.agent || '').toLowerCase());
            if (!a) { manquants.push(x.agent || x.foundry_id); continue; }
            const ex = D.dossiers.find(y => y.agent === a.id && y.titre.trim().toLowerCase() === String(x.titre || 'Dossier').trim().toLowerCase());
            const d = ex || await api.creerDossier({ agent: a.id, titre: x.titre || 'Dossier', sous_titre: x.sous_titre || '', texte: x.texte || '', visible: !!x.visible, ordre: Number.isFinite(x.ordre) ? x.ordre : 0 });
            const imgs = ex ? (ex.images || []).map(({ url, ...i }) => i) : [], vues = new Set(imgs.map(i => i.legende));
            for (const im of x.images || []) if (okImg(im.image) && !vues.has(im.legende || '')) imgs.push({ path: await api.envoyerImageDossier(d.id, dataUrlFile(im.image, im.fichier)), legende: im.legende || '' });
            if (imgs.length) await api.imagesDossier(d.id, imgs);
            n++;
          }
          await reload(); toast(n + ' dossier(s) importé(s)' + (manquants.length ? ' · agents introuvables : ' + manquants.join(', ') : ''), !!manquants.length); location.hash = 'notes';
        });
        return;
      }
      if (liste && !Array.isArray(liste) && Array.isArray(liste.checklist)) {
        const gid = liste.groupe && D.groupes.some(g => g.id === liste.groupe) ? liste.groupe : G();
        await run(async () => { await api.majGroupe(gid, { checklist: liste.checklist.map(it => ({ texte: String(it.texte || ''), ...(it.lien ? { lien: it.lien } : {}) })) }); await reload(); location.hash = 'tableau'; render(); }, 'Liste à cocher mise à jour');
        return;
      }
      if (liste && !Array.isArray(liste) && liste.complement_pour) {
        t.disabled = true; t.textContent = 'Import en cours…';
        await run(async () => { const o = await importComplement(liste); await reload(); U.op = o.id; toast('Opération complétée'); location.hash = 'operations'; });
        return;
      }
      if (liste && !Array.isArray(liste) && liste.illustrations_pour) {
        const nom = String(liste.illustrations_pour).trim().toLowerCase();
        const o = D.ops.find(y => y.titre.trim().toLowerCase() === nom && (!liste.groupe || y.groupe === liste.groupe)) || D.ops.find(y => y.titre.trim().toLowerCase() === nom);
        if (!o) { toast('Opération « ' + liste.illustrations_pour + ' » introuvable : importe d’abord son dossier.', true); return; }
        const seIds = {}; seancesOf(o.id).forEach(s => { seIds[s.numero] = s.id; });
        t.disabled = true; t.textContent = 'Import en cours…';
        await run(async () => { await importIllus(o.id, seIds, liste.illustrations); await reload(); U.op = o.id; toast('Illustrations importées'); location.hash = 'operations'; });
        return;
      }
      if (liste && !Array.isArray(liste) && liste.operation) {
        const dossier = liste; t.disabled = true; t.textContent = 'Import en cours…';
        await run(async () => { const o = await importOperation(dossier); await reload(); if (o.groupe && D.groupes.some(g => g.id === o.groupe)) U.group = o.groupe; U.op = o.id; toast('Opération importée'); location.hash = 'operations'; });
        return;
      }
      if (!Array.isArray(liste)) { toast('Données illisibles : fichier non reconnu', true); return; }
      liste = liste.map(x => ({ ...x, groupe: x.groupe || G(), data: norm(x.data) }));
      const badges = liste.filter(x => x.foundry_id && okImg(x.badge)).map(x => [x.foundry_id, x.badge]);
      liste = liste.map(({ badge, ...x }) => x);
      await run(async () => {
        const n = await api.importer(liste); await reload();
        for (const [fid, img] of badges) { const a = D.agents.find(y => y.foundry_id === fid); if (a) { await api.setBadge(a.id, img); D.badges[a.id] = img; } }
        toast(n + ' fiche(s) importée(s)' + (badges.length ? ', ' + badges.length + ' badge(s)' : ''));
      }); break;
    }
    case 'export': {
      const out = groupAgents().map(a => ({ foundry_id: a.foundry_id, groupe: a.groupe, joueur: playerOf(a), data: a.data, ...(D.secrets[a.id] ? { san: D.secrets[a.id].san, san_max: D.secrets[a.id].san_max, seuil: D.secrets[a.id].seuil } : {}) }));
      const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
      const l = document.createElement('a'); l.href = url; l.download = `agents-${G()}-${today()}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); return;
    }
    default: return;
  }
  render();
});

document.addEventListener('input', e => {
  if (U.preview) return;
  const t = e.target, ds = t.dataset;
  if (ds.a && ds.f) {
    const a = agentById(ds.a); if (!a || !canEdit(a)) return;
    const v = t.type === 'checkbox' ? t.checked : t.type === 'number' ? (t.value === '' ? 0 : +t.value) : t.value;
    setPath(a.data, ds.f, v);
    if (ds.f.startsWith('stats.')) { const el = document.getElementById('x5-' + ds.f.slice(6)); if (el) el.textContent = '×5 = ' + (v * 5); }
    saveAgent(a);
  } else if (ds.secret && isMJ()) {
    if (!D.secrets[ds.secret]) return; D.secrets[ds.secret][ds.f] = +t.value || 0; saveSecret(ds.secret);
  } else if (ds.note === 'commune') {
    const g = G(); D.notesC[g] = { groupe: g, texte: t.value, modifie_par: U.profil.discord, modifie_le: new Date().toISOString() };
    const c = document.getElementById('cby'); if (c) c.textContent = 'Dernière modification : vous, à l’instant';
    later('nc' + g, () => api.sauverNoteCommune(g, D.notesC[g].texte, U.profil.discord), 1000);
  } else if (ds.note === 'perso') {
    D.notePerso = t.value; later('np', () => api.sauverNotePerso(U.uid, D.notePerso), 1000);
  } else if (ds.op && ds.of) {
    const o = opById(ds.op); o[ds.of] = t.value; later('o' + o.id + ds.of, () => api.majOp(o.id, { [ds.of]: o[ds.of] }));
  } else if (ds.se && ds.sf) {
    const s = D.seances.find(x => x.id === ds.se); s[ds.sf] = ds.sf === 'numero' ? (+t.value || 1) : (t.value || (ds.sf === 'date' ? null : ''));
    later('se' + s.id + ds.sf, () => api.majSeance(s.id, { [ds.sf]: s[ds.sf] }));
  } else if (ds.dos && ds.df) {
    const d = D.dossiers.find(x => x.id === ds.dos); d[ds.df] = t.value; later('d' + d.id + ds.df, () => api.majDossier(d.id, { [ds.df]: d[ds.df] }));
    if (ds.df === 'texte') { const pv = document.querySelector('.dossier-perso > .dtext'); if (pv) pv.innerHTML = richText(t.value); }
  } else if (ds.dimg !== undefined && U.dossier) {
    const d = D.dossiers.find(x => x.id === U.dossier); d.images[+ds.dimg].legende = t.value; later('di' + d.id, () => api.imagesDossier(d.id, d.images));
  } else if (ds.fil !== undefined && ds.ff && ds.ff !== 'lien') {
    const g = groupById(G()); g.fil[+ds.fil][ds.ff] = t.value; later('fil' + g.id, () => api.majGroupe(g.id, { fil: g.fil }));
  } else if (ds.chk !== undefined && ds.cf === 'texte') {
    const g = groupById(G()); g.checklist[+ds.chk].texte = t.value; later('chk' + g.id, () => api.majGroupe(g.id, { checklist: g.checklist }));
  } else if (ds.ill) {
    const il = D.illus.find(x => x.id === ds.ill); il.legende = t.value; later('il' + il.id, () => api.majIllustration(il.id, { legende: il.legende }));
  } else if (ds.g) {
    const g = groupById(G()); g[ds.g] = t.value; later('g' + g.id + ds.g, () => api.majGroupe(g.id, { [ds.g]: g[ds.g] }));
  }
});

document.addEventListener('change', async e => {
  if (U.preview) return;
  const t = e.target;
  if (t.dataset.portrait) {
    const a = agentById(t.dataset.portrait); if (!a || !canEdit(a) || !t.files[0]) return;
    await run(async () => { a.portrait = await imageFile(t.files[0], 360, 450, true); await api.majAgent(a.id, { portrait: a.portrait }); }, 'Photo enregistrée');
    render();
  } else if (t.dataset.fil !== undefined && t.dataset.ff === 'lien') {
    const g = groupById(G()); g.fil[+t.dataset.fil].lien = parseLien(t.value); await run(() => api.majGroupe(g.id, { fil: g.fil }), 'Lien enregistré');
  } else if (t.dataset.chk !== undefined && t.dataset.cf === 'lien') {
    const g = groupById(G()); g.checklist[+t.dataset.chk].lien = parseLien(t.value); await run(() => api.majGroupe(g.id, { checklist: g.checklist }), 'Lien enregistré');
  } else if (t.dataset.prep !== undefined) {
    const k = t.dataset.prep, c = new Set(D.prep[U.uid] || []); if (t.checked) c.add(k); else c.delete(k);
    D.prep[U.uid] = [...c]; const li = t.closest('.chk'); if (li) li.classList.toggle('on', t.checked);
    await run(() => api.sauverPreparation(U.uid, D.prep[U.uid]), t.checked ? 'C’est noté' : 'Enregistré');
  } else if (t.dataset.dosimg) {
    const d = D.dossiers.find(x => x.id === t.dataset.dosimg), files = [...t.files]; if (!d || !files.length) return;
    await run(async () => { for (const f of files) { const path = await api.envoyerImageDossier(d.id, await imageFile(f, 1800, 1800, false)); d.images.push({ path, legende: '' }); } await api.imagesDossier(d.id, d.images); await reload(); }, files.length > 1 ? 'Images ajoutées' : 'Image ajoutée');
    render();
  } else if (t.dataset.illop) {
    const files = [...t.files]; if (!files.length) return;
    const op = t.dataset.illop, se = t.dataset.illse || null;
    await run(async () => { let n = illusOf(op, se).length; for (const f of files) await api.creerIllustration({ operation: op, seance: se, legende: '', ordre: n++ }, await imageFile(f, 1800, 1800, false)); await reload(); }, files.length > 1 ? 'Images ajoutées' : 'Image ajoutée');
    render();
  } else if (t.dataset.badgefile) {
    const a = agentById(t.dataset.badgefile); if (!a || !canEdit(a) || !t.files[0]) return;
    await run(async () => { const img = await badgeImage(t.files[0]); await api.setBadge(a.id, img); D.badges[a.id] = img; }, 'Badge enregistré');
    render();
  } else if (t.id === 'impf' && t.files[0]) { document.getElementById('imp').value = await t.files[0].text(); toast('Fichier chargé : clique sur Importer');
  } else if (t.dataset.in === 'group') { U.group = t.value; U.agent = null; U.op = null; U.filter = 'all'; render(); }
  else if (t.dataset.in === 'next') { const g = groupById(G()); g.prochaine_seance = t.value ? new Date(t.value).toISOString() : null; await run(() => api.majGroupe(g.id, { prochaine_seance: g.prochaine_seance }), 'Enregistré'); render(); }
  else if (t.dataset.opst) { const o = opById(t.dataset.opst); o.statut = t.value; await run(() => api.majOp(o.id, { statut: o.statut }), 'Statut enregistré'); render(); }
});

document.addEventListener('keydown', e => {
  if (!U.lb && !U.lbBadge && !U.lbIll && !(U.lbDos !== null && U.lbDos !== undefined)) return;
  if (e.key === 'Escape') { U.lb = null; U.lbBadge = null; U.lbIll = null; U.lbDos = null; render(); return; }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    const b = [...document.querySelectorAll('.lb [data-act="lb"], .lb [data-act="ill"], .lb [data-act="dimg"]')]; const btn = e.key === 'ArrowRight' ? b[1] : b[0];
    if (btn) { if (btn.dataset.act === 'dimg') U.lbDos = +btn.dataset.id; else if (U.lbIll) U.lbIll = btn.dataset.id; else U.lb = btn.dataset.id; render(); }
  }
});
setInterval(async () => {
  if (U.state !== 'app' || document.visibilityState !== 'visible' || !api.messages) return;
  try {
    const m = await api.messages(); if (m.length === D.msgs.length && (m[m.length - 1] || {}).id === (D.msgs[D.msgs.length - 1] || {}).id) return;
    D.msgs = m; const f = document.activeElement;
    if (f && f.matches('textarea, input, select') && (f.value || '').trim()) { const nav = document.querySelector('.tabs'); if (nav) nav.outerHTML = tabs(); return; }
    render();
  } catch (e) {}
}, 30000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && U.state === 'app' && Date.now() - U.lastLoad > 60000 && !Object.keys(timers).length)
    reload().then(render).catch(() => {});
});

/* ------------------------------------------------------------ démarrage */
api.onAuth((ev, s) => {
  if (ev === 'SIGNED_OUT') { U.uid = null; U.profil = null; U.state = 'login'; render(); }
  else if (s && s.user && s.user.id !== U.uid) enter(s);
});
api.session().then(s => { if (s) enter(s); else if (!U.uid) { U.state = 'login'; render(); } }).catch(() => { U.state = 'login'; render(); });
}
