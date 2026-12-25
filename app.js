// ============================================================
// PádelClub · Motor de Torneos Americano y Mexicano (Vanilla JS)
// ============================================================
const WHIST_STARTERS = {
  8: [[7,0,1,3],[2,6,4,5]],
  12: [[11,0,1,3],[2,9,6,7],[4,10,5,8]],
  16: [[15,0,1,2],[3,6,9,11],[4,13,8,12],[5,10,7,14]]
};

const COURT_THEMES = {
  sunset: { name: 'Miami Sunset · Océano', turf: '#0e6496', turfAlt: '#1377b0', line: '#f0f9ff', wall: '#072842', glass: '#7dd3fc' },
  wptBlue: { name: 'Estadio Océano', turf: '#0e6496', turfAlt: '#1377b0', line: '#f0f9ff', wall: '#072842', glass: '#7dd3fc' },
  emerald: { name: 'Verde Club', turf: '#0f7658', turfAlt: '#138766', line: '#e6f7f1', wall: '#063729', glass: '#6ee7b7' },
  midnight: { name: 'Índigo Noche', turf: '#1e3a5f', turfAlt: '#244775', line: '#dbeafe', wall: '#0c1b2e', glass: '#93c5fd' }
};

const AVATAR_PALETTES = [
  ['#2563eb', '#1d4ed8'], ['#059669', '#047857'], ['#ea580c', '#c2410c'], ['#e11d48', '#be123c'],
  ['#0284c7', '#0369a1'], ['#db2777', '#9333ea'], ['#4f46e5', '#4338ca'], ['#d97706', '#b45309']
];

const STORAGE_KEY = 'padelclub_americano_state_v1';
const GROUPS_STORAGE_KEY = 'padelclub_groups_store_v1';
const INVITE_SESSION_KEY = 'padelclub_pending_invite_v1';
const THEME_KEY = 'padelclub_theme_v2';
const FINISH_MAP_KEY = 'padelclub_tournament_finished_v1';

let localGroupsStore = null;
let state = null;
let ui = {
  tab: 'canchas',
  lastRenderedTab: null,
  selectedTournamentId: null,
  selectedRound: null,
  highlightPlayerId: null,
  rankingSort: 'ptsPct',
  rankingSearch: '',
  standingsSort: 'points',
  playerSearch: '',
  auth: { role: 'viewer', playerId: null, isLoggedIn: false },
  photoUploadPlayerId: null,
  durationIntervalId: null,
  inlineScore: null,
  pendingInviteCode: null,
  pendingInvitePreview: null,
  publicTournamentId: null,
  isBootingCloud: false
};

// ============================================================
// THEME & CUSTOM NAV ICONS (RANKING & JUGADORES)
// ============================================================
function renderNavIcon(tab, size = 20, scope = 'm') {
  if (tab.id === 'ranking') {
    const g1 = `rk-gold-${scope}`, g2 = `rk-silv-${scope}`, g3 = `rk-brz-${scope}`, gs = `rk-star-${scope}`;
    return `<svg class="nav-custom-svg" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">
      <defs>
        <linearGradient id="${g1}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fde047"/><stop offset="55%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#d97706"/></linearGradient>
        <linearGradient id="${g2}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="50%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0284c7"/></linearGradient>
        <linearGradient id="${g3}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fdba74"/><stop offset="55%" stop-color="#ff5a36"/><stop offset="100%" stop-color="#c2410c"/></linearGradient>
        <linearGradient id="${gs}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef9c3"/><stop offset="100%" stop-color="#f59e0b"/></linearGradient>
      </defs>
      <path d="M12 1.6l1.05 2.13 2.35.34-1.7 1.66.4 2.34L12 6.96 9.9 8.07l.4-2.34-1.7-1.66 2.35-.34L12 1.6z" fill="url(#${gs})"/>
      <rect x="2.2" y="12.2" width="5.6" height="9.3" rx="1.6" fill="url(#${g2})"/>
      <rect x="9.2" y="8.8" width="5.6" height="12.7" rx="1.6" fill="url(#${g1})"/>
      <rect x="16.2" y="14.4" width="5.6" height="7.1" rx="1.6" fill="url(#${g3})"/>
      <rect x="2.2" y="12.2" width="5.6" height="2" rx="1" fill="#ffffff" opacity="0.28"/>
      <rect x="9.2" y="8.8" width="5.6" height="2.2" rx="1" fill="#ffffff" opacity="0.32"/>
      <rect x="16.2" y="14.4" width="5.6" height="1.8" rx="1" fill="#ffffff" opacity="0.25"/>
      <rect x="1.5" y="21" width="21" height="1.6" rx="0.8" fill="#64748b" opacity="0.55"/>
    </svg>`;
  }
  if (tab.id === 'jugadores') {
    const gc = `jg-cyan-${scope}`, go = `jg-coral-${scope}`;
    return `<svg class="nav-custom-svg" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">
      <defs>
        <linearGradient id="${gc}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#7dd3fc"/><stop offset="50%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0284c7"/></linearGradient>
        <linearGradient id="${go}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fdba74"/><stop offset="50%" stop-color="#ff6b4a"/><stop offset="100%" stop-color="#ea580c"/></linearGradient>
      </defs>
      <circle cx="16.8" cy="8" r="3.2" fill="url(#${go})"/>
      <path d="M13.6 20.4c0-3 2-5.1 4.6-5.1 2.2 0 3.8 1.6 3.8 4.1 0 .6-.4 1-1 1h-7.4z" fill="url(#${go})"/>
      <circle cx="9.1" cy="7.5" r="3.9" fill="url(#${gc})"/>
      <path d="M2.2 20.6c0-3.7 3-6.4 6.9-6.4s6.9 2.7 6.9 6.4c0 .6-.4 1-1 1H3.2c-.6 0-1-.4-1-1z" fill="url(#${gc})"/>
      <ellipse cx="7.8" cy="6.2" rx="1.2" ry="0.65" transform="rotate(-25 7.8 6.2)" fill="#ffffff" opacity="0.42"/>
      <ellipse cx="15.8" cy="6.9" rx="0.9" ry="0.5" transform="rotate(-25 15.8 6.9)" fill="#ffffff" opacity="0.38"/>
    </svg>`;
  }
  return tab.icon;
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const btn = document.getElementById('theme-btn');
  if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
  try { localStorage.setItem(THEME_KEY, theme); } catch {}
}

function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') || 'dark';
  applyTheme(cur === 'dark' ? 'light' : 'dark');
}

// ============================================================
// SEED DATA & STORAGE
// ============================================================
function generateSeedState() {
  const players = [
    { id: 'p1', name: 'Carlos Mendoza', nickname: '', side: 'Indiferente', hand: 'Diestro', isAdmin: true, pin: '1234', colorIdx: 0, photo: null, bio: 'Organizador de los jueves. Fanático de la bandeja.', joinedAt: '2026-09-01' },
    { id: 'p2', name: 'Valentina Ruiz', nickname: '', side: 'Indiferente', hand: 'Diestro', isAdmin: false, pin: '1111', colorIdx: 5, photo: null, bio: 'Defensa sólida y globo perfecto.', joinedAt: '2026-09-01' },
    { id: 'p3', name: 'Diego Morales', nickname: '', side: 'Indiferente', hand: 'Diestro', isAdmin: false, pin: '2222', colorIdx: 1, photo: null, bio: 'Remate por tres desde cualquier lado.', joinedAt: '2026-09-03' },
    { id: 'p4', name: 'Sofía Herrera', nickname: '', side: 'Indiferente', hand: 'Diestro', isAdmin: false, pin: '3333', colorIdx: 2, photo: null, bio: 'Especialista en chiquitas y boleas rápidas.', joinedAt: '2026-09-05' },
    { id: 'p5', name: 'Andrés Rojas', nickname: '', side: 'Indiferente', hand: 'Diestro', isAdmin: false, pin: '4444', colorIdx: 4, photo: null, bio: 'Siempre listo para un quinto set.', joinedAt: '2026-09-08' },
    { id: 'p6', name: 'Camila Torres', nickname: '', side: 'Indiferente', hand: 'Diestro', isAdmin: false, pin: '5555', colorIdx: 6, photo: null, bio: 'Se adapta a cualquier pareja.', joinedAt: '2026-09-10' },
    { id: 'p7', name: 'Mateo Vargas', nickname: '', side: 'Indiferente', hand: 'Diestro', isAdmin: false, pin: '6666', colorIdx: 3, photo: null, bio: 'Saque con efecto y víbora cruzada.', joinedAt: '2026-09-12' },
    { id: 'p8', name: 'Lucía Silva', nickname: '', side: 'Indiferente', hand: 'Diestro', isAdmin: false, pin: '7777', colorIdx: 7, photo: null, bio: 'No da una pelota por perdida.', joinedAt: '2026-09-15' }
  ];
  const allIds = players.map(p => p.id);
  const courtNames = ['Cancha 1 · Central', 'Cancha 2 · Panorámica', 'Cancha 3 · Techada', 'Cancha 4 · Cristal'];

  const t1Rounds = buildAmericanoSchedule(['p1','p2','p3','p4','p5','p6','p7','p8'], 2, 7, courtNames);
  applyPresetScores(t1Rounds, [[[14,10],[13,11]],[[16,8],[12,12]],[[15,9],[11,13]],[[17,7],[14,10]],[[12,12],[15,9]],[[10,14],[13,11]],[[16,8],[14,10]]], 24);

  const t2Rounds = buildAmericanoSchedule(['p3','p1','p4','p2','p7','p5','p8','p6'], 2, 7, courtNames);
  applyPresetScores(t2Rounds, [[[13,7],[11,9]],[[12,8],[10,10]],[[14,6],[9,11]],[[11,9],[12,8]],[[15,5],[10,10]],[[8,12],[13,7]],[[11,9],[14,6]]], 20);

  const t3Rounds = buildAmericanoSchedule(['p1','p3','p2','p5','p4','p7','p6','p8'], 2, 7, courtNames);
  t3Rounds[0].matches[0].scoreA = 15; t3Rounds[0].matches[0].scoreB = 9; t3Rounds[0].matches[0].status = 'confirmed';
  t3Rounds[0].matches[1].scoreA = 11; t3Rounds[0].matches[1].scoreB = 13; t3Rounds[0].matches[1].status = 'confirmed';
  t3Rounds[1].matches[0].scoreA = 14; t3Rounds[1].matches[0].scoreB = 10; t3Rounds[1].matches[0].status = 'confirmed';
  t3Rounds[1].matches[1].scoreA = 12; t3Rounds[1].matches[1].scoreB = 12; t3Rounds[1].matches[1].status = 'confirmed';
  t3Rounds[2].matches[0].scoreA = 16; t3Rounds[2].matches[0].scoreB = 8; t3Rounds[2].matches[0].status = 'pending';
  t3Rounds[2].matches[0].submittedBy = 'p2';

  const activeStart = new Date(Date.now() - 28 * 60 * 1000).toISOString();

  return {
    settings: {
      clubName: 'PádelClub · Los Jueves',
      adminPin: '1234',
      scoringMode: 'approval',
      courtTheme: 'sunset',
      defaultCourts: courtNames
    },
    players,
    tournaments: [
      { id: 't3', name: 'Americano Nocturno #3', date: new Date().toISOString().slice(0,10), location: 'Pádel Club Central', format: 'americano', status: 'active', pointsPerMatch: 24, freeScore: false, courtsCount: 2, totalRounds: 7, playerIds: allIds, courtNames: courtNames.slice(0,2), rounds: t3Rounds, createdBy: 'p1', createdAt: activeStart, finishedAt: null, durationSec: null },
      { id: 't2', name: 'Copa Relámpago #2', date: '2026-12-15', location: 'Pádel Club Central', format: 'americano', status: 'finished', pointsPerMatch: 20, freeScore: false, courtsCount: 2, totalRounds: 7, playerIds: allIds, courtNames: courtNames.slice(0,2), rounds: t2Rounds, createdBy: 'p1', createdAt: '2026-12-15T19:00:00Z', finishedAt: '2026-12-15T20:18:00Z', durationSec: 4680 },
      { id: 't1', name: 'Americano Apertura #1', date: '2026-12-08', location: 'Canchas Norte', format: 'americano', status: 'finished', pointsPerMatch: 24, freeScore: false, courtsCount: 2, totalRounds: 7, playerIds: allIds, courtNames: courtNames.slice(0,2), rounds: t1Rounds, createdBy: 'p1', createdAt: '2026-12-08T18:00:00Z', finishedAt: '2026-12-08T19:34:00Z', durationSec: 5640 }
    ]
  };
}

function applyPresetScores(rounds, matrix, totalPts) {
  rounds.forEach((rd, rIdx) => {
    rd.matches.forEach((m, mIdx) => {
      const pair = matrix[rIdx] && matrix[rIdx][mIdx];
      m.scoreA = pair ? pair[0] : Math.floor(totalPts / 2);
      m.scoreB = pair ? pair[1] : totalPts - Math.floor(totalPts / 2);
      m.status = 'confirmed';
    });
  });
}

function generateLocalInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function buildLocalStoreFromSingleState(single) {
  const gId = 'g_main';
  const clubName = single?.settings?.clubName || 'PádelClub · Los Jueves';
  const players = (single.players || []).map(p => ({
    ...p,
    isGuest: p.isGuest === true,
    hasAccount: p.isGuest !== true
  }));
  return {
    activeGroupId: gId,
    groups: [
      {
        id: gId,
        name: clubName,
        inviteCode: 'JUEV24',
        myRole: 'admin',
        settings: single.settings,
        players,
        tournaments: single.tournaments || []
      }
    ]
  };
}

function projectLocalActiveGroup(store) {
  const s = store || localGroupsStore;
  if (!s || !Array.isArray(s.groups) || !s.groups.length) return generateSeedState();
  const active = s.groups.find(g => g.id === s.activeGroupId) || s.groups[0];
  s.activeGroupId = active.id;
  const groupsMeta = s.groups.map(g => ({
    id: g.id,
    name: g.name,
    inviteCode: g.inviteCode,
    myRole: g.myRole || 'admin',
    memberCount: (g.players || []).length,
    scoringMode: g.settings?.scoringMode || 'approval',
    courtTheme: g.settings?.courtTheme || 'sunset',
    defaultCourts: g.settings?.defaultCourts || []
  }));
  return {
    multiGroup: true,
    groups: groupsMeta,
    activeGroup: groupsMeta.find(g => g.id === active.id) || groupsMeta[0],
    settings: active.settings,
    players: active.players,
    historicalPlayers: active.players,
    tournaments: active.tournaments
  };
}

function loadState() {
  try {
    const rawMulti = localStorage.getItem(GROUPS_STORAGE_KEY);
    if (rawMulti) {
      const parsed = JSON.parse(rawMulti);
      if (parsed && Array.isArray(parsed.groups) && parsed.groups.length) {
        localGroupsStore = parsed;
        return projectLocalActiveGroup(localGroupsStore);
      }
    }
  } catch {}
  let legacy = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.players && parsed.tournaments && parsed.settings) legacy = parsed;
    }
  } catch {}
  localGroupsStore = buildLocalStoreFromSingleState(legacy || generateSeedState());
  return projectLocalActiveGroup(localGroupsStore);
}

function saveState() {
  if (window.PadelCloud?.isEnabled()) return;
  try {
    if (!localGroupsStore || !Array.isArray(localGroupsStore.groups) || !localGroupsStore.groups.length) {
      localGroupsStore = buildLocalStoreFromSingleState(state);
    } else {
      const idx = localGroupsStore.groups.findIndex(g => g.id === (state?.activeGroup?.id || localGroupsStore.activeGroupId));
      if (idx >= 0) {
        localGroupsStore.groups[idx].name = state.settings?.clubName || localGroupsStore.groups[idx].name;
        localGroupsStore.groups[idx].settings = state.settings;
        localGroupsStore.groups[idx].players = state.players;
        localGroupsStore.groups[idx].tournaments = state.tournaments;
        if (state.activeGroup?.inviteCode) localGroupsStore.groups[idx].inviteCode = state.activeGroup.inviteCode;
      }
    }
    localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(localGroupsStore));
    state = projectLocalActiveGroup(localGroupsStore);
  } catch {
    showToast('Almacenamiento lleno. Reduce el tamaño de fotos o exporta un respaldo.', 'error');
  }
}

// ============================================================
// ROTATION ENGINE
// ============================================================
function shuffle(arr) {
  const c = [...arr];
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c;
}
function pairKey(a, b) { return a < b ? `${a}|${b}` : `${b}|${a}`; }

function buildAmericanoSchedule(playerIds, courtsCount, numRounds, courtNames) {
  const n = playerIds.length;
  const maxCourts = Math.max(1, Math.min(courtsCount, Math.floor(n / 4)));
  const names = courtNames || state?.settings?.defaultCourts || [];

  if (n === 4 && maxCourts === 1) {
    const base = [[[0,1,2,3]], [[0,2,1,3]], [[0,3,1,2]]];
    return Array.from({ length: numRounds }, (_, r) => ({
      number: r + 1, restIds: [],
      matches: base[r % 3].map((m, i) => ({
        id: `r${r+1}c${i+1}`, courtIndex: i, courtName: names[i] || `Cancha ${i+1}`,
        teamA: [playerIds[m[0]], playerIds[m[1]]], teamB: [playerIds[m[2]], playerIds[m[3]]],
        scoreA: null, scoreB: null, status: 'scheduled', submittedBy: null
      }))
    }));
  }

  if (WHIST_STARTERS[n] && maxCourts === n / 4) {
    const m = n - 1, starter = WHIST_STARTERS[n];
    return Array.from({ length: numRounds }, (_, r) => {
      const shift = r % m;
      return {
        number: r + 1, restIds: [],
        matches: starter.map((quad, idx) => {
          const mp = quad.map(q => q === m ? m : (q + shift) % m);
          return {
            id: `r${r+1}c${idx+1}`, courtIndex: idx, courtName: names[idx] || `Cancha ${idx+1}`,
            teamA: [playerIds[mp[0]], playerIds[mp[1]]], teamB: [playerIds[mp[2]], playerIds[mp[3]]],
            scoreA: null, scoreB: null, status: 'scheduled', submittedBy: null
          };
        })
      };
    });
  }

  const partnerHist = new Map(), oppHist = new Map();
  const restCount = new Map(playerIds.map(id => [id, 0]));
  const rounds = [], activeCount = maxCourts * 4;

  for (let r = 0; r < numRounds; r++) {
    const restNeeded = n - activeCount;
    const ranked = shuffle(playerIds).sort((a, b) => restCount.get(a) - restCount.get(b));
    const restIds = ranked.slice(0, restNeeded), activeIds = ranked.slice(restNeeded);
    restIds.forEach(id => restCount.set(id, restCount.get(id) + 1));

    let bestLayout = activeIds, bestPenalty = Infinity;
    for (let attempt = 0; attempt < 260; attempt++) {
      const perm = shuffle(activeIds);
      let penalty = 0;
      for (let c = 0; c < maxCourts; c++) {
        const a = perm[c*4], b = perm[c*4+1], d = perm[c*4+2], e = perm[c*4+3];
        const p1 = partnerHist.get(pairKey(a,b)) || 0, p2 = partnerHist.get(pairKey(d,e)) || 0;
        penalty += (p1 * 100 + p1 * p1 * 50) + (p2 * 100 + p2 * p2 * 50);
        for (const x of [a,b]) for (const y of [d,e]) {
          const o = oppHist.get(pairKey(x,y)) || 0;
          penalty += o * o * 8;
        }
      }
      if (penalty < bestPenalty) { bestPenalty = penalty; bestLayout = perm; if (penalty === 0) break; }
    }

    const matches = [];
    for (let c = 0; c < maxCourts; c++) {
      const a = bestLayout[c*4], b = bestLayout[c*4+1], d = bestLayout[c*4+2], e = bestLayout[c*4+3];
      partnerHist.set(pairKey(a,b), (partnerHist.get(pairKey(a,b))||0)+1);
      partnerHist.set(pairKey(d,e), (partnerHist.get(pairKey(d,e))||0)+1);
      for (const x of [a,b]) for (const y of [d,e]) oppHist.set(pairKey(x,y), (oppHist.get(pairKey(x,y))||0)+1);
      matches.push({
        id: `r${r+1}c${c+1}`, courtIndex: c, courtName: names[c] || `Cancha ${c+1}`,
        teamA: [a,b], teamB: [d,e], scoreA: null, scoreB: null, status: 'scheduled', submittedBy: null
      });
    }
    rounds.push({ number: r + 1, restIds, matches });
  }
  return rounds;
}

function generateNextMexicanoRound(tournament) {
  const standings = computeTournamentStandings(tournament);
  const maxCourts = Math.max(1, Math.min(tournament.courtsCount, Math.floor(tournament.playerIds.length / 4)));
  const restNeeded = tournament.playerIds.length - maxCourts * 4;
  const restCounts = new Map(tournament.playerIds.map(id => [id, 0]));
  tournament.rounds.forEach(rd => (rd.restIds || []).forEach(id => restCounts.set(id, (restCounts.get(id)||0)+1)));

  let restIds = [], orderedActive = standings.map(s => s.playerId);
  if (restNeeded > 0) {
    const cands = [...standings].reverse().sort((a,b) => restCounts.get(a.playerId) - restCounts.get(b.playerId));
    restIds = cands.slice(0, restNeeded).map(c => c.playerId);
    const set = new Set(restIds);
    orderedActive = orderedActive.filter(id => !set.has(id));
  }

  const rNum = tournament.rounds.length + 1;
  const matches = [];
  for (let c = 0; c < maxCourts; c++) {
    const g = orderedActive.slice(c*4, c*4+4);
    matches.push({
      id: `r${rNum}c${c+1}`, courtIndex: c, courtName: tournament.courtNames[c] || `Cancha ${c+1}`,
      teamA: [g[0], g[3]], teamB: [g[1], g[2]],
      scoreA: null, scoreB: null, status: 'scheduled', submittedBy: null
    });
  }
  tournament.rounds.push({ number: rNum, restIds, matches });
  if (tournament.totalRounds < rNum) tournament.totalRounds = rNum;
  ui.selectedRound = rNum;
  saveState();
}

function computeTournamentStandings(tournament, sortBy = 'points') {
  const stats = new Map(tournament.playerIds.map(id => [id, { playerId: id, played: 0, wins: 0, draws: 0, losses: 0, pointsFor: 0, pointsAgainst: 0, diff: 0, avg: 0, rests: 0 }]));
  tournament.rounds.forEach(rd => {
    (rd.restIds || []).forEach(id => { if (stats.has(id)) stats.get(id).rests++; });
    rd.matches.forEach(m => {
      if (m.status !== 'confirmed' || m.scoreA === null || m.scoreB === null) return;
      const aW = m.scoreA > m.scoreB, bW = m.scoreB > m.scoreA, d = m.scoreA === m.scoreB;
      m.teamA.forEach(pid => { const s = stats.get(pid); if (!s) return; s.played++; s.pointsFor += m.scoreA; s.pointsAgainst += m.scoreB; if (aW) s.wins++; else if (d) s.draws++; else s.losses++; });
      m.teamB.forEach(pid => { const s = stats.get(pid); if (!s) return; s.played++; s.pointsFor += m.scoreB; s.pointsAgainst += m.scoreA; if (bW) s.wins++; else if (d) s.draws++; else s.losses++; });
    });
  });
  const rows = [...stats.values()].map(s => ({ ...s, diff: s.pointsFor - s.pointsAgainst, avg: s.played ? s.pointsFor / s.played : 0 }));
  rows.sort((a, b) => {
    if (sortBy === 'avg' && Math.abs(b.avg - a.avg) > 0.0001) return b.avg - a.avg;
    if (sortBy === 'diff' && b.diff !== a.diff) return b.diff - a.diff;
    if (sortBy === 'wins' && b.wins !== a.wins) return b.wins - a.wins;
    return (b.pointsFor - a.pointsFor) || (b.diff - a.diff) || (b.wins - a.wins) || (b.avg - a.avg) || (getPlayer(a.playerId)?.name || '').localeCompare(getPlayer(b.playerId)?.name || '');
  });
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}

function computeGlobalStats() {
  const map = new Map(state.players.map(p => [p.id, {
    playerId: p.id, tournaments: 0, titles: 0, podiums: 0, played: 0, wins: 0, draws: 0, losses: 0,
    pointsFor: 0, pointsAgainst: 0, diff: 0, winRate: 0, avgPts: 0, form: [], partners: new Map(), opponents: new Map(), tournamentHistory: []
  }]));
  const pairStats = new Map();
  const chronological = [...state.tournaments].sort((a,b) => (a.date||'').localeCompare(b.date||'') || (a.createdAt||'').localeCompare(b.createdAt||''));

  chronological.forEach(t => {
    t.playerIds.forEach(pid => { if (map.has(pid)) map.get(pid).tournaments++; });
    t.rounds.forEach(rd => rd.matches.forEach(m => {
      if (m.status !== 'confirmed' || m.scoreA === null || m.scoreB === null) return;
      const upd = (side, opp, pf, pa, ch, won, draw, loss) => {
        side.forEach((pid, idx) => {
          const st = map.get(pid); if (!st) return;
          st.played++; st.pointsFor += pf; st.pointsAgainst += pa;
          if (won) st.wins++; else if (draw) st.draws++; else st.losses++;
          st.form.push(ch);
          const ptId = side[idx===0?1:0];
          if (ptId) {
            const c = st.partners.get(ptId) || { played: 0, wins: 0, ptsFor: 0, ptsAgainst: 0 };
            c.played++; if (won) c.wins++; c.ptsFor += pf; c.ptsAgainst += pa; st.partners.set(ptId, c);
          }
          opp.forEach(oid => {
            const c = st.opponents.get(oid) || { played: 0, wins: 0, losses: 0 };
            c.played++; if (won) c.wins++; if (loss) c.losses++; st.opponents.set(oid, c);
          });
        });
        if (side.length === 2 && map.has(side[0]) && map.has(side[1])) {
          const k = pairKey(side[0], side[1]);
          const pr = pairStats.get(k) || { p1: side[0]<side[1]?side[0]:side[1], p2: side[0]<side[1]?side[1]:side[0], played:0, wins:0, draws:0, ptsFor:0, ptsAgainst:0 };
          pr.played++; if (won) pr.wins++; if (draw) pr.draws++; pr.ptsFor += pf; pr.ptsAgainst += pa; pairStats.set(k, pr);
        }
      };
      const aW = m.scoreA > m.scoreB, d = m.scoreA === m.scoreB, bW = m.scoreB > m.scoreA;
      upd(m.teamA, m.teamB, m.scoreA, m.scoreB, aW?'V':d?'E':'D', aW, d, bW);
      upd(m.teamB, m.teamA, m.scoreB, m.scoreA, bW?'V':d?'E':'D', bW, d, aW);
    }));

    computeTournamentStandings(t, 'points').forEach(row => {
      const st = map.get(row.playerId); if (!st) return;
      if (t.status === 'finished' && row.played > 0) { if (row.rank === 1) st.titles++; if (row.rank <= 3) st.podiums++; }
      st.tournamentHistory.unshift({ tournamentId: t.id, name: t.name, date: t.date, status: t.status, rank: row.rank, points: row.pointsFor, wins: row.wins, diff: row.diff });
    });
  });

  const playersStats = [...map.values()].map(s => {
    s.diff = s.pointsFor - s.pointsAgainst;
    const totalPts = s.pointsFor + s.pointsAgainst;
    s.ptsPct = totalPts ? Math.round((s.pointsFor / totalPts) * 1000) / 10 : 0;
    s.winRate = s.played ? Math.round((s.wins / s.played) * 100) : 0;
    s.recentForm = s.form.slice(-5);
    let bp = null;
    s.partners.forEach((rec, pid) => {
      const sc = (rec.wins / rec.played) * 100 + (rec.ptsFor - rec.ptsAgainst) * 0.5;
      if (!bp || sc > bp.sc) bp = { playerId: pid, ...rec, sc, winRate: Math.round((rec.wins / rec.played) * 100) };
    });
    s.bestPartner = bp;
    let rv = null;
    s.opponents.forEach((rec, oid) => {
      const sc = rec.losses * 10 - rec.wins * 4 + rec.played;
      if (!rv || sc > rv.sc) rv = { playerId: oid, ...rec, sc };
    });
    s.toughestRival = rv;
    return s;
  });

  const bestPairs = [...pairStats.values()]
    .map(p => ({ ...p, diff: p.ptsFor - p.ptsAgainst, winRate: Math.round((p.wins / p.played) * 100) }))
    .sort((a,b) => b.winRate - a.winRate || b.diff - a.diff || b.played - a.played);

  return { playersStats, byId: map, bestPairs };
}

// ============================================================
// HELPERS & PERMISSIONS
// ============================================================
function getPlayer(id) {
  return state.players.find(p => p.id === id)
    || (state.historicalPlayers || []).find(p => p.id === id)
    || null;
}
function getTournament(id) { return state.tournaments.find(t => t.id === id) || state.tournaments[0] || null; }
function isMultiGroupMode() { return !!state?.multiGroup; }
function getActiveGroup() { return state?.activeGroup || null; }
function isAdmin() { return !state?.isPublicSnapshot && ui.auth.role === 'admin'; }
function isPlayerLogged() { return !state?.isPublicSnapshot && ui.auth.role === 'player' && !!ui.auth.playerId; }
function isLoggedIn() { return isAdmin() || isPlayerLogged() || !!ui.auth?.isLoggedIn; }
function canEditProfile(pid) {
  if (state?.isPublicSnapshot) return false;
  if (ui.auth.playerId && ui.auth.playerId === pid && (isPlayerLogged() || isAdmin())) return true;
  if (!isAdmin()) return false;
  if (window.PadelCloud?.isEnabled() && window.PadelCloud?.isMultiGroupEnabled()) {
    const target = getPlayer(pid);
    return !!target && !!target.isGuest;
  }
  return true;
}
function canAddGuest() { return !state?.isPublicSnapshot && (isAdmin() || (isMultiGroupMode() && isPlayerLogged())); }
function canCreateTournament() { return !state?.isPublicSnapshot && (isAdmin() || isPlayerLogged()); }
function canManageActiveTournament(t) { return !state?.isPublicSnapshot && !!t && (isAdmin() || (isPlayerLogged() && t.status === 'active' && t.createdBy === ui.auth.playerId)); }
function canDeleteTournament(t) { return !state?.isPublicSnapshot && !!t && (isAdmin() || (isPlayerLogged() && t.status === 'active' && t.createdBy === ui.auth.playerId)); }
function canReopenTournament() { return isAdmin(); }
function canScoreMatch(match, tournament = null) {
  const t = tournament || getTournament(ui.selectedTournamentId);
  if (state?.isPublicSnapshot) return { allowed: false, reason: 'Vista pública de solo lectura. Inicia sesión y únete al grupo para cargar marcadores.' };
  if (isAdmin()) return { allowed: true, mode: 'confirm' };
  if (t && t.status === 'finished') return { allowed: false, reason: 'Torneo cerrado. Solo el Admin puede editar resultados históricos.' };
  if (!isPlayerLogged()) return { allowed: false, reason: 'Inicia sesión como Jugador o Admin para cargar marcadores.' };
  if (t && t.status === 'active' && t.createdBy === ui.auth.playerId) return { allowed: true, mode: 'confirm' };
  const mode = state.settings.scoringMode;
  if (mode === 'admin') return { allowed: false, reason: 'Solo el administrador o creador del torneo puede cargar resultados.' };
  if (match.status === 'confirmed') return { allowed: false, reason: 'Resultado confirmado. Solo el Admin puede editarlo.' };
  if (!match.teamA.includes(ui.auth.playerId) && !match.teamB.includes(ui.auth.playerId)) return { allowed: false, reason: 'Solo puedes cargar el marcador de tu propio partido.' };
  return { allowed: true, mode: mode === 'open' ? 'confirm' : 'pending' };
}
function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
function escapeAttr(s) { return escapeHtml(s); }
function getInitials(n) { return (n||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]?.toUpperCase()||'').join(''); }
function getShortPlayerName(p) { return (p?.name || '?').trim().split(/\s+/)[0] || '?'; }
function formatDate(d) {
  if (!d) return '';
  const p = d.split('-'); if (p.length !== 3) return d;
  const m = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  return `${parseInt(p[2],10)} ${m[parseInt(p[1],10)-1]||p[1]} ${p[0]}`;
}
function formatDateTime(iso, withYear = true) {
  if (!iso) return '';
  const dt = new Date(iso);
  if (isNaN(dt.getTime())) return '';
  const m = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  const day = dt.getDate();
  const mon = m[dt.getMonth()];
  const yr = withYear ? ` ${dt.getFullYear()}` : '';
  let h = dt.getHours();
  const min = String(dt.getMinutes()).padStart(2, '0');
  const ampm = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  return `${day} ${mon}${yr} · ${h}:${min} ${ampm}`;
}
function formatDateTimeShort(iso) { return formatDateTime(iso, false); }
function renderAvatar(p, size = 'avatar-md', extraClass = '') {
  if (!p) return `<span class="avatar ${size} ${extraClass}" style="background:var(--secondary);color:var(--muted-foreground)">?</span>`;
  if (p.photo) return `<img src="${p.photo}" alt="${escapeAttr(p.name)}" decoding="sync" class="avatar ${size} ${extraClass}" />`;
  const pal = AVATAR_PALETTES[(p.colorIdx||0) % AVATAR_PALETTES.length];
  return `<span class="avatar ${size} ${extraClass}" style="background:linear-gradient(135deg,${pal[0]},${pal[1]})">${getInitials(p.name)}</span>`;
}
function showToast(msg, type = 'info') {
  const c = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast toast-${type} animate-in`;
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 0.25s'; setTimeout(() => el.remove(), 260); }, 3400);
}
function compressImageToDataURL(file, maxSize = 240) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onerror = () => rej(new Error('No se pudo leer la imagen'));
    r.onload = ev => {
      const img = new Image();
      img.onerror = () => rej(new Error('Imagen inválida'));
      img.onload = () => {
        const cv = document.createElement('canvas'); cv.width = cv.height = maxSize;
        const side = Math.min(img.width, img.height);
        cv.getContext('2d').drawImage(img, (img.width-side)/2, (img.height-side)/2, side, side, 0, 0, maxSize, maxSize);
        res(cv.toDataURL('image/jpeg', 0.82));
      };
      img.src = ev.target.result;
    };
    r.readAsDataURL(file);
  });
}

// ============================================================
// NAV & TOURNAMENT DURATION TRACKER
// ============================================================
const TABS = [
  { id: 'canchas', icon: '🎾', label: 'Canchas' },
  { id: 'torneos', icon: '🏆', label: 'Resultados' },
  { id: 'ranking', icon: 'ranking', label: 'Ranking' },
  { id: 'jugadores', icon: 'jugadores', label: 'Jugadores' },
  { id: 'admin', icon: '⚙️', label: 'Admin' }
];
function navigate(tab) { ui.inlineScore = null; ui.tab = tab; renderAll(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
function getDefaultRoundIndex(t) {
  const idx = t.rounds.findIndex(r => r.matches.some(m => m.status !== 'confirmed'));
  return idx >= 0 ? idx + 1 : t.rounds.length;
}
function selectTournament(id) {
  ui.inlineScore = null;
  ui.selectedTournamentId = id;
  const t = getTournament(id);
  ui.selectedRound = t ? getDefaultRoundIndex(t) : 1;
  renderAll();
}

function getSavedFinishedMap() {
  try { return JSON.parse(localStorage.getItem(FINISH_MAP_KEY) || '{}') || {}; } catch { return {}; }
}
function recordTournamentFinishedAt(tId, iso = new Date().toISOString()) {
  const t = state?.tournaments?.find(x => x.id === tId);
  if (t && !t.finishedAt) {
    t.finishedAt = iso;
    const startMs = Date.parse(t.createdAt) || 0;
    const endMs = Date.parse(iso) || 0;
    if (startMs && endMs >= startMs) t.durationSec = Math.floor((endMs - startMs) / 1000);
  }
  try {
    const map = getSavedFinishedMap();
    if (!map[tId]) { map[tId] = iso; localStorage.setItem(FINISH_MAP_KEY, JSON.stringify(map)); }
  } catch {}
}
function clearTournamentFinishedAt(tId) {
  const t = state?.tournaments?.find(x => x.id === tId);
  if (t) { t.finishedAt = null; t.durationSec = null; }
  try {
    const map = getSavedFinishedMap();
    if (map[tId]) { delete map[tId]; localStorage.setItem(FINISH_MAP_KEY, JSON.stringify(map)); }
  } catch {}
}
function isLastRoundCompleted(t) {
  if (!t || !t.rounds?.length) return false;
  const last = t.rounds[t.rounds.length - 1];
  return !!last?.matches?.length && last.matches.every(m => m.status === 'confirmed');
}
function formatDurationClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const pad = n => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}
function formatDurationShort(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  if (m > 0) return `${m} min`;
  return `${r}s`;
}
function getTournamentDurationInfo(t) {
  if (!t) return { isLive: false, elapsedSec: 0, clockText: '00:00', shortText: '0s', hasKnownEnd: false, openedAtIso: null, closedAtIso: null };
  const lastDone = isLastRoundCompleted(t);
  const stopped = t.status === 'finished' || (t.format === 'americano' && lastDone);
  const openedAtIso = t.createdAt || (t.date ? `${t.date}T18:00:00` : null);
  const startMs = Date.parse(openedAtIso) || Date.now();
  if (!stopped) {
    const elapsedSec = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
    return { isLive: true, elapsedSec, clockText: formatDurationClock(elapsedSec), shortText: formatDurationShort(elapsedSec), hasKnownEnd: true, openedAtIso, closedAtIso: null };
  }
  const savedMap = getSavedFinishedMap();
  let closedAtIso = t.finishedAt || savedMap[t.id] || null;
  let endMs = Date.parse(closedAtIso) || 0;
  if (!endMs) {
    const lastRound = t.rounds[t.rounds.length - 1];
    const pool = (lastDone && lastRound?.matches?.length)
      ? lastRound.matches
      : t.rounds.flatMap(r => r.matches).filter(m => m.status === 'confirmed');
    pool.forEach(m => {
      const ts = Date.parse(m.updatedAt);
      if (ts && ts > endMs) { endMs = ts; closedAtIso = m.updatedAt; }
    });
  }
  const hasStoredDur = typeof t.durationSec === 'number' && t.durationSec >= 0;
  const hasKnownEnd = endMs >= startMs || hasStoredDur;
  const elapsedSec = hasStoredDur
    ? Math.max(0, Math.floor(t.durationSec))
    : (endMs >= startMs ? Math.max(0, Math.floor((endMs - startMs) / 1000)) : 0);
  return { isLive: false, elapsedSec, clockText: formatDurationClock(elapsedSec), shortText: formatDurationShort(elapsedSec), hasKnownEnd, openedAtIso, closedAtIso };
}
function updateLiveDurations() {
  if (typeof document === 'undefined' || !state) return;
  document.querySelectorAll('[data-live-duration]').forEach(el => {
    const tid = el.getAttribute('data-tid');
    const t = state.tournaments.find(x => x.id === tid);
    if (!t) return;
    const info = getTournamentDurationInfo(t);
    el.textContent = el.getAttribute('data-live-duration') === 'short' ? info.shortText : info.clockText;
  });
}
function ensureDurationTicker() {
  if (typeof window === 'undefined' || ui.durationIntervalId) return;
  ui.durationIntervalId = setInterval(updateLiveDurations, 1000);
}

function renderGroupBar() {
  const wrap = document.getElementById('group-bar-wrap');
  const brandSub = document.getElementById('brand-sub-text');
  if (!wrap) return;

  if (state?.isPublicSnapshot) {
    wrap.classList.remove('hidden');
    if (brandSub) brandSub.textContent = state.activeGroup?.name || 'Torneo compartido';
    wrap.innerHTML = `
      <div class="container group-bar">
        <div class="row min-w-0" style="gap:6px">
          <span class="badge badge-primary">👁️ En vivo</span>
          <span class="text-xs font-bold truncate">${escapeHtml(state.activeGroup?.name || 'Torneo compartido')}</span>
        </div>
        <div class="group-bar-actions">
          <button class="group-bar-pill" onclick="openAuthModal('signup')">Crear mi club</button>
        </div>
      </div>
    `;
    return;
  }

  const ag = getActiveGroup();
  if (ui.isBootingCloud || !isMultiGroupMode() || !ag || state?.needsAuth || state?.needsGroup) {
    wrap.classList.add('hidden');
    wrap.innerHTML = '';
    if (brandSub) brandSub.textContent = 'Americano & Mexicano';
    return;
  }

  if (brandSub) brandSub.textContent = ag.name || 'Americano & Mexicano';
  wrap.classList.remove('hidden');
  const countTxt = `${(state.players || []).length} jug.`;
  const groupsCount = (state.groups || []).length;
  wrap.innerHTML = `
    <div class="container group-bar">
      <button class="group-switcher-btn" onclick="openGroupsModal()" title="Cambiar o crear grupo">
        <span class="group-switcher-dot"></span>
        <span class="group-switcher-name">${escapeHtml(ag.name)}</span>
        <span class="text-xs muted hide-xs">· ${countTxt}</span>
        ${ag.myRole === 'admin' ? '<span class="text-xs text-warning">★</span>' : ''}
        <span class="group-switcher-caret">▾</span>
      </button>
      <div class="group-bar-actions">
        ${groupsCount > 1 ? `<button class="btn btn-outline btn-sm hide-xs" style="padding:4px 9px;font-size:11.5px" onclick="openGroupsModal()">${groupsCount} grupos</button>` : ''}
        <button class="group-bar-pill" onclick="openShareModal('invite')">🔗 Invitar</button>
      </div>
    </div>
  `;
}

function renderWelcomeHubView() {
  const prev = ui.pendingInvitePreview;
  const code = ui.pendingInviteCode;
  return `
    <div class="welcome-hub">
      <section class="live-empty-hero">
        <div class="live-empty-icon">🎾</div>
        <div>
          <h1>${prev ? `Te invitaron a "${escapeHtml(prev.name)}"` : 'PádelClub · Grupos Privados'}</h1>
          <p class="text-sm muted" style="max-width:440px;margin-top:6px">
            ${prev
              ? `Únete al grupo (${prev.memberCount || 0} jugadores) para ver las canchas en vivo, cargar tus marcadores y aparecer en el ranking.`
              : 'Organiza americanos y mexicanos por comunidades privadas. Cada grupo tiene sus propios jugadores, canchas y ranking independiente.'}
          </p>
        </div>
        ${code ? `<span class="badge badge-warning">🎟️ Código listo: ${escapeHtml(code)}</span>` : ''}
        <div class="live-empty-actions">
          <button class="btn btn-primary" onclick="openAuthModal('signup')">${prev ? 'Crear cuenta y unirme' : 'Crear cuenta gratis'}</button>
          <button class="btn btn-outline" onclick="openAuthModal('signin')">Ya tengo cuenta · Entrar</button>
        </div>
      </section>

      <div class="hub-option-grid">
        <button class="hub-option-card" onclick="openAuthModal('signup')">
          <div class="hub-option-icon">🏟️</div>
          <div class="hub-option-title">Crea tu propio grupo</div>
          <div class="text-xs muted">Ideal para tu club de siempre o un viaje a otra ciudad. Tú eres Admin y puedes agregar invitados sin obligarlos a registrarse.</div>
        </button>
        <button class="hub-option-card" onclick="openJoinGroupModal('${escapeAttr(code || '')}')">
          <div class="hub-option-icon">🎟️</div>
          <div class="hub-option-title">¿Tienes un código de invitación?</div>
          <div class="text-xs muted">Pega el código de 6 letras que te mandaron por WhatsApp para entrar directo al grupo de tus amigos.</div>
        </button>
      </div>
    </div>
  `;
}

function renderNoGroupHubView() {
  const prev = ui.pendingInvitePreview;
  const code = ui.pendingInviteCode;
  return `
    <div class="welcome-hub">
      <section class="live-empty-hero">
        <div class="live-empty-icon">🏟️</div>
        <div>
          <h1>${prev ? `¡Listo para unirte a "${escapeHtml(prev.name)}"!` : '¡Bienvenido a PádelClub!'}</h1>
          <p class="text-sm muted" style="max-width:440px;margin-top:6px">
            ${prev
              ? 'Toca el botón de abajo para entrar al grupo con tus amigos.'
              : 'Aún no perteneces a ningún grupo. Crea tu primer club en 5 segundos o únete con un código de invitación.'}
          </p>
        </div>
        ${code ? `
          <div class="live-empty-actions">
            <button class="btn btn-primary" onclick="joinPendingInviteNow()">🎟️ Unirme a ${escapeHtml(prev?.name || code)}</button>
          </div>
        ` : ''}
      </section>

      <div class="hub-option-grid">
        <button class="hub-option-card primary-opt" onclick="openCreateGroupModal()">
          <div class="hub-option-icon">✨</div>
          <div class="hub-option-title">+ Crear mi grupo / club</div>
          <div class="text-xs muted">Serás el Administrador. Podrás invitar por WhatsApp o agregar invitados rápidos solo por nombre.</div>
        </button>
        <button class="hub-option-card" onclick="openJoinGroupModal('${escapeAttr(code || '')}')">
          <div class="hub-option-icon">🎟️</div>
          <div class="hub-option-title">Unirme con código</div>
          <div class="text-xs muted">Ingresa el código de 6 caracteres que te compartió el organizador del grupo.</div>
        </button>
      </div>
    </div>
  `;
}

function renderBootSplashView() {
  return `
    <div class="boot-splash">
      <div class="boot-splash-logo" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="9"></circle>
          <path d="M3.6 9c3.6 1.5 7 4.9 8.5 8.5"></path>
          <path d="M11.9 3.5c1.5 3.6 4.9 7 8.5 8.5"></path>
        </svg>
      </div>
      <div class="boot-spinner" aria-label="Cargando"></div>
      <div class="text-sm muted font-semibold">Cargando PádelClub...</div>
    </div>
  `;
}

function renderNav() {
  const booting = !!ui.isBootingCloud;
  const hideNav = booting || !!(state?.needsAuth || state?.needsGroup);
  const dNav = document.getElementById('desktop-nav');
  const mNav = document.getElementById('mobile-nav');
  const bWrap = document.getElementById('bottom-nav-wrap');
  const shareBtn = document.getElementById('share-btn');
  const rb = document.getElementById('role-btn');

  if (hideNav) {
    if (dNav) dNav.innerHTML = '';
    if (mNav) mNav.innerHTML = '';
    if (bWrap) bWrap.classList.add('hidden');
    if (shareBtn) shareBtn.classList.add('hidden');
  } else {
    const desktopHtml = TABS.map(t => `<button class="nav-btn ${ui.tab===t.id?'active':''}" onclick="navigate('${t.id}')"><span class="nav-icon">${renderNavIcon(t, 16, 'd')}</span><span>${t.label}</span></button>`).join('');
    const mobileHtml = TABS.map(t => `<button class="bottom-nav-btn ${ui.tab===t.id?'active':''}" onclick="navigate('${t.id}')"><span class="bnav-icon">${renderNavIcon(t, 20, 'm')}</span><span class="bnav-label">${t.label}</span></button>`).join('');
    if (dNav) dNav.innerHTML = desktopHtml;
    if (mNav) mNav.innerHTML = mobileHtml;
    if (bWrap) bWrap.classList.remove('hidden');
    if (shareBtn) shareBtn.classList.remove('hidden');
  }
  renderGroupBar();
  if (rb) {
    if (booting) {
      rb.classList.add('hidden');
    } else {
      rb.classList.remove('hidden');
      if (isAdmin()) { rb.className = 'btn btn-warning-outline btn-sm'; rb.textContent = '★ Admin'; }
      else if (isPlayerLogged()) { const p = getPlayer(ui.auth.playerId); rb.className = 'btn btn-success-outline btn-sm'; rb.textContent = '★ ' + getShortPlayerName(p); }
      else if (isLoggedIn()) { rb.className = 'btn btn-success-outline btn-sm'; rb.textContent = '👤 Cuenta'; }
      else { rb.className = 'btn btn-primary btn-sm'; rb.textContent = 'Entrar'; }
    }
  }
}

function renderAll() {
  renderNav();
  const main = document.getElementById('main-content');
  if (ui.isBootingCloud) {
    main.innerHTML = renderBootSplashView();
    return;
  }
  if (state?.needsAuth) {
    main.innerHTML = renderWelcomeHubView();
    return;
  }
  if (state?.needsGroup) {
    main.innerHTML = renderNoGroupHubView();
    return;
  }
  if (!ui.selectedTournamentId || !state.tournaments.some(t => t.id === ui.selectedTournamentId)) {
    ui.selectedTournamentId = (state.tournaments.find(t => t.status === 'active') || state.tournaments[0])?.id || null;
  }
  const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
  const keepFocusId = (activeEl && (activeEl.id === 'players-search-input' || activeEl.id === 'ranking-search-input')) ? activeEl.id : null;
  const selStart = keepFocusId ? activeEl.selectionStart : null;
  const selEnd = keepFocusId ? activeEl.selectionEnd : null;

  const tabChanged = ui.lastRenderedTab !== ui.tab;
  ui.lastRenderedTab = ui.tab;

  if (ui.tab === 'canchas') main.innerHTML = renderCanchasView();
  else if (ui.tab === 'torneos') main.innerHTML = renderTorneosView();
  else if (ui.tab === 'ranking') main.innerHTML = renderRankingView();
  else if (ui.tab === 'jugadores') main.innerHTML = renderJugadoresView();
  else main.innerHTML = renderAdminView();

  if (tabChanged && main.firstElementChild) {
    main.firstElementChild.classList.add('animate-in');
  }
  if (keepFocusId) {
    const inp = document.getElementById(keepFocusId);
    if (inp) {
      inp.focus();
      if (selStart !== null && inp.setSelectionRange) {
        try { inp.setSelectionRange(selStart, selEnd); } catch {}
      }
    }
  }
}

// ============================================================
// COURT SVG & VIEWS
// ============================================================
function renderPadelCourtCard(match, t) {
  const theme = COURT_THEMES[state.settings.courtTheme] || COURT_THEMES.wptBlue;
  const rNum = t.rounds.find(r => r.matches.some(x => x.id === match.id)).number;
  const pA1 = getPlayer(match.teamA[0]), pA2 = getPlayer(match.teamA[1]);
  const pB1 = getPlayer(match.teamB[0]), pB2 = getPlayer(match.teamB[1]);
  const hasScore = match.scoreA !== null && match.scoreB !== null;
  const isConf = match.status === 'confirmed', isPend = match.status === 'pending';
  const aWin = hasScore && match.scoreA > match.scoreB, bWin = hasScore && match.scoreB > match.scoreA;
  const hi = ui.highlightPlayerId && (match.teamA.includes(ui.highlightPlayerId) || match.teamB.includes(ui.highlightPlayerId));
  const perm = canScoreMatch(match, t);
  const isEditing = !!(ui.inlineScore && ui.inlineScore.mId === match.id);
  const teamALabel = match.teamA.map(id => getShortPlayerName(getPlayer(id))).join(' + ');
  const teamBLabel = match.teamB.map(id => getShortPlayerName(getPlayer(id))).join(' + ');

  const node = (pl, x, y, ring, srv) => {
    const isMe = ui.highlightPlayerId && pl?.id === ui.highlightPlayerId;
    const nm = escapeHtml(getShortPlayerName(pl));
    const cid = `c-${match.id}-${pl?.id||'x'}-${x}`;
    const av = pl?.photo
      ? `<clipPath id="${cid}"><circle cx="${x}" cy="${y}" r="30"/></clipPath><image href="${pl.photo}" x="${x-30}" y="${y-30}" width="60" height="60" preserveAspectRatio="xMidYMid slice" clip-path="url(#${cid})"/>`
      : `<circle cx="${x}" cy="${y}" r="30" fill="${AVATAR_PALETTES[(pl?.colorIdx||0)%AVATAR_PALETTES.length][0]}"/><text x="${x}" y="${y+6}" text-anchor="middle" fill="#fff" font-size="17" font-weight="800">${getInitials(pl?.name)}</text>`;
    return `<g style="cursor:pointer" onclick="event.stopPropagation();openPlayerModal('${pl?.id||''}')">
      ${isMe ? `<circle cx="${x}" cy="${y}" r="37" fill="none" stroke="#fde047" stroke-width="3.5" class="highlight-pulse"/>` : ''}
      <circle cx="${x}" cy="${y+2}" r="33" fill="rgba(0,0,0,.28)"/>
      <circle cx="${x}" cy="${y}" r="33" fill="${ring}"/>${av}
      ${srv ? `<circle cx="${x+24}" cy="${y-23}" r="7.5" fill="#d9f99d" stroke="#14532d" stroke-width="1.8"/>` : ''}
      <rect x="${x-44}" y="${y+29}" width="88" height="19" rx="9.5" fill="rgba(10,22,38,.86)"/>
      <text x="${x}" y="${y+42.5}" text-anchor="middle" fill="#f8fafc" font-size="12.5" font-weight="700">${nm.length>10?nm.slice(0,9)+'…':nm}</text>
    </g>`;
  };

  let inlineHudHtml = '';
  if (isEditing) {
    if (!perm.allowed) {
      inlineHudHtml = `
        <div class="court-inline-hud" onclick="event.stopPropagation()">
          <div class="inline-hud-card court-lock-card">
            <div class="text-xs font-semibold" style="max-width:260px">🔒 ${escapeHtml(perm.reason)}</div>
            <div class="row" style="gap:8px">
              <button type="button" class="inline-hud-btn cancel" onclick="closeInlineScore()">Cerrar</button>
              <button type="button" class="inline-hud-btn save" onclick="closeInlineScore();openAuthModal()">Entrar</button>
            </div>
          </div>
        </div>
      `;
    } else {
      const sA = ui.inlineScore.scoreA;
      const sB = ui.inlineScore.scoreB;
      const total = t.pointsPerMatch;
      inlineHudHtml = `
        <div class="court-inline-hud" onclick="event.stopPropagation()">
          <div class="inline-hud-card">
            <div class="inline-hud-top">
              <div class="inline-hud-teams">
                <span class="inline-team-tag"><span class="inline-team-dot" style="background:#38bdf8"></span>${escapeHtml(teamALabel)}</span>
                <span style="opacity:.55">vs</span>
                <span class="inline-team-tag"><span class="inline-team-dot" style="background:#fb923c"></span>${escapeHtml(teamBLabel)}</span>
              </div>
              <button type="button" class="inline-hud-close" onclick="closeInlineScore()" aria-label="Cerrar">✕</button>
            </div>

            <div class="inline-hud-scores">
              <div class="inline-score-pill team-a">
                <button type="button" class="inline-score-btn" onclick="stepInlineScore('A',-1)" aria-label="Restar Dupla A">−</button>
                <input id="inline-score-a" class="inline-score-input tabular-nums" type="number" inputmode="numeric" min="0" value="${sA}" oninput="syncInlineScore('A',this.value)" />
                <button type="button" class="inline-score-btn" onclick="stepInlineScore('A',1)" aria-label="Sumar Dupla A">+</button>
              </div>
              <span class="inline-score-sep">−</span>
              <div class="inline-score-pill team-b">
                <button type="button" class="inline-score-btn" onclick="stepInlineScore('B',-1)" aria-label="Restar Dupla B">−</button>
                <input id="inline-score-b" class="inline-score-input tabular-nums" type="number" inputmode="numeric" min="0" value="${sB}" oninput="syncInlineScore('B',this.value)" />
                <button type="button" class="inline-score-btn" onclick="stepInlineScore('B',1)" aria-label="Sumar Dupla B">+</button>
              </div>
            </div>

            <div class="inline-hud-bottom">
              <span id="inline-score-total" class="inline-hud-total tabular-nums">${t.freeScore ? 'Marcador libre' : `${sA + sB} / ${total} pts`}</span>
              <div class="inline-hud-actions">
                ${canManageActiveTournament(t) && match.status !== 'scheduled' ? `<button type="button" class="inline-hud-btn clear" onclick="clearMatchScore('${t.id}','${match.id}')" title="Borrar marcador">🗑️</button>` : ''}
                <button type="button" class="inline-hud-btn cancel" onclick="closeInlineScore()">Cancelar</button>
                <button type="button" class="inline-hud-btn save" onclick="saveInlineScore()">✓ ${perm.mode==='pending'?'Enviar':'Guardar'}</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }
  }

  return `
    <div class="card ${hi?'card-highlight':''}">
      <div class="card-header">
        <div class="row min-w-0">
          <span style="width:10px;height:10px;border-radius:99px;flex-shrink:0;background:${isConf?'var(--success)':isPend?'var(--warning)':'var(--accent)'}"></span>
          <strong class="text-sm truncate">${escapeHtml(match.courtName)}</strong>
          ${t.status === 'active' && canManageActiveTournament(t)
            ? `<button type="button" class="court-rename-btn" title="Cambiar nombre de esta cancha" aria-label="Renombrar cancha" onclick="event.stopPropagation();openRenameCourtModal('${t.id}',${match.courtIndex})">✏️</button>`
            : ''}
        </div>
        <span class="badge ${isConf?'badge-success':isPend?'badge-warning':'badge-muted'}">${isConf?'✓ Finalizado':isPend?'⏳ Por aprobar':`Ronda ${rNum} · En juego`}</span>
      </div>
      <div class="court-canvas-wrap">
        <div class="court-svg-box" onclick="openInlineScore('${t.id}',${rNum},'${match.id}')">
          <svg viewBox="0 0 420 252" role="img" aria-label="${escapeAttr(match.courtName)}">
            <rect width="420" height="252" fill="${theme.wall}"/>
            <rect x="6" y="6" width="408" height="240" rx="9" fill="${theme.turf}" stroke="${theme.glass}" stroke-width="3"/>
            <rect x="65" y="8" width="72" height="236" fill="${theme.turfAlt}" opacity="0.55"/>
            <rect x="210" y="8" width="72" height="236" fill="${theme.turfAlt}" opacity="0.55"/>
            <rect x="13" y="13" width="394" height="226" rx="4" fill="none" stroke="${theme.line}" stroke-width="2"/>
            <line x1="74" y1="13" x2="74" y2="239" stroke="${theme.line}" stroke-width="2"/>
            <line x1="346" y1="13" x2="346" y2="239" stroke="${theme.line}" stroke-width="2"/>
            <line x1="74" y1="126" x2="346" y2="126" stroke="${theme.line}" stroke-width="1.8"/>
            <line x1="213" y1="5" x2="213" y2="247" stroke="rgba(0,0,0,.32)" stroke-width="5"/>
            <line x1="210" y1="5" x2="210" y2="247" stroke="#ffffff" stroke-width="3.6" stroke-dasharray="6 3"/>
            <rect x="17" y="17" width="60" height="18" rx="6" fill="rgba(7,14,28,.75)"/>
            <text x="47" y="29.5" text-anchor="middle" fill="${aWin?'#86efac':'#38bdf8'}" font-size="11" font-weight="800">DUPLA A</text>
            <rect x="343" y="17" width="60" height="18" rx="6" fill="rgba(7,14,28,.75)"/>
            <text x="373" y="29.5" text-anchor="middle" fill="${bWin?'#86efac':'#ff6b4a'}" font-size="11" font-weight="800">DUPLA B</text>
            ${node(pA1,110,64,aWin?'#22c55e':'#38bdf8',true)}
            ${node(pA2,110,179,aWin?'#22c55e':'#38bdf8',false)}
            ${node(pB1,310,64,bWin?'#22c55e':'#ff6b4a',false)}
            ${node(pB2,310,179,bWin?'#22c55e':'#ff6b4a',false)}
            <rect x="162" y="97" width="96" height="58" rx="14" fill="rgba(7,14,28,.93)" stroke="${isPend?'#f59e0b':isConf?'#22c55e':'#38bdf8'}" stroke-width="2.2"/>
            <text x="210" y="128" text-anchor="middle" fill="#ffffff" font-size="20" font-weight="900">${hasScore?`${match.scoreA} - ${match.scoreB}`:'vs'}</text>
            <text x="210" y="145" text-anchor="middle" fill="${isConf?'#86efac':isPend?'#fde047':'#7dd3fc'}" font-size="11.5" font-weight="700">${t.freeScore?'Libre':`a ${t.pointsPerMatch} pts`}</text>
          </svg>
          ${inlineHudHtml}
        </div>
      </div>
      <div class="card-footer">
        <span class="text-xs muted">${isPend?`Enviado por <strong>${escapeHtml(getShortPlayerName(getPlayer(match.submittedBy)))}</strong>`:`Cambio de lado: <strong>pt ${Math.floor(t.pointsPerMatch/2)}</strong>`}</span>
        <div class="row">
          ${isPend && canManageActiveTournament(t) ? `
            <button class="btn btn-success btn-sm" onclick="approveMatch('${t.id}','${match.id}',true)">Aprobar</button>
            <button class="btn btn-outline-danger btn-sm" onclick="approveMatch('${t.id}','${match.id}',false)">Rechazar</button>
          ` : isEditing ? `
            <button class="btn btn-outline btn-sm" onclick="closeInlineScore()">Cerrar marcador</button>
          ` : `<button class="btn ${perm.allowed?'btn-primary':'btn-outline'} btn-sm" onclick="openInlineScore('${t.id}',${rNum},'${match.id}')">${perm.allowed?(hasScore?'Editar marcador':'Cargar marcador'):'Ver detalle'}</button>`}
        </div>
      </div>
    </div>
  `;
}

function renderCanchasView() {
  const activeTournaments = state.tournaments.filter(x => x.status === 'active');

  if (!activeTournaments.length) {
    const lastFinished = state.tournaments.find(x => x.status === 'finished') || null;
    const lastRows = lastFinished ? computeTournamentStandings(lastFinished, 'points') : [];
    const lastTop3 = lastRows.filter(r => r.played > 0).slice(0, 3);
    const lastDur = lastFinished ? getTournamentDurationInfo(lastFinished) : null;

    return `
      <div class="stack">
        <section class="live-empty-hero">
          <div class="live-empty-icon">🎾</div>
          <div>
            <h1>${lastFinished ? 'Canchas libres · ¿Listos para otro?' : 'Empieza tu primer torneo'}</h1>
            <p class="text-sm muted" style="max-width:440px;margin-top:6px">
              ${lastFinished
                ? 'No hay ningún torneo en curso ahora mismo. Inicia uno nuevo desde cero o repite el último con parejas renovadas.'
                : 'Configura jugadores, puntos por partido y nombres de canchas en segundos.'}
            </p>
          </div>
          <div class="live-empty-actions">
            ${canCreateTournament() ? `
              <button class="btn btn-primary" onclick="openCreateTournamentModal()">🎾 Nuevo torneo</button>
              ${lastFinished ? `<button class="btn btn-outline" onclick="openRepeatTournamentModal('${lastFinished.id}')">🔁 Repetir "${escapeHtml(lastFinished.name)}"</button>` : ''}
            ` : `
              <button class="btn btn-primary" onclick="openAuthModal('player')">🔑 Entrar para crear torneo</button>
            `}
          </div>
        </section>

        ${lastFinished ? `
          <section class="card card-pad last-result-card">
            <div class="row-wrap between">
              <div class="min-w-0">
                <div class="text-xs font-semibold muted">ÚLTIMO TORNEO CERRADO</div>
                <h2 style="margin-top:2px">${escapeHtml(lastFinished.name)}</h2>
                <div class="t-meta-grid">
                  ${lastFinished.location ? `<span class="t-meta-chip">📍 ${escapeHtml(lastFinished.location)}</span>` : ''}
                  ${lastDur?.closedAtIso ? `<span class="t-meta-chip">🏁 ${formatDateTimeShort(lastDur.closedAtIso)}</span>` : ''}
                  ${lastDur?.hasKnownEnd ? `<span class="t-meta-chip tabular-nums">⏱️ ${lastDur.shortText}</span>` : ''}
                </div>
              </div>
              <button class="btn btn-outline btn-sm" onclick="selectTournament('${lastFinished.id}');navigate('torneos')">📊 Ver resultados y tabla →</button>
            </div>
            ${lastTop3.length ? `
              <div class="last-result-podium">
                ${lastTop3.map((r, idx) => {
                  const p = getPlayer(r.playerId);
                  return `<span class="podium-mini-pill" onclick="openPlayerModal('${r.playerId}')" style="cursor:pointer">
                    <span>${['🥇','🥈','🥉'][idx]}</span>
                    ${renderAvatar(p, 'avatar-xs')}
                    <span>${escapeHtml(getShortPlayerName(p))}</span>
                    <strong class="text-primary tabular-nums">${r.pointsFor} pts</strong>
                  </span>`;
                }).join('')}
              </div>
            ` : ''}
          </section>
        ` : ''}
      </div>
    `;
  }

  const t = activeTournaments.find(x => x.id === ui.selectedTournamentId) || activeTournaments[0];
  if (ui.selectedTournamentId !== t.id) {
    ui.selectedTournamentId = t.id;
    ui.selectedRound = getDefaultRoundIndex(t);
  }
  if (!ui.selectedRound || ui.selectedRound > t.rounds.length) ui.selectedRound = getDefaultRoundIndex(t);
  const rd = t.rounds.find(r => r.number === ui.selectedRound) || t.rounds[0];
  const totalM = t.rounds.reduce((a,r)=>a+r.matches.length,0);
  const doneM = t.rounds.reduce((a,r)=>a+r.matches.filter(m=>m.status==='confirmed').length,0);
  const pendM = t.rounds.reduce((a,r)=>a+r.matches.filter(m=>m.status==='pending').length,0);
  const pct = totalM ? Math.round((doneM/totalM)*100) : 0;
  const allRoundsDone = totalM > 0 && doneM === totalM;
  const canMex = t.format==='mexicano' && ui.selectedRound===t.rounds.length && rd.matches.every(m=>m.status==='confirmed') && canManageActiveTournament(t);
  const creator = getPlayer(t.createdBy);
  const dur = getTournamentDurationInfo(t);
  const mini = computeTournamentStandings(t, t.rounds.some(r=>r.restIds?.length)?'avg':'points').slice(0,8);

  return `
    <div class="stack">
      <section class="live-hero-card">
        <div class="row-wrap between" style="align-items:flex-start;gap:10px">
          <div class="min-w-0">
            <div class="row-wrap" style="gap:6px;margin-bottom:6px">
              <span class="live-hero-pill"><span class="live-hero-pill-dot"></span>EN VIVO</span>
              <span class="live-hero-chip">${t.format==='mexicano'?'Mexicano':'Americano'} · a ${t.pointsPerMatch} pts</span>
              ${t.location ? `<span class="live-hero-chip">📍 ${escapeHtml(t.location)}</span>` : ''}
            </div>
            <h1>${escapeHtml(t.name)}</h1>
            <div class="live-hero-sub">${t.playerIds.length} jugadores · ${t.courtsCount} ${t.courtsCount===1?'cancha':'canchas'} · ${doneM}/${totalM} confirmados (${pct}%)${creator?` · Organizó: ${escapeHtml(getShortPlayerName(creator))}`:''}${dur.openedAtIso?` · Inicio ${formatDateTimeShort(dur.openedAtIso)}`:''}</div>
          </div>
          <div class="row-wrap" style="align-items:center">
            <div class="live-hero-timebox" title="Tiempo transcurrido desde que inició el torneo">
              <span class="live-hero-timelabel">TIEMPO</span>
              <span class="live-hero-timeval tabular-nums" data-live-duration="clock" data-tid="${t.id}">${dur.clockText}</span>
            </div>
          </div>
        </div>

        <div class="hero-progress-track"><div class="hero-progress-bar" style="width:${pct}%"></div></div>

        <div class="hero-rounds-bar">
          <div class="chip-strip">
            <span class="text-xs font-bold" style="color:rgba(255,255,255,0.82)">Rondas:</span>
            ${t.rounds.map(r => {
              const allDone = r.matches.every(m=>m.status==='confirmed'), anyP = r.matches.some(m=>m.status==='pending');
              return `<button class="hero-round-btn tabular-nums ${r.number===ui.selectedRound?'active':allDone?'done':anyP?'pending':''}" onclick="ui.inlineScore=null;ui.selectedRound=${r.number};renderAll()">${r.number}${allDone?' ✓':anyP?' •':''}</button>`;
            }).join('')}
          </div>
          <div class="row-wrap">
            ${activeTournaments.length > 1 ? `
              <select class="select select-inline hero-select" onchange="selectTournament(this.value)" aria-label="Seleccionar torneo activo">
                ${activeTournaments.map(x=>`<option value="${x.id}" ${x.id===t.id?'selected':''}>${escapeHtml(x.name)}</option>`).join('')}
              </select>
            ` : ''}
            ${canCreateTournament()?`<button class="btn btn-primary btn-sm" onclick="openCreateTournamentModal()">+ Nuevo</button>`:''}
            ${canManageActiveTournament(t)
              ? `<button class="btn ${allRoundsDone?'btn-success':'hero-btn-glass'} btn-sm" onclick="toggleTournamentStatus('${t.id}')">🏁 Terminar</button>`
              : ''}
          </div>
        </div>
      </section>

      ${pendM ? `<div class="callout callout-warning text-xs"><span>⏳ Hay <strong>${pendM}</strong> marcador(es) pendiente(s) de aprobación.</span><span class="muted">${canManageActiveTournament(t)?'Revisa las canchas abajo.':'Solo el creador o Admin puede aprobar.'}</span></div>` : ''}
      ${t.format==='americano' && allRoundsDone ? `
        <div class="callout callout-success">
          <div>
            <strong>🎉 ¡Todas las rondas completadas!</strong>
            <div class="text-xs muted">Cierra el torneo para guardar los resultados finales y pasar a la tabla · Tiempo: <strong>${dur.hasKnownEnd ? dur.shortText : dur.clockText}</strong></div>
          </div>
          <div class="row-wrap">
            ${canManageActiveTournament(t) ? `<button class="btn btn-success btn-sm" onclick="toggleTournamentStatus('${t.id}')">🏁 Terminar y ver podio</button>` : ''}
            ${canCreateTournament() ? `<button class="btn btn-primary btn-sm" onclick="openRepeatTournamentModal('${t.id}')">🔁 Jugar otro igual</button>` : ''}
          </div>
        </div>
      ` : ''}

      <div class="chip-strip">
        <span class="text-xs font-semibold muted">¿Dónde me toca?</span>
        ${t.playerIds.map(pid => {
          const p = getPlayer(pid); if (!p) return '';
          return `<button class="chip ${ui.highlightPlayerId===pid?'active':''}" onclick="ui.highlightPlayerId=ui.highlightPlayerId==='${pid}'?null:'${pid}';renderAll()">${renderAvatar(p,'avatar-xs')}${escapeHtml(getShortPlayerName(p))}</button>`;
        }).join('')}
      </div>

      <section class="grid-courts">${rd.matches.map(m => renderPadelCourtCard(m, t)).join('')}</section>

      ${(rd.restIds||[]).length ? `<div class="card card-pad row-wrap text-xs"><strong class="muted">Descansan (Ronda ${rd.number}):</strong>${rd.restIds.map(id=>`<span class="badge">${escapeHtml(getPlayer(id)?.name||id)}</span>`).join('')}</div>` : ''}

      ${canMex ? `<div class="callout callout-primary"><div><strong>¡Ronda ${rd.number} lista!</strong><div class="text-xs muted">Empareja según ranking actual (1°+4° vs 2°+3° en Cancha 1) o cierra el torneo.</div></div><div class="row-wrap"><button class="btn btn-primary btn-sm" onclick="handleGenerateMexicano('${t.id}')">Generar Ronda ${t.rounds.length+1}</button><button class="btn btn-outline btn-sm" onclick="toggleTournamentStatus('${t.id}')">🏁 Terminar</button></div></div>` : ''}

      <section class="card">
        <div class="card-header">
          <div><h2>Clasificación en vivo</h2><div class="text-xs muted">Se recalcula al confirmar resultados.</div></div>
          <a href="#" onclick="event.preventDefault();selectTournament('${t.id}');navigate('torneos')" class="text-xs font-semibold">Ver resultados completos →</a>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>#</th><th>Jugador</th><th class="text-center">PJ</th><th class="text-center">G-E-P</th><th class="text-right">PTS</th></tr></thead>
            <tbody>
              ${mini.map(r => {
                const p = getPlayer(r.playerId);
                return `<tr class="clickable" onclick="openPlayerModal('${r.playerId}')">
                  <td class="font-bold tabular-nums">${r.rank<=3?['🥇','🥈','🥉'][r.rank-1]:r.rank}</td>
                  <td><div class="row">${renderAvatar(p,'avatar-sm')}<strong class="truncate">${escapeHtml(p?.name||'?')}</strong></div></td>
                  <td class="text-center muted tabular-nums">${r.played}</td>
                  <td class="text-center muted tabular-nums">${r.wins}-${r.draws}-${r.losses}</td>
                  <td class="text-right font-bold tabular-nums text-primary">${r.pointsFor}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderPodiumCards(topRows, mode = 'global') {
  const top3 = topRows.slice(0, 3);
  if (!top3.length) return '';
  const ordered = top3.length >= 2 ? [top3[1], top3[0], top3[2]].filter(Boolean) : [top3[0]];
  const medals = ['🥇', '🥈', '🥉'];
  const labels = ['1° Lugar', '2° Lugar', '3° Lugar'];
  return `
    <div class="grid-podium">
      ${ordered.map(r => {
        const p = getPlayer(r.playerId);
        const pos = top3.indexOf(r) + 1;
        const mainStat = mode === 'tournament'
          ? `${r.pointsFor} <span class="text-xs muted">PTS</span>`
          : `${(r.ptsPct || 0).toFixed(1)}% <span class="text-xs muted">PTS</span>`;
        const subText = mode === 'tournament'
          ? `${r.wins}G-${r.draws}E-${r.losses}P`
          : `${r.titles}🏆 · ${r.wins}G/${r.played}PJ`;
        return `
          <div class="card card-pad text-center stack podium-card ${pos === 1 ? 'podium-first' : ''}" onclick="openPlayerModal('${r.playerId}')">
            <div class="podium-medal-wrap">
              <div class="podium-medal" aria-label="${labels[pos - 1]}">${medals[pos - 1]}</div>
              <span class="podium-rank-tag podium-rank-${pos}">${labels[pos - 1]}</span>
            </div>
            <div style="display:flex;justify-content:center">${renderAvatar(p, pos === 1 ? 'avatar-xl' : 'avatar-lg', pos === 1 ? 'ring-gold' : pos === 2 ? 'ring-silver' : 'ring-bronze')}</div>
            <div class="font-bold text-sm truncate">${escapeHtml(getShortPlayerName(p))}</div>
            <div class="font-bold text-primary tabular-nums">${mainStat}</div>
            <div class="text-xs muted tabular-nums">${subText}</div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderTorneosView() {
  const t = getTournament(ui.selectedTournamentId) || state.tournaments[0] || null;
  if (t && ui.selectedTournamentId !== t.id) ui.selectedTournamentId = t.id;
  if (ui.standingsSort !== 'points' && ui.standingsSort !== 'wins') ui.standingsSort = 'points';
  const st = t ? computeTournamentStandings(t, ui.standingsSort) : [];
  const tDur = t ? getTournamentDurationInfo(t) : null;
  const podiumRows = t ? computeTournamentStandings(t, 'points').filter(r => r.played > 0) : [];
  const usedCourts = t
    ? (t.courtNames && t.courtNames.length
      ? t.courtNames.slice(0, t.courtsCount)
      : [...new Set((t.rounds[0]?.matches || []).map(m => m.courtName))])
    : [];

  return `
    <div class="stack">
      <div class="row-wrap between">
        <div>
          <h1>Resultados y Tablas</h1>
          <div class="text-sm muted">Podios finales, clasificaciones completas e historial de torneos.</div>
        </div>
        ${!state.tournaments.length ? `<button class="btn btn-primary btn-sm" onclick="navigate('canchas')">🎾 Ir a Canchas</button>` : ''}
      </div>

      ${!t ? `
        <section class="card card-pad text-center stack" style="padding:28px 18px">
          <div style="font-size:32px">📊</div>
          <h2>Aún no hay resultados</h2>
          <p class="text-sm muted">Crea y juega tu primer torneo desde la pestaña <strong>Canchas</strong> para ver aquí el podio y las tablas finales.</p>
          <div><button class="btn btn-primary btn-sm" onclick="navigate('canchas')">Ir a Canchas →</button></div>
        </section>
      ` : `
        ${podiumRows.length ? renderPodiumCards(podiumRows, 'tournament') : ''}

        <section class="card">
          <div class="card-header">
            <div class="min-w-0">
              <h2>${escapeHtml(t.name)} <span class="badge ${t.status==='active'?'badge-success':'badge-muted'}">${t.status==='active'?'● En curso':'🏆 Finalizado'}</span></h2>
              <div class="text-xs muted">${t.format==='mexicano'?'Mexicano':'Americano'} · ${t.pointsPerMatch} pts${t.createdBy&&getPlayer(t.createdBy)?` · Organizó: ${escapeHtml(getShortPlayerName(getPlayer(t.createdBy)))}`:''}</div>
              <div class="t-meta-grid">
                ${t.location ? `<span class="t-meta-chip">📍 <strong>${escapeHtml(t.location)}</strong></span>` : ''}
                ${tDur?.openedAtIso ? `<span class="t-meta-chip">🟢 Abrió: <strong>${formatDateTime(tDur.openedAtIso)}</strong></span>` : ''}
                ${tDur && !tDur.isLive && tDur.closedAtIso ? `<span class="t-meta-chip">🏁 Cerró: <strong>${formatDateTime(tDur.closedAtIso)}</strong></span>` : ''}
                ${tDur && (tDur.isLive || tDur.hasKnownEnd) ? `<span class="t-meta-chip tabular-nums">⏱️ Duración: <strong>${tDur.isLive ? `<span data-live-duration="clock" data-tid="${t.id}">${tDur.clockText}</span>` : tDur.shortText}</strong></span>` : ''}
                ${usedCourts.map(cn => `<span class="t-meta-chip">🏟️ ${escapeHtml(cn)}</span>`).join('')}
              </div>
            </div>
            <div class="row-wrap">
              <select class="select select-inline" onchange="ui.standingsSort=this.value;renderAll()">
                <option value="points" ${ui.standingsSort==='points'?'selected':''}>Puntos totales</option>
                <option value="wins" ${ui.standingsSort==='wins'?'selected':''}>Ganados</option>
              </select>
              <button type="button" class="btn btn-outline btn-sm" onclick="copyTournamentSummary('${t.id}')">📲 Copiar resultados</button>
              ${t.status==='active' ? `<button type="button" class="btn btn-outline btn-sm" onclick="selectTournament('${t.id}');navigate('canchas')">🎾 Ver canchas</button>` : ''}
              ${canCreateTournament()?`<button type="button" class="btn btn-primary btn-sm" onclick="openRepeatTournamentModal('${t.id}')">🔁 Repetir</button>`:''}
              ${t.status==='active'&&canManageActiveTournament(t)?`<button type="button" class="btn btn-outline btn-sm" onclick="toggleTournamentStatus('${t.id}')">🏁 Terminar</button>`:t.status==='finished'&&canReopenTournament()?`<button type="button" class="btn btn-outline btn-sm" onclick="toggleTournamentStatus('${t.id}')">🔓 Reabrir</button>`:''}
              ${canDeleteTournament(t)?`<button type="button" class="btn btn-outline-danger btn-sm" onclick="confirmDeleteTournament('${t.id}')">Eliminar</button>`:t.status==='finished'?`<span class="badge badge-muted" title="Solo el Admin puede borrar torneos cerrados">🔒 Protegido</span>`:''}
            </div>
          </div>

          <div class="table-wrap">
            <table>
              <thead><tr><th>#</th><th>Jugador</th><th class="text-center">PJ</th><th class="text-center">G</th><th class="text-center">E</th><th class="text-center">P</th><th class="text-right">PTS</th></tr></thead>
              <tbody>${st.map(r => { const p = getPlayer(r.playerId); return `<tr class="clickable" onclick="openPlayerModal('${r.playerId}')">
                <td class="font-bold tabular-nums">${r.rank<=3?['🥇','🥈','🥉'][r.rank-1]:r.rank}</td>
                <td><div class="row">${renderAvatar(p,'avatar-sm')}<strong>${escapeHtml(p?.name||'?')}</strong></div></td>
                <td class="text-center tabular-nums">${r.played}</td><td class="text-center text-success tabular-nums">${r.wins}</td><td class="text-center muted tabular-nums">${r.draws}</td><td class="text-center text-error tabular-nums">${r.losses}</td>
                <td class="text-right font-bold text-primary tabular-nums">${r.pointsFor}</td>
              </tr>`; }).join('')}</tbody>
            </table>
          </div>

          ${t.rounds.length ? `
            <details class="results-rounds-details">
              <summary>
                <span>📋 Ver marcadores por ronda (${t.rounds.length} ${t.rounds.length===1?'ronda':'rondas'})</span>
                <span class="text-xs muted">Desplegar ▾</span>
              </summary>
              <div class="results-rounds-list">
                ${t.rounds.map(rd => `
                  <div class="round-summary-block">
                    <div class="text-xs font-bold muted">Ronda ${rd.number}</div>
                    ${rd.matches.map(m => {
                      const tA = m.teamA.map(id => getShortPlayerName(getPlayer(id))).join(' + ');
                      const tB = m.teamB.map(id => getShortPlayerName(getPlayer(id))).join(' + ');
                      const sc = (m.scoreA !== null && m.scoreB !== null) ? `${m.scoreA} - ${m.scoreB}` : 'vs';
                      return `<div class="round-match-line">
                        <div class="min-w-0">
                          <div class="text-xs muted truncate">${escapeHtml(m.courtName)}</div>
                          <div class="truncate"><strong>${escapeHtml(tA)}</strong> <span class="muted">vs</span> <strong>${escapeHtml(tB)}</strong></div>
                        </div>
                        <span class="round-match-score tabular-nums">${sc}</span>
                      </div>`;
                    }).join('')}
                  </div>
                `).join('')}
              </div>
            </details>
          ` : ''}
        </section>

        <h2>Historial de torneos (${state.tournaments.length})</h2>
        <div class="grid-3">
          ${state.tournaments.map(item => {
            const rows = computeTournamentStandings(item,'points');
            const ch = rows[0]?.played ? getPlayer(rows[0].playerId) : null;
            const dInfo = getTournamentDurationInfo(item);
            const isSel = item.id === t.id;
            return `<div class="card card-pad stack ${isSel?'history-card-active':''}" style="gap:10px;cursor:pointer" onclick="selectTournament('${item.id}');window.scrollTo({top:0,behavior:'smooth'})">
              <div class="row between"><h3>${escapeHtml(item.name)}</h3><span class="badge ${item.status==='active'?'badge-success':'badge-muted'}">${item.status==='active'?'● En vivo':'Final'}</span></div>
              <div class="text-xs muted">${item.format==='mexicano'?'Mexicano':'Americano'} · ${item.pointsPerMatch} pts · ${item.playerIds.length} jug. · ${item.courtsCount} ${item.courtsCount===1?'cancha':'canchas'}</div>
              <div class="t-meta-grid" style="margin-top:0">
                ${item.location ? `<span class="t-meta-chip">📍 ${escapeHtml(item.location)}</span>` : ''}
                ${dInfo.openedAtIso ? `<span class="t-meta-chip">🟢 ${formatDateTimeShort(dInfo.openedAtIso)}</span>` : ''}
                ${!dInfo.isLive && dInfo.closedAtIso ? `<span class="t-meta-chip">🏁 ${formatDateTimeShort(dInfo.closedAtIso)}</span>` : ''}
                ${(dInfo.isLive || dInfo.hasKnownEnd) ? `<span class="t-meta-chip tabular-nums">⏱️ ${dInfo.isLive ? `<span data-live-duration="clock" data-tid="${item.id}">${dInfo.clockText}</span>` : dInfo.shortText}</span>` : ''}
              </div>
              <div class="row between" style="padding-top:8px;border-top:1px solid var(--border)">
                <span class="text-xs font-semibold truncate">${ch?`${item.status==='finished'?'🥇':'👑'} ${escapeHtml(ch.name)}`:'Sin resultados'}</span>
                <div class="row" style="gap:8px;flex-shrink:0">
                  ${canCreateTournament()?`<button type="button" class="btn btn-outline btn-sm" style="padding:3px 8px;font-size:11.5px" onclick="event.stopPropagation();openRepeatTournamentModal('${item.id}')">🔁 Repetir</button>`:''}
                  ${item.status==='active'
                    ? `<a href="#" class="text-xs font-semibold" onclick="event.stopPropagation();event.preventDefault();selectTournament('${item.id}');navigate('canchas')">Canchas →</a>`
                    : `<span class="text-xs font-semibold ${isSel?'text-primary':'muted'}">${isSel?'Viendo ✓':'Ver tabla'}</span>`}
                </div>
              </div>
            </div>`;
          }).join('')}
        </div>
      `}
    </div>
  `;
}

function renderRankingView() {
  const { playersStats, bestPairs } = computeGlobalStats();
  const maxPlayed = playersStats.reduce((mx, s) => Math.max(mx, s.played), 0);
  const minMatches = maxPlayed >= 6 ? 5 : 1;
  const isPctSort = ui.rankingSort === 'ptsPct' || ui.rankingSort === 'winRate';

  const compareCore = (a, b) => {
    if (ui.rankingSort === 'titles') return b.titles - a.titles || b.ptsPct - a.ptsPct || b.pointsFor - a.pointsFor;
    if (ui.rankingSort === 'wins') return b.wins - a.wins || b.winRate - a.winRate || b.ptsPct - a.ptsPct;
    if (ui.rankingSort === 'winRate') return b.winRate - a.winRate || b.ptsPct - a.ptsPct || b.played - a.played;
    if (ui.rankingSort === 'points') return b.pointsFor - a.pointsFor || b.ptsPct - a.ptsPct || b.wins - a.wins;
    return b.ptsPct - a.ptsPct || b.winRate - a.winRate || b.played - a.played || b.pointsFor - a.pointsFor;
  };

  const sorted = [...playersStats].sort((a, b) => {
    if (isPctSort) {
      const aQual = a.played >= minMatches ? 1 : 0;
      const bQual = b.played >= minMatches ? 1 : 0;
      if (aQual !== bQual) return bQual - aQual;
    } else {
      const aHas = a.played > 0 ? 1 : 0;
      const bHas = b.played > 0 ? 1 : 0;
      if (aHas !== bHas) return bHas - aHas;
    }
    return compareCore(a, b);
  });

  const qualifiedForPodium = sorted.filter(r => r.played >= minMatches);
  const podiumSource = qualifiedForPodium.length ? qualifiedForPodium : sorted.filter(r => r.played > 0);
  const filtered = sorted.filter(r => {
    const p = getPlayer(r.playerId); if (!p) return false;
    if (ui.rankingSearch && !p.name.toLowerCase().includes(ui.rankingSearch.toLowerCase())) return false;
    return true;
  });

  return `
    <div class="stack">
      <div>
        <h1>Ranking Global</h1>
        <div class="text-sm muted">Porcentaje de puntos ganados sobre los disputados — justo aunque faltes a un torneo.${minMatches >= 5 ? ` Mínimo ${minMatches} PJ para clasificar al podio.` : ''}</div>
      </div>
      ${renderPodiumCards(podiumSource, 'global')}
      <div class="row-wrap">
        <input id="ranking-search-input" class="input flex-1" style="min-width:160px" placeholder="Buscar jugador..." value="${escapeAttr(ui.rankingSearch)}" oninput="ui.rankingSearch=this.value;renderAll()" />
        <select class="select select-inline" onchange="ui.rankingSort=this.value;renderAll()">
          <option value="ptsPct" ${ui.rankingSort==='ptsPct'?'selected':''}>Orden: % Puntos</option>
          <option value="winRate" ${ui.rankingSort==='winRate'?'selected':''}>Efectividad %</option>
          <option value="points" ${ui.rankingSort==='points'?'selected':''}>Puntos Totales</option>
          <option value="titles" ${ui.rankingSort==='titles'?'selected':''}>Títulos</option>
          <option value="wins" ${ui.rankingSort==='wins'?'selected':''}>Victorias</option>
        </select>
      </div>
      <section class="card table-wrap">
        <table>
          <thead><tr><th>#</th><th>Jugador</th><th class="text-center">% PTS</th><th class="text-center">Efect.</th><th class="text-center">Títulos</th><th class="text-center">PJ</th><th class="text-center">G-E-P</th><th class="text-center">PTS</th><th class="text-right">Racha</th></tr></thead>
          <tbody>${filtered.map(r => {
            const p = getPlayer(r.playerId);
            const isUnqual = isPctSort && minMatches >= 5 && r.played < minMatches;
            const rk = sorted.indexOf(r) + 1;
            return `<tr class="clickable" onclick="openPlayerModal('${r.playerId}')" ${isUnqual ? 'style="opacity:0.72"' : ''}>
              <td class="font-bold tabular-nums">${isUnqual ? '—' : (rk <= 3 ? ['🥇','🥈','🥉'][rk-1] : rk)}</td>
              <td>
                <div class="row">
                  ${renderAvatar(p,'avatar-sm')}
                  <strong>${escapeHtml(p?.name||'?')}</strong>
                  ${isUnqual ? `<span class="badge badge-muted" style="font-size:10px;padding:1px 6px">${r.played}/${minMatches} PJ</span>` : ''}
                </div>
              </td>
              <td class="text-center font-bold text-primary tabular-nums">${r.played ? `${r.ptsPct.toFixed(1)}%` : '—'}</td>
              <td class="text-center font-semibold tabular-nums ${r.winRate>=60?'text-success':''}">${r.played ? `${r.winRate}%` : '—'}</td>
              <td class="text-center tabular-nums">${r.titles?`${r.titles}🏆`:'—'}</td>
              <td class="text-center tabular-nums">${r.played}</td>
              <td class="text-center muted tabular-nums">${r.wins}-${r.draws}-${r.losses}</td>
              <td class="text-center tabular-nums">${r.pointsFor}</td>
              <td class="text-right"><div class="row" style="justify-content:flex-end;gap:4px">${r.recentForm.map(f=>`<span class="form-pill form-${f}">${f}</span>`).join('')}</div></td>
            </tr>`;
          }).join('')}</tbody>
        </table>
      </section>
      ${bestPairs.length ? `<h2>Mejores Duplas</h2><div class="grid-3">${bestPairs.slice(0,6).map(pr => {
        const p1=getPlayer(pr.p1), p2=getPlayer(pr.p2);
        return `<div class="card card-pad row between"><div class="row min-w-0"><div class="avatar-stack">${renderAvatar(p1,'avatar-sm')}${renderAvatar(p2,'avatar-sm')}</div><div class="min-w-0"><div class="text-sm font-semibold truncate">${escapeHtml(getShortPlayerName(p1))} &amp; ${escapeHtml(getShortPlayerName(p2))}</div><div class="text-xs muted">${pr.wins}G/${pr.played}PJ</div></div></div><span class="badge badge-success">${pr.winRate}%</span></div>`;
      }).join('')}</div>`:''}
    </div>
  `;
}

function renderJugadoresView() {
  const { byId } = computeGlobalStats();
  const ag = getActiveGroup();
  const hasGuests = state.players.some(p => p.isGuest);
  const list = state.players.filter(p => !ui.playerSearch || p.name.toLowerCase().includes(ui.playerSearch.toLowerCase()));
  return `
    <div class="stack">
      <div class="row-wrap between">
        <div>
          <h1>Jugadores (${state.players.length})</h1>
          <div class="text-sm muted">${ag ? `Miembros e invitados de ${escapeHtml(ag.name)}.` : 'Perfiles con foto e historial.'}</div>
        </div>
        <div class="row-wrap">
          ${isMultiGroupMode() && ag?.inviteCode ? `<button class="btn btn-outline btn-sm" onclick="openShareModal('invite')">🔗 Invitar</button>` : ''}
          ${canAddGuest()
            ? `<button class="btn btn-primary btn-sm" onclick="openAddPlayerModal()">+ ${isMultiGroupMode() ? 'Invitado rápido' : 'Agregar jugador'}</button>`
            : `<button class="btn btn-outline btn-sm" onclick="openAuthModal()">Entrar para editar tu perfil</button>`}
        </div>
      </div>
      ${isMultiGroupMode() && hasGuests && isLoggedIn() ? `
        <div class="callout text-xs">
          <span>🙋 ¿Jugaste antes como <strong>Invitado</strong>? Toca tu nombre abajo y pulsa <strong>Reclamar historial</strong> para fusionar esos partidos con tu cuenta.</span>
        </div>
      ` : ''}
      <input id="players-search-input" class="input" style="max-width:340px" placeholder="Filtrar jugadores..." value="${escapeAttr(ui.playerSearch)}" oninput="ui.playerSearch=this.value;renderAll()" />
      <div class="grid-players">
        ${list.map(p => {
          const st = byId.get(p.id) || { ptsPct:0, pointsFor:0, played:0, winRate:0, titles:0 };
          return `<div class="card player-card" onclick="openPlayerModal('${p.id}')">
            ${renderAvatar(p,'avatar-player')}
            <div class="player-card-name">${escapeHtml(p.name)}${p.isAdmin?' ★':''}</div>
            ${p.isGuest ? '<span class="guest-badge">Invitado</span>' : ''}
            <span class="badge text-primary tabular-nums">${st.played ? `${st.ptsPct.toFixed(1)}% pts` : 'Sin partidos'}</span>
            <div class="grid-3-mini player-card-stats">
              <div><div class="font-bold text-sm tabular-nums">${st.played}</div><div class="text-xs muted">PJ</div></div>
              <div><div class="font-bold text-sm text-success tabular-nums">${st.winRate}%</div><div class="text-xs muted">Efect.</div></div>
              <div><div class="font-bold text-sm tabular-nums">${st.titles}🏆</div><div class="text-xs muted">Tít.</div></div>
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>
  `;
}

function renderAdminView() {
  const s = state.settings, adm = isAdmin();
  const ag = getActiveGroup();
  const cloud = !!window.PadelCloud?.isEnabled();
  const cloudLegacy = cloud && !window.PadelCloud?.isMultiGroupEnabled();
  const mg = isMultiGroupMode();

  return `
    <div class="stack" style="max-width:860px">
      <div class="row-wrap between">
        <div>
          <h1>${mg && ag ? `Admin · ${escapeHtml(ag.name)}` : 'Roles, Seguridad y Configuración'}</h1>
          <div class="text-sm muted">${mg ? 'Cada grupo tiene sus propios administradores, código de invitación y configuración independiente.' : 'Esquema de 3 roles pensado para grupos de amigos: cero fricción y datos protegidos.'}</div>
        </div>
        ${mg ? `<button class="btn btn-outline btn-sm" onclick="openGroupsModal()">🏟️ Mis grupos (${(state.groups||[]).length})</button>` : ''}
      </div>

      ${cloudLegacy ? `
        <section class="card card-pad stack migration-card">
          <div class="row-wrap between">
            <div>
              <h2>🚀 Activar Modo Multi-Grupos en Supabase</h2>
              <div class="text-xs muted" style="margin-top:4px">Tu app ya está lista para grupos privados, códigos de invitación e invitados rápidos. Solo falta ejecutar el script SQL en Supabase (conserva todos tus jugadores, fotos y torneos actuales).</div>
            </div>
            <span class="badge badge-warning">1 paso pendiente</span>
          </div>
          <div class="text-xs" style="opacity:0.92">
            <strong>1.</strong> Pulsa <em>Copiar SQL de migración</em> · <strong>2.</strong> Abre tu Supabase → <strong>SQL Editor → New Query</strong> → Pega y pulsa <strong>Run</strong> · <strong>3.</strong> Recarga la app.
          </div>
          <div class="row-wrap">
            <button class="btn btn-primary btn-sm" onclick="copyMigrationSql()">📋 Copiar SQL de migración</button>
            <a class="btn hero-btn-glass btn-sm" href="./supabase-groups-migration.sql" target="_blank" rel="noopener">Ver archivo SQL ↗</a>
          </div>
        </section>
      ` : ''}

      <details class="card perm-accordion">
        <summary class="perm-summary">
          <div>
            <h2>Matriz de Permisos ${mg ? 'del Grupo' : ''}</h2>
            <div class="text-xs muted">Toca para desplegar qué puede hacer cada rol</div>
          </div>
          <span class="perm-chevron" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
          </span>
        </summary>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Acción</th><th class="text-center">Espectador</th><th class="text-center">Miembro</th><th class="text-center text-warning">Admin ${mg ? 'del Grupo' : ''}</th></tr></thead>
            <tbody>
              <tr><td>Ver canchas, ranking y perfiles</td><td class="text-center">${mg ? 'Solo link' : '✓'}</td><td class="text-center">✓</td><td class="text-center text-success font-bold">✓</td></tr>
              <tr><td>Subir foto y editar su propio perfil</td><td class="text-center">—</td><td class="text-center">✓</td><td class="text-center text-success font-bold">✓</td></tr>
              <tr><td>Crear nuevos grupos (ej. viaje / club)</td><td class="text-center">—</td><td class="text-center">✓ (Admin ahí)</td><td class="text-center text-success font-bold">✓</td></tr>
              <tr><td>Agregar invitados rápidos y crear torneos</td><td class="text-center">—</td><td class="text-center">✓</td><td class="text-center text-success font-bold">✓</td></tr>
              <tr><td>Cargar marcador de su partido</td><td class="text-center">—</td><td class="text-center">${s.scoringMode==='admin'?'—':s.scoringMode==='open'?'✓':'⏳ Aprobación'}</td><td class="text-center text-success font-bold">✓</td></tr>
              <tr><td>Cerrar o borrar sus torneos ABIERTOS</td><td class="text-center">—</td><td class="text-center">✓ (los suyos)</td><td class="text-center text-success font-bold">✓ (todos)</td></tr>
              <tr><td>Reabrir o borrar torneos ya CERRADOS</td><td class="text-center">—</td><td class="text-center">—</td><td class="text-center text-success font-bold">✓</td></tr>
              <tr><td>Gestionar admins, código y expulsar miembros</td><td class="text-center">—</td><td class="text-center">—</td><td class="text-center text-success font-bold">✓</td></tr>
            </tbody>
          </table>
        </div>
      </details>

      ${mg && ag ? `
        <section class="card card-pad stack">
          <div class="row-wrap between">
            <div>
              <h2>Invitaciones y Miembros (${state.players.length})</h2>
              <div class="text-xs muted">Código actual del grupo: <strong class="text-primary">${escapeHtml(ag.inviteCode || '—')}</strong></div>
            </div>
            <div class="row-wrap">
              <button class="btn btn-primary btn-sm" onclick="openShareModal('invite')">🔗 Compartir invitación</button>
              ${adm ? `<button class="btn btn-outline btn-sm" onclick="regenerateGroupInviteCode()">↻ Nuevo código</button>` : ''}
            </div>
          </div>
          ${adm ? `
            <div class="member-manage-list">
              ${state.players.map(p => {
                const isMe = ui.auth.playerId && ui.auth.playerId === p.id;
                return `
                  <div class="member-manage-row">
                    <div class="row min-w-0" style="gap:10px">
                      ${renderAvatar(p, 'avatar-sm')}
                      <div class="min-w-0">
                        <div class="text-sm font-bold truncate">${escapeHtml(p.name)} ${isMe ? '<span class="text-xs muted">(Tú)</span>' : ''}</div>
                        <div class="row" style="gap:6px;margin-top:2px">
                          ${p.isAdmin ? '<span class="badge badge-warning">★ Admin</span>' : p.isGuest ? '<span class="guest-badge">Invitado sin cuenta</span>' : '<span class="badge badge-muted">Miembro</span>'}
                        </div>
                      </div>
                    </div>
                    ${!isMe ? `
                      <div class="row-wrap" style="gap:5px">
                        ${!p.isGuest ? `<button class="btn btn-outline btn-sm" style="padding:4px 8px;font-size:11.5px" onclick="toggleMemberAdminRole('${p.id}','${p.isAdmin?'member':'admin'}')">${p.isAdmin?'Quitar Admin':'★ Hacer Admin'}</button>` : ''}
                        <button class="btn btn-outline-danger btn-sm" style="padding:4px 8px;font-size:11.5px" onclick="confirmRemoveGroupMember('${p.id}')">Quitar</button>
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          ` : `<div class="text-xs muted">Solo los Administradores de este grupo pueden cambiar roles o expulsar miembros.</div>`}
        </section>
      ` : ''}

      <section class="card card-pad stack">
        <div class="row between"><div><h2>${mg ? 'Configuración del Grupo' : 'Configuración del Club'}</h2><div class="text-xs muted">${adm?'Sesión Admin activa.':'Desbloquea el modo Admin (PIN demo: 1234).'}</div></div>${!adm?`<button class="btn btn-primary btn-sm" onclick="openAuthModal('admin')">Desbloquear Admin</button>`:`<span class="badge badge-warning">★ Admin</span>`}</div>
        <fieldset ${adm?'':'disabled'} style="border:0;padding:0;margin:0;opacity:${adm?1:0.6}" class="stack">
          <div class="grid-2">
            <label class="field">${mg ? 'Nombre del grupo' : 'Nombre del club'}<input id="cfg-club" class="input" value="${escapeAttr(s.clubName)}" /></label>
            ${!cloud ? `<label class="field">PIN Administrador<input id="cfg-pin" class="input" type="password" value="${escapeAttr(s.adminPin)}" /></label>` : '<div></div>'}
            <label class="field">Permiso para cargar marcadores
              <select id="cfg-scoring" class="select">
                <option value="approval" ${s.scoringMode==='approval'?'selected':''}>Jugadores envían → Admin aprueba</option>
                <option value="admin" ${s.scoringMode==='admin'?'selected':''}>Solo Administrador</option>
                <option value="open" ${s.scoringMode==='open'?'selected':''}>Jugadores cargan directo</option>
              </select>
            </label>
            <label class="field">Color de cancha
              <select id="cfg-theme" class="select">${Object.entries(COURT_THEMES).map(([k,v])=>`<option value="${k}" ${s.courtTheme===k?'selected':''}>${v.name}</option>`).join('')}</select>
            </label>
          </div>
          <label class="field">Nombres de canchas (separados por coma)<input id="cfg-courts" class="input" value="${escapeAttr((s.defaultCourts||[]).join(', '))}" /></label>
          ${adm?`<div><button class="btn btn-primary" onclick="saveSettings()">Guardar configuración</button></div>`:''}
        </fieldset>
      </section>
      <section class="card card-pad stack">
        <div class="row between">
          <div>
            <h2>Sincronización en tiempo real</h2>
            <div class="text-xs muted">${cloud ? 'Todos los cambios de marcadores, canchas y ranking se actualizan al instante en los celulares del grupo.' : 'Modo sin conexión activo. Los datos se guardan solo en este dispositivo.'}</div>
          </div>
          <span class="badge ${cloud ? 'badge-success' : 'badge-muted'}">${cloud ? '● En línea' : 'Local'}</span>
        </div>
        ${!cloud ? `
          <form onsubmit="saveSupabaseOverride(event)" class="stack">
            <div class="grid-2">
              <label class="field">Servidor URL<input id="sb-url" class="input" type="url" placeholder="https://xxxx.supabase.co" value="${escapeAttr(window.PadelCloud?.getConfig()?.url || '')}" required /></label>
              <label class="field">Clave pública<input id="sb-key" class="input" type="text" placeholder="eyJhbGciOi..." value="${escapeAttr(window.PadelCloud?.getConfig()?.anonKey || '')}" required /></label>
            </div>
            <div class="row-wrap">
              <button class="btn btn-primary btn-sm" type="submit">Conectar</button>
            </div>
          </form>
        ` : `
          <div class="row-wrap">
            <button class="btn btn-outline btn-sm" onclick="refreshCloudState()">↻ Actualizar datos</button>
          </div>
        `}
      </section>
      <section class="card card-pad stack">
        <h2>Respaldo y Enlace Compartible</h2>
        <div class="row-wrap">
          <button class="btn btn-primary btn-sm" onclick="openShareModal()">Compartir por WhatsApp / Link</button>
          <button class="btn btn-outline btn-sm" onclick="exportBackupJSON()">Exportar respaldo (.json)</button>
          ${adm && !cloud?`<label for="global-json-input" class="btn btn-outline btn-sm" style="cursor:pointer" onclick="ensureGlobalFileInputs()">Importar (.json)</label><button class="btn btn-outline-danger btn-sm" onclick="confirmResetDemo()">Restaurar demo</button>`:''}
        </div>
      </section>

      ${mg && ag ? `
        <section class="card card-pad stack group-danger-card">
          <div>
            <h2>Salir o Eliminar Grupo</h2>
            <div class="text-xs muted">Gestiona tu permanencia en <strong>${escapeHtml(ag.name)}</strong>${adm ? ' o elimina este grupo permanentemente.' : '.'}</div>
          </div>
          <div class="row-wrap">
            <button class="btn btn-outline btn-sm" onclick="confirmLeaveGroup('${ag.id}')">🚪 Salir de este grupo</button>
            ${adm ? `<button class="btn btn-outline-danger btn-sm" onclick="confirmDeleteGroup('${ag.id}')">🗑️ Eliminar grupo</button>` : ''}
          </div>
        </section>
      ` : ''}
    </div>
  `;
}

// ============================================================
// MODALS & ACTIONS
// ============================================================
function openModal(html, sm = false) {
  const root = document.getElementById('modal-root');
  const existingPanel = !root.classList.contains('hidden') ? root.querySelector('.modal-panel') : null;
  if (existingPanel) {
    const prevScroll = existingPanel.scrollTop;
    const prevPickScroll = existingPanel.querySelector('.player-pick-grid')?.scrollTop || 0;
    existingPanel.className = `modal-panel ${sm ? 'modal-sm' : ''} stack`;
    existingPanel.innerHTML = html;
    existingPanel.scrollTop = prevScroll;
    const newPick = existingPanel.querySelector('.player-pick-grid');
    if (newPick) newPick.scrollTop = prevPickScroll;
    return;
  }
  root.classList.remove('hidden');
  root.innerHTML = `<div class="modal-backdrop" onclick="if(event.target===this)closeModal()"><div class="modal-panel ${sm?'modal-sm':''} animate-in stack">${html}</div></div>`;
}
function closeModal() { const r = document.getElementById('modal-root'); r.classList.add('hidden'); r.innerHTML = ''; }

function clearPendingInvite() {
  ui.pendingInviteCode = null;
  ui.pendingInvitePreview = null;
  try { sessionStorage.removeItem(INVITE_SESSION_KEY); } catch {}
  try {
    const u = new URL(location.href);
    if (u.searchParams.has('invite') || u.searchParams.has('code')) {
      u.searchParams.delete('invite');
      u.searchParams.delete('code');
      history.replaceState({}, '', u.pathname + (u.search ? u.search : '') + u.hash);
    }
  } catch {}
}

function setPendingInviteCode(code) {
  const clean = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  ui.pendingInviteCode = clean || null;
  try {
    if (clean) sessionStorage.setItem(INVITE_SESSION_KEY, clean);
    else sessionStorage.removeItem(INVITE_SESSION_KEY);
  } catch {}
}

function openAuthModal(tab) {
  const cloud = window.PadelCloud?.isEnabled();
  const lp = ui.auth.playerId ? getPlayer(ui.auth.playerId) : null;
  const invPrev = ui.pendingInvitePreview;
  const invCode = ui.pendingInviteCode;

  if (cloud) {
    const logged = isLoggedIn();
    if (logged) {
      const ag = getActiveGroup();
      const groupsCount = (state.groups || []).length;
      openModal(`
        <div class="row between"><h2>Mi Cuenta</h2><button class="btn btn-outline btn-sm" onclick="closeModal()">✕</button></div>
        <div class="card card-pad row" style="gap:12px">
          ${renderAvatar(lp, 'avatar-lg')}
          <div class="min-w-0 flex-1">
            <div class="font-bold truncate" style="font-size:15px">${escapeHtml(lp?.name || 'Mi cuenta')}</div>
            ${ui.auth.email ? `<div class="text-xs muted truncate">${escapeHtml(ui.auth.email)}</div>` : ''}
            <div class="row-wrap" style="margin-top:6px;gap:6px">
              ${ag ? (isAdmin() ? `<span class="badge badge-warning">★ Admin · ${escapeHtml(ag.name)}</span>` : `<span class="badge badge-success">Miembro · ${escapeHtml(ag.name)}</span>`) : '<span class="badge badge-muted">Sin grupos activos</span>'}
            </div>
          </div>
        </div>
        <div class="stack" style="gap:8px">
          ${lp ? `<button class="btn btn-outline btn-full" onclick="openPlayerModal('${lp.id}',true)">📷 Editar mi perfil y foto</button>` : ''}
          ${isMultiGroupMode() ? (groupsCount > 0
            ? `<button class="btn btn-outline btn-full" onclick="openGroupsModal()">🏟️ Mis grupos (${groupsCount})</button>`
            : `<div class="grid-2"><button class="btn btn-primary" onclick="openCreateGroupModal()">+ Crear grupo</button><button class="btn btn-outline" onclick="openJoinGroupModal()">🎟️ Código</button></div>`
          ) : ''}
          <button class="btn btn-outline-danger btn-full" onclick="logout()">🚪 Cerrar sesión</button>
        </div>
      `, true);
      return;
    }

    tab = tab === 'signup' ? 'signup' : 'signin';
    openModal(`
      <div class="row between"><h2>Acceso al Club</h2><button class="btn btn-outline btn-sm" onclick="closeModal()">✕</button></div>
      ${invCode ? `<div class="callout callout-primary text-xs"><span>🎟️ Te unirás automáticamente a <strong>${escapeHtml(invPrev?.name || `grupo ${invCode}`)}</strong> al entrar.</span></div>` : ''}
      <div class="grid-2">
        <button class="btn ${tab==='signin'?'btn-primary':'btn-outline'}" onclick="openAuthModal('signin')">Iniciar sesión</button>
        <button class="btn ${tab==='signup'?'btn-primary':'btn-outline'}" onclick="openAuthModal('signup')">Crear cuenta</button>
      </div>
      ${tab==='signup'?`
        <form onsubmit="submitCloudSignUp(event)" class="stack">
          <label class="field">Tu nombre<input id="sb-name" class="input" required placeholder="Ej: Erick Marín" /></label>
          <label class="field">Correo electrónico<input id="sb-email" class="input" type="email" required placeholder="tu@correo.com" /></label>
          <label class="field">Contraseña (mín. 6 caracteres)<input id="sb-pass" class="input" type="password" minlength="6" required /></label>
          <button class="btn btn-primary btn-full" type="submit">${invCode ? 'Registrarme y unirme' : 'Registrarme'}</button>
          <div class="text-xs muted">${window.PadelCloud?.isMultiGroupEnabled() ? 'Podrás crear tu propio grupo o unirte a grupos de amigos con código.' : 'El primer usuario del club entra como Administrador; los demás como Jugador.'}</div>
        </form>
      `:`
        <form onsubmit="submitCloudSignIn(event)" class="stack">
          <label class="field">Correo electrónico<input id="sb-email" class="input" type="email" required autofocus /></label>
          <label class="field">Contraseña<input id="sb-pass" class="input" type="password" required /></label>
          <button class="btn btn-primary btn-full" type="submit">${invCode ? 'Entrar y unirme' : 'Entrar'}</button>
        </form>
      `}
    `, true);
    return;
  }

  tab = tab || 'admin';
  openModal(`
    <div class="row between"><h2>Acceso y Roles</h2><button class="btn btn-outline btn-sm" onclick="closeModal()">✕</button></div>
    ${(isAdmin()||isPlayerLogged())?`<div class="callout"><span>${isAdmin()?'★ Administrador activo':`👤 ${escapeHtml(lp?.name||'')}`}</span><button class="btn btn-outline-danger btn-sm" onclick="logout()">Salir</button></div>`:''}
    <div class="grid-2">
      <button class="btn ${tab==='admin'?'btn-primary':'btn-outline'}" onclick="openAuthModal('admin')">★ Administrador</button>
      <button class="btn ${tab==='player'?'btn-primary':'btn-outline'}" onclick="openAuthModal('player')">👤 Jugador</button>
    </div>
    ${tab==='player'?`
      <form onsubmit="submitPlayerLogin(event)" class="stack">
        <label class="field">Tu perfil<select id="login-player-id" class="select">${state.players.map(p=>`<option value="${p.id}">${escapeHtml(p.name)}</option>`).join('')}</select></label>
        <label class="field">Tu PIN personal (demo: 1111 Vale, 2222 Diego)<input id="login-player-pin" class="input" type="password" inputmode="numeric" /></label>
        <button class="btn btn-primary btn-full" type="submit">Entrar como Jugador</button>
      </form>
    `:`
      <form onsubmit="submitAdminLogin(event)" class="stack">
        <label class="field">PIN de Administrador (demo: 1234)<input id="login-admin-pin" class="input" type="password" inputmode="numeric" autofocus /></label>
        <button class="btn btn-primary btn-full" type="submit">Desbloquear modo Admin</button>
      </form>
    `}
  `, true);
}

async function submitCloudSignIn(e) {
  e.preventDefault();
  try {
    await window.PadelCloud.signIn(document.getElementById('sb-email').value.trim(), document.getElementById('sb-pass').value);
    if (ui.pendingInviteCode && window.PadelCloud.isMultiGroupEnabled()) {
      try {
        const joined = await window.PadelCloud.joinGroupByCode(ui.pendingInviteCode);
        clearPendingInvite();
        closeModal();
        showToast(`¡Te uniste a "${joined?.name || 'el grupo'}"!`, 'success');
        return;
      } catch (jErr) {
        showToast(jErr.message || 'Sesión iniciada, pero el código de invitación no es válido.', 'info');
      }
    }
    await refreshCloudState();
    closeModal();
    showToast('Sesión iniciada correctamente.', 'success');
  } catch (err) { showToast(err.message || 'Error al iniciar sesión.', 'error'); }
}

async function submitCloudSignUp(e) {
  e.preventDefault();
  try {
    const code = ui.pendingInviteCode || '';
    const data = await window.PadelCloud.signUp(
      document.getElementById('sb-email').value.trim(),
      document.getElementById('sb-pass').value,
      document.getElementById('sb-name').value.trim(),
      code
    );
    if (data?.session && code && window.PadelCloud.isMultiGroupEnabled()) {
      try {
        await window.PadelCloud.joinGroupByCode(code);
        clearPendingInvite();
      } catch {}
    } else if (data?.session) {
      await refreshCloudState();
    }
    closeModal();
    showToast(data?.session ? '¡Cuenta creada! Bienvenido a PádelClub.' : 'Cuenta creada. Revisa tu correo para confirmar y entrar.', 'success');
  } catch (err) { showToast(err.message || 'Error al crear cuenta.', 'error'); }
}

function submitAdminLogin(e) {
  e.preventDefault();
  if (document.getElementById('login-admin-pin').value.trim() === state.settings.adminPin) {
    ui.auth = { role: 'admin', playerId: state.players.find(p=>p.isAdmin)?.id || state.players[0]?.id || null, isLoggedIn: true };
    closeModal(); showToast('★ Modo Administrador activado.', 'success'); renderAll();
  } else showToast('PIN incorrecto (demo: 1234).', 'error');
}
function submitPlayerLogin(e) {
  e.preventDefault();
  const p = getPlayer(document.getElementById('login-player-id').value);
  const pin = document.getElementById('login-player-pin').value.trim();
  if (!p) return;
  if (p.pin && pin !== p.pin) return showToast(`PIN incorrecto (demo: ${p.pin}).`, 'error');
  ui.auth = { role: 'player', playerId: p.id, isLoggedIn: true };
  closeModal(); showToast(`¡Hola, ${getShortPlayerName(p)}!`, 'success'); renderAll();
}
async function logout() {
  if (window.PadelCloud?.isEnabled()) {
    await window.PadelCloud.signOut();
    await refreshCloudState();
  }
  ui.auth = { role: 'viewer', playerId: null, isLoggedIn: false };
  closeModal(); showToast('Sesión cerrada.', 'info'); renderAll();
}

// ============================================================
// MULTI-GROUP MODALS & ACTIONS (GROUPS, INVITES, GUESTS, ROLES)
// ============================================================
function openGroupsModal() {
  if (!isMultiGroupMode()) return;
  const groups = state.groups || [];
  const ag = state.activeGroup;
  const agId = ag?.id;
  openModal(`
    <div class="row between">
      <div>
        <h2>Mis Grupos / Clubes</h2>
        <div class="text-xs muted">Cada grupo tiene sus propios jugadores, torneos y ranking</div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">✕</button>
    </div>

    <div class="group-list">
      ${groups.map(g => `
        <button type="button" class="group-card ${g.id === agId ? 'active' : ''}" onclick="switchGroup('${g.id}')">
          <div class="min-w-0">
            <div class="group-card-title truncate">${escapeHtml(g.name)}</div>
            <div class="group-card-meta">${g.memberCount || 0} jugadores · Código: <strong>${escapeHtml(g.inviteCode || '—')}</strong></div>
          </div>
          <div class="row" style="gap:6px;flex-shrink:0">
            ${g.myRole === 'admin' ? '<span class="badge badge-warning">★ Admin</span>' : '<span class="badge badge-muted">Miembro</span>'}
            ${g.id === agId ? '<span class="badge badge-success">Activo ✓</span>' : ''}
          </div>
        </button>
      `).join('')}
    </div>

    <div class="grid-2">
      <button type="button" class="btn btn-primary" onclick="openCreateGroupModal()">+ Crear nuevo grupo</button>
      <button type="button" class="btn btn-outline" onclick="openJoinGroupModal()">🎟️ Unirme con código</button>
    </div>

    ${ag ? `
      <div class="group-modal-footer">
        <span class="text-xs muted truncate">Grupo activo: <strong>${escapeHtml(ag.name)}</strong></span>
        <div class="row" style="gap:6px">
          <button type="button" class="btn btn-outline btn-sm" onclick="confirmLeaveGroup('${ag.id}')">🚪 Salir</button>
          ${isAdmin() ? `<button type="button" class="btn btn-outline-danger btn-sm" onclick="confirmDeleteGroup('${ag.id}')">🗑️ Eliminar</button>` : ''}
        </div>
      </div>
    ` : ''}
  `, true);
}

function confirmLeaveGroup(gid) {
  const g = (state.groups || []).find(x => x.id === gid) || state.activeGroup;
  if (!g) return;
  openModal(`
    <div class="row between"><h2>Salir del grupo</h2><button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">✕</button></div>
    <p class="text-sm">¿Seguro que quieres salir de <strong>${escapeHtml(g.name)}</strong>?</p>
    <p class="text-xs muted">Dejarás de ver sus canchas y torneos (si luego quieres volver, solo necesitas el código de invitación). Si eres el único Administrador, primero nombra a otro Admin o elimina el grupo.</p>
    <div class="row" style="justify-content:flex-end">
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Cancelar</button>
      <button type="button" class="btn btn-danger btn-sm" onclick="executeLeaveGroup('${g.id}')">Sí, salir del grupo</button>
    </div>
  `, true);
}

async function executeLeaveGroup(gid) {
  const g = (state.groups || []).find(x => x.id === gid) || state.activeGroup;
  if (!g) return;
  if (window.PadelCloud?.isEnabled() && window.PadelCloud?.isMultiGroupEnabled()) {
    try {
      await window.PadelCloud.leaveGroup(g.id);
      ui.selectedTournamentId = null;
      ui.selectedRound = null;
      closeModal();
      showToast(`Saliste de "${g.name}".`, 'info');
      renderAll();
    } catch (err) { showToast(err.message || 'No se pudo salir del grupo.', 'error'); }
    return;
  }
  if (!localGroupsStore || localGroupsStore.groups.length <= 1) {
    return showToast('En modo local demo debe quedar al menos 1 grupo. Crea otro primero o elimínalo desde Supabase.', 'info');
  }
  localGroupsStore.groups = localGroupsStore.groups.filter(x => x.id !== g.id);
  localGroupsStore.activeGroupId = localGroupsStore.groups[0].id;
  localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(localGroupsStore));
  state = projectLocalActiveGroup(localGroupsStore);
  ui.selectedTournamentId = state.tournaments[0]?.id || null;
  ui.selectedRound = state.tournaments[0] ? getDefaultRoundIndex(state.tournaments[0]) : 1;
  closeModal();
  showToast(`Saliste de "${g.name}".`, 'info');
  renderAll();
}

function confirmDeleteGroup(gid) {
  if (!isAdmin()) return showToast('Solo un Administrador del grupo puede eliminarlo.', 'error');
  const g = (state.groups || []).find(x => x.id === gid) || state.activeGroup;
  if (!g) return;
  openModal(`
    <div class="row between"><h2>Eliminar grupo permanentemente</h2><button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">✕</button></div>
    <p class="text-sm">¿Eliminar <strong>${escapeHtml(g.name)}</strong> para todos los miembros?</p>
    <p class="text-xs muted">Esta acción borra todos los torneos, marcadores y ranking de este grupo y <strong>no se puede deshacer</strong>. Las cuentas personales de los jugadores no se borran.</p>
    <div class="row" style="justify-content:flex-end">
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Cancelar</button>
      <button type="button" class="btn btn-danger btn-sm" onclick="executeDeleteGroup('${g.id}')">🗑️ Eliminar definitivamente</button>
    </div>
  `, true);
}

async function executeDeleteGroup(gid) {
  if (!isAdmin()) return;
  const g = (state.groups || []).find(x => x.id === gid) || state.activeGroup;
  if (!g) return;
  if (window.PadelCloud?.isEnabled() && window.PadelCloud?.isMultiGroupEnabled()) {
    try {
      await window.PadelCloud.deleteGroup(g.id);
      ui.selectedTournamentId = null;
      ui.selectedRound = null;
      closeModal();
      showToast(`Grupo "${g.name}" eliminado.`, 'info');
      renderAll();
    } catch (err) {
      const msg = String(err?.message || '');
      if (msg.toLowerCase().includes('delete_group') || msg.toLowerCase().includes('function')) {
        showToast('Ejecuta la función delete_group en Supabase SQL Editor para activar el borrado de grupos.', 'error');
      } else {
        showToast(msg || 'No se pudo eliminar el grupo.', 'error');
      }
    }
    return;
  }
  if (!localGroupsStore) return;
  localGroupsStore.groups = localGroupsStore.groups.filter(x => x.id !== g.id);
  if (!localGroupsStore.groups.length) {
    localGroupsStore = buildLocalStoreFromSingleState(generateSeedState());
  }
  localGroupsStore.activeGroupId = localGroupsStore.groups[0].id;
  localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(localGroupsStore));
  state = projectLocalActiveGroup(localGroupsStore);
  ui.selectedTournamentId = state.tournaments[0]?.id || null;
  ui.selectedRound = state.tournaments[0] ? getDefaultRoundIndex(state.tournaments[0]) : 1;
  closeModal();
  showToast(`Grupo "${g.name}" eliminado.`, 'info');
  renderAll();
}

async function switchGroup(gid) {
  if (!gid) return;
  ui.inlineScore = null;
  ui.selectedTournamentId = null;
  ui.selectedRound = null;
  ui.highlightPlayerId = null;
  if (window.PadelCloud?.isEnabled() && window.PadelCloud?.isMultiGroupEnabled()) {
    try {
      await window.PadelCloud.setActiveGroup(gid);
      closeModal();
      showToast(`Cambiaste a "${state.activeGroup?.name || 'grupo'}".`, 'success');
    } catch (err) { showToast(err.message || 'No se pudo cambiar de grupo.', 'error'); }
    return;
  }
  if (localGroupsStore && localGroupsStore.groups.some(g => g.id === gid)) {
    localGroupsStore.activeGroupId = gid;
    localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(localGroupsStore));
    state = projectLocalActiveGroup(localGroupsStore);
    const cur = state.tournaments.find(t => t.status === 'active') || state.tournaments[0];
    ui.selectedTournamentId = cur?.id || null;
    ui.selectedRound = cur ? getDefaultRoundIndex(cur) : 1;
    closeModal();
    showToast(`Cambiaste a "${state.activeGroup?.name || 'grupo'}".`, 'success');
    renderAll();
  }
}

function openCreateGroupModal() {
  if (window.PadelCloud?.isEnabled() && !isLoggedIn()) {
    openAuthModal('signup');
    return showToast('Inicia sesión o crea tu cuenta para crear un grupo.', 'info');
  }
  openModal(`
    <div class="row between">
      <div>
        <h2>Crear nuevo grupo</h2>
        <div class="text-xs muted">Serás el Administrador de este grupo</div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">✕</button>
    </div>
    <form onsubmit="submitCreateGroup(event)" class="stack">
      <label class="field">Nombre del grupo o viaje
        <input id="ng-name" class="input" required autofocus maxlength="60" placeholder="Ej: Los Jueves · Caracas, Viaje Margarita..." />
      </label>
      <div class="callout text-xs">
        <span>✨ Ideal para separar tu club de siempre de torneos de viaje o grupos de oficina. Podrás agregar invitados rápidos sin cuenta o mandar link por WhatsApp.</span>
      </div>
      <div class="row" style="justify-content:flex-end">
        <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Cancelar</button>
        <button type="submit" class="btn btn-primary btn-sm">Crear grupo</button>
      </div>
    </form>
  `, true);
}

async function submitCreateGroup(e) {
  e.preventDefault();
  const name = (document.getElementById('ng-name')?.value || '').trim();
  if (name.length < 2) return showToast('Escribe un nombre válido para el grupo.', 'error');

  if (window.PadelCloud?.isEnabled() && window.PadelCloud?.isMultiGroupEnabled()) {
    try {
      const created = await window.PadelCloud.createGroup(name);
      ui.selectedTournamentId = null;
      ui.selectedRound = null;
      ui.tab = 'canchas';
      closeModal();
      showToast(`🏟️ Grupo "${created?.name || name}" creado. ¡Eres Admin!`, 'success');
      renderAll();
    } catch (err) { showToast(err.message || 'No se pudo crear el grupo.', 'error'); }
    return;
  }

  // Modo local multi-grupo
  if (!localGroupsStore) localGroupsStore = buildLocalStoreFromSingleState(state);
  const newGid = 'g_' + Date.now();
  const myProfile = ui.auth.playerId ? getPlayer(ui.auth.playerId) : state.players[0];
  const initialPlayers = myProfile ? [{ ...myProfile, isAdmin: true, groupRole: 'admin', isGuest: false, hasAccount: true }] : [];
  localGroupsStore.groups.push({
    id: newGid,
    name,
    inviteCode: generateLocalInviteCode(),
    myRole: 'admin',
    settings: {
      clubName: name,
      adminPin: state.settings?.adminPin || '1234',
      scoringMode: 'approval',
      courtTheme: 'sunset',
      defaultCourts: ['Cancha 1 · Central', 'Cancha 2 · Panorámica', 'Cancha 3 · Techada', 'Cancha 4 · Cristal']
    },
    players: initialPlayers,
    tournaments: []
  });
  localGroupsStore.activeGroupId = newGid;
  localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(localGroupsStore));
  state = projectLocalActiveGroup(localGroupsStore);
  ui.auth = { role: 'admin', playerId: initialPlayers[0]?.id || null, isLoggedIn: true };
  ui.selectedTournamentId = null;
  ui.selectedRound = 1;
  ui.tab = 'canchas';
  closeModal();
  showToast(`🏟️ Grupo "${name}" creado. Agrega invitados o crea tu torneo.`, 'success');
  renderAll();
}

function openJoinGroupModal(prefill = '') {
  const code = String(prefill || ui.pendingInviteCode || '').trim().toUpperCase();
  openModal(`
    <div class="row between">
      <div>
        <h2>Unirme a un grupo</h2>
        <div class="text-xs muted">Ingresa el código de 6 letras/números</div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">✕</button>
    </div>
    <form onsubmit="submitJoinGroup(event)" class="stack">
      <label class="field">Código de invitación
        <input id="jg-code" class="input invite-code-input" required autofocus maxlength="12" value="${escapeAttr(code)}" placeholder="Ej: JUEV24" oninput="this.value=this.value.toUpperCase().replace(/[^A-Z0-9]/g,'')" />
      </label>
      <button type="submit" class="btn btn-primary btn-full">Unirme al grupo</button>
    </form>
  `, true);
}

async function submitJoinGroup(e) {
  e.preventDefault();
  const code = (document.getElementById('jg-code')?.value || '').trim().toUpperCase();
  if (code.length < 4) return showToast('Escribe un código de invitación válido.', 'error');

  if (window.PadelCloud?.isEnabled() && window.PadelCloud?.isMultiGroupEnabled()) {
    if (!isLoggedIn()) {
      setPendingInviteCode(code);
      try { ui.pendingInvitePreview = await window.PadelCloud.getGroupPreviewByCode(code); } catch {}
      openAuthModal('signup');
      showToast('Crea tu cuenta o inicia sesión para entrar al grupo.', 'info');
      return;
    }
    try {
      const joined = await window.PadelCloud.joinGroupByCode(code);
      clearPendingInvite();
      ui.selectedTournamentId = null;
      ui.selectedRound = null;
      ui.tab = 'canchas';
      closeModal();
      showToast(`¡Te uniste a "${joined?.name || 'el grupo'}"!`, 'success');
      renderAll();
    } catch (err) { showToast(err.message || 'Código inválido.', 'error'); }
    return;
  }

  // Modo local: buscar por código entre grupos existentes
  const found = (localGroupsStore?.groups || []).find(g => (g.inviteCode || '').toUpperCase() === code);
  if (!found) return showToast('Código no encontrado en este dispositivo (prueba con JUEV24).', 'error');
  clearPendingInvite();
  await switchGroup(found.id);
}

async function joinPendingInviteNow() {
  if (!ui.pendingInviteCode) return;
  if (window.PadelCloud?.isEnabled() && window.PadelCloud?.isMultiGroupEnabled()) {
    if (!isLoggedIn()) { openAuthModal('signup'); return; }
    try {
      const joined = await window.PadelCloud.joinGroupByCode(ui.pendingInviteCode);
      clearPendingInvite();
      closeModal();
      showToast(`¡Te uniste a "${joined?.name || 'el grupo'}"!`, 'success');
      renderAll();
    } catch (err) { showToast(err.message || 'No se pudo unir al grupo.', 'error'); }
  }
}

function openInviteWelcomeModal(preview) {
  if (!preview) return;
  openModal(`
    <div class="row between"><h2>Invitación a grupo</h2><button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">✕</button></div>
    <div class="invite-code-box">
      <div class="text-xs" style="opacity:0.85">TE INVITARON A UNIRTE A</div>
      <div style="font-size:20px;font-weight:900">${escapeHtml(preview.name)}</div>
      <div class="text-xs" style="opacity:0.85">${preview.memberCount || 0} jugadores · Código ${escapeHtml(preview.inviteCode || ui.pendingInviteCode || '')}</div>
    </div>
    <div class="grid-2">
      <button type="button" class="btn btn-outline" onclick="clearPendingInvite();closeModal()">Ahora no</button>
      <button type="button" class="btn btn-primary" onclick="joinPendingInviteNow()">Unirme al grupo</button>
    </div>
  `, true);
}

function confirmClaimGuest(guestPid) {
  const g = getPlayer(guestPid);
  if (!g) return;
  openModal(`
    <div class="row between"><h2>Reclamar perfil de invitado</h2><button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">✕</button></div>
    <p class="text-sm">¿Jugaste anteriormente en este grupo como <strong>${escapeHtml(g.name)}</strong>?</p>
    <p class="text-xs muted">Al confirmar, todos los partidos, puntos y títulos de <strong>${escapeHtml(g.name)}</strong> en este grupo se fusionarán con tu cuenta personal y el perfil de invitado desaparecerá.</p>
    <div class="row" style="justify-content:flex-end">
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Cancelar</button>
      <button type="button" class="btn btn-primary btn-sm" onclick="executeClaimGuest('${guestPid}')">Sí, soy yo · Fusionar</button>
    </div>
  `, true);
}

async function executeClaimGuest(guestPid) {
  const ag = getActiveGroup();
  if (!ag || !ui.auth.playerId || ui.auth.playerId === guestPid) return;

  if (window.PadelCloud?.isEnabled() && window.PadelCloud?.isMultiGroupEnabled()) {
    try {
      await window.PadelCloud.claimGuestProfile(ag.id, guestPid);
      closeModal();
      showToast('🎉 ¡Historial fusionado con tu cuenta!', 'success');
      renderAll();
    } catch (err) { showToast(err.message || 'No se pudo reclamar el perfil.', 'error'); }
    return;
  }

  // Modo local: fusionar referencias en el grupo activo
  const myPid = ui.auth.playerId;
  state.tournaments.forEach(t => {
    t.playerIds = [...new Set((t.playerIds || []).map(x => x === guestPid ? myPid : x))];
    if (t.createdBy === guestPid) t.createdBy = myPid;
    t.rounds.forEach(r => {
      r.restIds = [...new Set((r.restIds || []).map(x => x === guestPid ? myPid : x))];
      r.matches.forEach(m => {
        m.teamA = (m.teamA || []).map(x => x === guestPid ? myPid : x);
        m.teamB = (m.teamB || []).map(x => x === guestPid ? myPid : x);
      });
    });
  });
  state.players = state.players.filter(p => p.id !== guestPid);
  saveState();
  closeModal();
  showToast('🎉 ¡Historial fusionado con tu cuenta!', 'success');
  renderAll();
}

async function toggleMemberAdminRole(pid, nextRole) {
  if (!isAdmin()) return;
  const ag = getActiveGroup();
  if (window.PadelCloud?.isEnabled() && window.PadelCloud?.isMultiGroupEnabled()) {
    try {
      await window.PadelCloud.setGroupMemberRole(ag.id, pid, nextRole);
      showToast(nextRole === 'admin' ? '★ Nuevo Admin asignado en el grupo.' : 'Rol cambiado a Miembro.', 'success');
      renderAll();
    } catch (err) { showToast(err.message || 'No se pudo cambiar el rol.', 'error'); }
    return;
  }
  const p = getPlayer(pid);
  if (!p) return;
  if (nextRole === 'member' && state.players.filter(x => x.isAdmin).length <= 1) {
    return showToast('El grupo debe tener al menos un Administrador.', 'error');
  }
  p.isAdmin = nextRole === 'admin';
  p.groupRole = nextRole;
  saveState();
  showToast(nextRole === 'admin' ? '★ Nuevo Admin asignado.' : 'Rol cambiado a Miembro.', 'success');
  renderAll();
}

function confirmRemoveGroupMember(pid) {
  const p = getPlayer(pid);
  if (!p) return;
  openModal(`
    <h2>Quitar del grupo</h2>
    <p class="text-sm muted">¿Quitar a <strong>${escapeHtml(p.name)}</strong> de <strong>${escapeHtml(getActiveGroup()?.name || 'este grupo')}</strong>? Sus resultados históricos se conservarán en los torneos jugados.</p>
    <div class="row" style="justify-content:flex-end">
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Cancelar</button>
      <button type="button" class="btn btn-danger btn-sm" onclick="executeRemoveGroupMember('${pid}')">Quitar</button>
    </div>
  `, true);
}

async function executeRemoveGroupMember(pid) {
  const ag = getActiveGroup();
  if (window.PadelCloud?.isEnabled() && window.PadelCloud?.isMultiGroupEnabled()) {
    try {
      await window.PadelCloud.removeGroupMember(ag.id, pid);
      closeModal();
      showToast('Jugador quitado del grupo.', 'info');
      renderAll();
    } catch (err) { showToast(err.message || 'No se pudo quitar al jugador.', 'error'); }
    return;
  }
  state.players = state.players.filter(x => x.id !== pid);
  saveState();
  closeModal();
  showToast('Jugador quitado del grupo.', 'info');
  renderAll();
}

async function regenerateGroupInviteCode() {
  if (!isAdmin()) return;
  const ag = getActiveGroup();
  if (!ag) return;
  if (window.PadelCloud?.isEnabled() && window.PadelCloud?.isMultiGroupEnabled()) {
    try {
      const code = await window.PadelCloud.regenerateInviteCode(ag.id);
      showToast(`Nuevo código generado: ${code}`, 'success');
      renderAll();
    } catch (err) { showToast(err.message || 'No se pudo regenerar el código.', 'error'); }
    return;
  }
  const newCode = generateLocalInviteCode();
  ag.inviteCode = newCode;
  saveState();
  showToast(`Nuevo código generado: ${newCode}`, 'success');
  renderAll();
}

async function copyMigrationSql() {
  try {
    const res = await fetch('./supabase-groups-migration.sql?v=19');
    if (!res.ok) throw new Error('No se pudo cargar el archivo SQL');
    const sql = await res.text();
    await navigator.clipboard.writeText(sql);
    showToast('📋 SQL copiado. Pégalo en Supabase → SQL Editor → Run.', 'success');
  } catch (err) {
    showToast('Abre "Ver archivo SQL" y cópialo manualmente.', 'info');
  }
}

function openInlineScore(tId, rNum, mId) {
  const t = getTournament(tId), m = t?.rounds.find(r=>r.number===rNum)?.matches.find(x=>x.id===mId);
  if (!t || !m) return;
  if (ui.inlineScore && ui.inlineScore.mId === mId) return;
  const total = t.pointsPerMatch;
  const vA = m.scoreA ?? Math.floor(total / 2);
  const vB = m.scoreB ?? (total - vA);
  ui.inlineScore = { tId: t.id, rNum, mId: m.id, scoreA: vA, scoreB: vB };
  renderAll();
}
function openScoreModal(tId, rNum, mId) { openInlineScore(tId, rNum, mId); }
function closeInlineScore() {
  if (!ui.inlineScore) return;
  ui.inlineScore = null;
  renderAll();
}
function updateInlineScoreDOM(total, free) {
  const s = ui.inlineScore;
  if (!s) return;
  const aEl = document.getElementById('inline-score-a');
  const bEl = document.getElementById('inline-score-b');
  const tEl = document.getElementById('inline-score-total');
  if (aEl && String(aEl.value) !== String(s.scoreA)) aEl.value = s.scoreA;
  if (bEl && String(bEl.value) !== String(s.scoreB)) bEl.value = s.scoreB;
  if (tEl) tEl.textContent = free ? 'Marcador libre' : `${s.scoreA + s.scoreB} / ${total} pts`;
}
function syncInlineScore(side, rawVal) {
  const s = ui.inlineScore; if (!s) return;
  const t = getTournament(s.tId); if (!t) return;
  const total = t.pointsPerMatch, free = !!t.freeScore;
  let val = Math.max(0, parseInt(rawVal || '0', 10) || 0);
  if (side === 'A') {
    if (!free) { val = Math.min(total, val); s.scoreA = val; s.scoreB = total - val; }
    else { s.scoreA = val; }
  } else {
    if (!free) { val = Math.min(total, val); s.scoreB = val; s.scoreA = total - val; }
    else { s.scoreB = val; }
  }
  updateInlineScoreDOM(total, free);
}
function stepInlineScore(side, delta) {
  const s = ui.inlineScore; if (!s) return;
  const nextVal = Math.max(0, (side === 'A' ? s.scoreA : s.scoreB) + delta);
  syncInlineScore(side, nextVal);
}

function maybeAdvanceRoundAfterScore(tId, rNum) {
  const t = getTournament(tId);
  if (!t) return null;
  const rd = t.rounds.find(r => r.number === rNum);
  if (!rd || !rd.matches.length) return null;
  const allScored = rd.matches.every(m => m.scoreA !== null && m.scoreB !== null);
  const allConfirmed = rd.matches.every(m => m.status === 'confirmed');
  if (!allScored) return null;

  const nextRd = t.rounds.find(r => r.number === rNum + 1);
  if (nextRd) {
    ui.inlineScore = null;
    ui.selectedRound = nextRd.number;
    return `✅ Ronda ${rNum} completa · Pasando a Ronda ${nextRd.number}`;
  }
  if (t.format === 'americano' && allConfirmed) {
    recordTournamentFinishedAt(t.id, new Date().toISOString());
    if (!window.PadelCloud?.isEnabled()) saveState();
    const dur = getTournamentDurationInfo(t);
    return `🏁 ¡Última ronda completada! Duración: ${dur.hasKnownEnd ? dur.shortText : dur.clockText}`;
  }
  if (t.format === 'mexicano' && allConfirmed) {
    return `✅ Ronda ${rNum} completa · Genera la siguiente ronda o termina el torneo.`;
  }
  return null;
}

async function saveInlineScore() {
  const s = ui.inlineScore; if (!s) return;
  const { tId, rNum, mId } = s;
  const t = getTournament(tId), m = t?.rounds.find(r=>r.number===rNum)?.matches.find(x=>x.id===mId); if (!m) return;
  const perm = canScoreMatch(m, t); if (!perm.allowed) return;
  const aEl = document.getElementById('inline-score-a');
  const bEl = document.getElementById('inline-score-b');
  const scoreA = Math.max(0, parseInt(aEl ? aEl.value : s.scoreA, 10) || 0);
  const scoreB = Math.max(0, parseInt(bEl ? bEl.value : s.scoreB, 10) || 0);
  const status = perm.mode === 'pending' ? 'pending' : 'confirmed';
  if (window.PadelCloud?.isEnabled()) {
    try {
      await window.PadelCloud.updateMatch(m.id, { scoreA, scoreB, status });
      ui.inlineScore = null;
      await refreshCloudState();
      const autoMsg = maybeAdvanceRoundAfterScore(tId, rNum);
      showToast(autoMsg || (status==='pending'?'Enviado para aprobación.':'Marcador confirmado en vivo.'), 'success');
      renderAll();
    } catch (err) { showToast(err.message || 'Permiso denegado en servidor.', 'error'); }
    return;
  }
  m.scoreA = scoreA; m.scoreB = scoreB; m.status = status;
  m.submittedBy = isAdmin() ? 'admin' : ui.auth.playerId;
  m.updatedAt = new Date().toISOString();
  ui.inlineScore = null;
  const autoMsg = maybeAdvanceRoundAfterScore(tId, rNum);
  saveState(); showToast(autoMsg || (status==='pending'?'Enviado para aprobación.':'Marcador confirmado.'), 'success'); renderAll();
}
async function approveMatch(tId, mId, ok) {
  const t = getTournament(tId); if (!canManageActiveTournament(t)) return showToast('Solo el creador del torneo abierto o el Admin pueden aprobar.', 'error');
  let target = null, targetRoundNum = null;
  t?.rounds.forEach(r=>r.matches.forEach(m=>{ if (m.id===mId) { target = m; targetRoundNum = r.number; } }));
  if (!target) return;
  if (window.PadelCloud?.isEnabled()) {
    try {
      await window.PadelCloud.updateMatch(mId, ok ? { scoreA: target.scoreA, scoreB: target.scoreB, status: 'confirmed' } : { scoreA: null, scoreB: null, status: 'scheduled' });
      await refreshCloudState();
      const autoMsg = ok ? maybeAdvanceRoundAfterScore(tId, targetRoundNum) : null;
      showToast(autoMsg || (ok?'Resultado aprobado.':'Resultado rechazado.'), ok?'success':'info');
      renderAll();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }
  if (ok) { target.status='confirmed'; target.updatedAt = new Date().toISOString(); }
  else { target.scoreA=target.scoreB=null; target.status='scheduled'; target.submittedBy=null; target.updatedAt = null; }
  const autoMsg = ok ? maybeAdvanceRoundAfterScore(tId, targetRoundNum) : null;
  saveState(); showToast(autoMsg || (ok?'Resultado aprobado.':'Resultado rechazado.'), ok?'success':'info'); renderAll();
}
async function clearMatchScore(tId, mId) {
  const t = getTournament(tId); if (!canManageActiveTournament(t)) return showToast('No puedes borrar resultados de este torneo.', 'error');
  ui.inlineScore = null;
  if (window.PadelCloud?.isEnabled()) {
    try {
      await window.PadelCloud.updateMatch(mId, { scoreA: null, scoreB: null, status: 'scheduled' });
      if (t.status === 'active') clearTournamentFinishedAt(tId);
      await refreshCloudState(); closeModal(); showToast('Marcador borrado.', 'info');
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }
  t?.rounds.forEach(r=>r.matches.forEach(m=>{ if (m.id===mId) { m.scoreA=m.scoreB=null; m.status='scheduled'; m.submittedBy=null; m.updatedAt=null; } }));
  if (t.status === 'active') clearTournamentFinishedAt(tId);
  saveState(); closeModal(); showToast('Marcador borrado.', 'info'); renderAll();
}

function openPlayerModal(pid, edit = false) {
  const p = getPlayer(pid); if (!p) return;
  const { byId } = computeGlobalStats();
  const st = byId.get(pid) || { ptsPct:0, titles:0, played:0, wins:0, winRate:0, pointsFor:0, diff:0, recentForm:[], tournamentHistory:[], bestPartner:null, toughestRival:null };
  const editable = canEditProfile(pid);
  if (edit && editable) {
    ensureGlobalFileInputs();
    ui.photoUploadPlayerId = p.id;
    openModal(`
      <div class="row between"><h2>Editar perfil</h2><button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">✕</button></div>
      <div class="text-center stack" style="align-items:center;gap:8px">
        <label for="global-photo-input" id="edit-avatar-preview" style="cursor:pointer;display:inline-flex" onclick="preparePhotoPicker('${p.id}')" title="Toca para subir o cambiar foto">${renderAvatar(p,'avatar-2xl')}</label>
        <div class="row-wrap" style="justify-content:center">
          <label for="global-photo-input" class="btn btn-primary btn-sm" style="cursor:pointer" onclick="preparePhotoPicker('${p.id}')">
            📷 ${p.photo?'Cambiar foto':'Subir foto'}
          </label>
          ${p.photo?`<button type="button" class="btn btn-outline btn-sm" onclick="recropExistingPhoto('${p.id}')">✂️ Reencuadrar</button><button type="button" class="btn btn-outline btn-sm" onclick="removePlayerPhoto('${p.id}')">Quitar</button>`:''}
        </div>
      </div>
      <form onsubmit="savePlayerProfile(event,'${p.id}')" class="stack">
        <label class="field">Nombre<input id="ep-name" class="input" required value="${escapeAttr(p.name)}"/></label>
        <label class="field">Frase / Estilo<input id="ep-bio" class="input" value="${escapeAttr(p.bio||'')}" placeholder="Opcional"/></label>
        ${!window.PadelCloud?.isEnabled()?`<label class="field">PIN personal<input id="ep-pin" class="input" inputmode="numeric" value="${escapeAttr(p.pin||'')}"/></label>`:''}
        <div class="row between">${isAdmin()&&!p.isAdmin?`<button type="button" class="btn btn-outline-danger btn-sm" onclick="confirmDeletePlayer('${p.id}')">Eliminar jugador</button>`:'<span></span>'}<div class="row"><button type="button" class="btn btn-outline btn-sm" onclick="openPlayerModal('${p.id}',false)">Cancelar</button><button type="submit" class="btn btn-primary btn-sm">Guardar</button></div></div>
      </form>
    `);
    return;
  }
  const canClaim = isMultiGroupMode() && !!p.isGuest && isLoggedIn() && !!ui.auth.playerId && ui.auth.playerId !== p.id && !state?.isPublicSnapshot;
  const canManageMember = isMultiGroupMode() && isAdmin() && (!ui.auth.playerId || ui.auth.playerId !== p.id);
  openModal(`
    <div class="row between" style="align-items:flex-start"><div class="row" style="gap:12px">${renderAvatar(p,'avatar-xl')}<div><h2>${escapeHtml(p.name)} ${p.isAdmin?'★':''}</h2>${p.isGuest?'<span class="guest-badge" style="margin-top:4px">Invitado sin cuenta</span>':''}${p.bio?`<div class="text-xs muted" style="margin-top:4px">${escapeHtml(p.bio)}</div>`:''}</div></div><button class="btn btn-outline btn-sm" onclick="closeModal()">✕</button></div>
    <div class="grid-kpis text-center">
      <div class="card card-pad" style="padding:10px"><div class="font-bold text-primary tabular-nums">${st.played ? `${st.ptsPct.toFixed(1)}%` : '—'}</div><div class="text-xs muted">% Puntos</div></div>
      <div class="card card-pad" style="padding:10px"><div class="font-bold tabular-nums">${st.titles}🏆</div><div class="text-xs muted">Títulos</div></div>
      <div class="card card-pad" style="padding:10px"><div class="font-bold text-success tabular-nums">${st.winRate}%</div><div class="text-xs muted">Efect.</div></div>
      <div class="card card-pad" style="padding:10px"><div class="font-bold tabular-nums">${st.wins}G/${st.played}PJ</div><div class="text-xs muted">Partidos</div></div>
    </div>
    ${st.recentForm.length?`<div class="callout text-xs"><strong>Últimos partidos</strong><div class="row" style="gap:4px">${st.recentForm.map(f=>`<span class="form-pill form-${f}">${f}</span>`).join('')}</div></div>`:''}
    ${canClaim ? `
      <div class="callout callout-primary text-xs">
        <span>¿Este perfil de invitado eres tú?</span>
        <button class="btn btn-primary btn-sm" onclick="confirmClaimGuest('${p.id}')">🙋 Soy yo · Reclamar</button>
      </div>
    ` : ''}
    <div class="row-wrap between">
      <div class="row-wrap">
        ${canManageMember && !p.isGuest ? `<button class="btn btn-outline btn-sm" onclick="toggleMemberAdminRole('${p.id}','${p.isAdmin?'member':'admin'}');closeModal()">${p.isAdmin?'Quitar Admin':'★ Hacer Admin'}</button>` : ''}
        ${canManageMember ? `<button class="btn btn-outline-danger btn-sm" onclick="confirmRemoveGroupMember('${p.id}')">Quitar del grupo</button>` : ''}
      </div>
      ${editable?`<button class="btn btn-primary btn-sm" onclick="openPlayerModal('${p.id}',true)">📷 Editar perfil / foto</button>`:''}
    </div>
  `);
}

// --- INTERACTIVE CIRCULAR PHOTO CROPPER (Pan + Pinch + Zoom + Rotate) ---
let cropperState = null;

function ensureGlobalFileInputs() {
  if (typeof document === 'undefined' || !document.body) return {};
  let photoInput = document.getElementById('global-photo-input');
  if (!photoInput && document.createElement) {
    photoInput = document.createElement('input');
    photoInput.id = 'global-photo-input';
    photoInput.type = 'file';
    photoInput.accept = 'image/*';
    photoInput.className = 'sr-file-input';
    document.body.appendChild?.(photoInput);
  }
  if (photoInput && !photoInput._boundChange) {
    photoInput.addEventListener?.('change', e => {
      const pid = ui.photoUploadPlayerId || (isPlayerLogged() ? ui.auth.playerId : null);
      if (pid) handlePhotoUpload(e, pid);
    });
    photoInput._boundChange = true;
  }
  let jsonInput = document.getElementById('global-json-input');
  if (!jsonInput && document.createElement) {
    jsonInput = document.createElement('input');
    jsonInput.id = 'global-json-input';
    jsonInput.type = 'file';
    jsonInput.accept = '.json,application/json';
    jsonInput.className = 'sr-file-input';
    document.body.appendChild?.(jsonInput);
  }
  if (jsonInput && !jsonInput._boundChange) {
    jsonInput.addEventListener?.('change', e => importBackupJSON(e));
    jsonInput._boundChange = true;
  }
  return { photoInput, jsonInput };
}

function preparePhotoPicker(pid) {
  ui.photoUploadPlayerId = pid;
  ensureGlobalFileInputs();
}

function revokeCropObjectUrl() {
  if (cropperState?.objectUrl) {
    try { URL.revokeObjectURL(cropperState.objectUrl); } catch {}
    cropperState.objectUrl = null;
  }
}

function loadImageFromSrc(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) img.crossOrigin = 'anonymous';
    img.onerror = () => rej(new Error('No se pudo abrir esta imagen. Prueba con JPG o PNG.'));
    img.onload = () => res(img);
    img.src = src;
  });
}

function normalizeImageForCropper(img, maxDim = 1600) {
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (!w || !h || Math.max(w, h) <= maxDim || typeof document === 'undefined' || !document.createElement) {
    return img;
  }
  try {
    const scale = maxDim / Math.max(w, h);
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w * scale));
    cv.height = Math.max(1, Math.round(h * scale));
    const ctx = cv.getContext?.('2d');
    if (!ctx) return img;
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    return cv;
  } catch {
    return img;
  }
}

async function handlePhotoUpload(e, pid) {
  const targetPid = pid || ui.photoUploadPlayerId;
  const input = e?.target;
  const f = input?.files?.[0];
  if (!f || !targetPid) return;
  if (input) { try { input.value = ''; } catch {} }
  let objUrl = null;
  try {
    if (typeof URL !== 'undefined' && URL.createObjectURL) {
      objUrl = URL.createObjectURL(f);
      const rawImg = await loadImageFromSrc(objUrl);
      const normImg = normalizeImageForCropper(rawImg, 1600);
      if (normImg !== rawImg) {
        try { URL.revokeObjectURL(objUrl); } catch {}
        objUrl = null;
      }
      openPhotoCropperModal(targetPid, normImg, objUrl);
      return;
    }
  } catch {
    if (objUrl) { try { URL.revokeObjectURL(objUrl); } catch {} objUrl = null; }
  }
  const reader = new FileReader();
  reader.onerror = () => showToast('No se pudo leer el archivo.', 'error');
  reader.onload = async ev => {
    try {
      const rawImg = await loadImageFromSrc(ev.target.result);
      openPhotoCropperModal(targetPid, normalizeImageForCropper(rawImg, 1600), null);
    } catch (err) { showToast(err.message || 'Error abriendo la imagen.', 'error'); }
  };
  reader.readAsDataURL(f);
}

async function recropExistingPhoto(pid) {
  const p = getPlayer(pid);
  if (!p?.photo) return;
  try {
    const img = await loadImageFromSrc(p.photo);
    openPhotoCropperModal(pid, img, null);
  } catch (err) { showToast(err.message, 'error'); }
}

function clampCropOffsets(cs) {
  const rotSwapped = Math.abs(cs.rotation % 180) === 90;
  const effW = rotSwapped ? cs.img.height : cs.img.width;
  const effH = rotSwapped ? cs.img.width : cs.img.height;
  const baseScale = cs.stageSize / Math.min(effW, effH);
  const dw = effW * baseScale * cs.zoom;
  const dh = effH * baseScale * cs.zoom;
  const maxX = Math.max(0, (dw - cs.stageSize) / 2);
  const maxY = Math.max(0, (dh - cs.stageSize) / 2);
  cs.offsetX = Math.max(-maxX, Math.min(maxX, cs.offsetX));
  cs.offsetY = Math.max(-maxY, Math.min(maxY, cs.offsetY));
  return { baseScale, effW, effH, dw, dh };
}

function drawCropperCanvas() {
  const cs = cropperState;
  const canvas = document.getElementById('crop-canvas');
  if (!cs || !canvas) return;
  const dpr = 2;
  const S = cs.stageSize;
  if (canvas.width !== S * dpr) { canvas.width = S * dpr; canvas.height = S * dpr; }
  const ctx = canvas.getContext('2d');
  const { baseScale } = clampCropOffsets(cs);

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, S, S);

  // Draw transformed image
  ctx.save();
  ctx.translate(S / 2 + cs.offsetX, S / 2 + cs.offsetY);
  ctx.rotate((cs.rotation * Math.PI) / 180);
  const scale = baseScale * cs.zoom;
  ctx.drawImage(cs.img, (-cs.img.width * scale) / 2, (-cs.img.height * scale) / 2, cs.img.width * scale, cs.img.height * scale);
  ctx.restore();

  // Dark mask outside circle
  const r = S / 2 - 4;
  ctx.save();
  ctx.fillStyle = 'rgba(11, 18, 32, 0.58)';
  ctx.beginPath();
  ctx.rect(0, 0, S, S);
  ctx.arc(S / 2, S / 2, r, 0, Math.PI * 2, true);
  ctx.fill();
  ctx.restore();

  // Subtle rule-of-thirds guides while dragging/zooming
  if (cs.activeGesture) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1;
    [S / 3, (2 * S) / 3].forEach(pos => {
      ctx.beginPath(); ctx.moveTo(pos, 0); ctx.lineTo(pos, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, pos); ctx.lineTo(S, pos); ctx.stroke();
    });
    ctx.restore();
  }

  // Crisp circular border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const slider = document.getElementById('crop-zoom-range');
  const label = document.getElementById('crop-zoom-val');
  if (slider) slider.value = cs.zoom.toFixed(2);
  if (label) label.textContent = `${cs.zoom.toFixed(1)}×`;
}

function setCropZoom(val) {
  if (!cropperState) return;
  cropperState.zoom = Math.max(1, Math.min(3.5, Number(val) || 1));
  drawCropperCanvas();
}
function stepCropZoom(delta) {
  if (!cropperState) return;
  setCropZoom(Math.round((cropperState.zoom + delta) * 20) / 20);
}
function rotateCropImage() {
  if (!cropperState) return;
  cropperState.rotation = (cropperState.rotation + 90) % 360;
  drawCropperCanvas();
}
function resetCropImage() {
  if (!cropperState) return;
  cropperState.zoom = 1;
  cropperState.offsetX = 0;
  cropperState.offsetY = 0;
  cropperState.rotation = 0;
  drawCropperCanvas();
}

function bindCropperInteractions() {
  const stage = document.getElementById('crop-stage');
  if (!stage || !cropperState) return;
  const pointers = new Map();
  let dragStart = null;
  let pinchStart = null;

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  stage.addEventListener('pointerdown', e => {
    e.preventDefault();
    stage.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    cropperState.activeGesture = true;
    if (pointers.size === 1) {
      dragStart = { x: e.clientX, y: e.clientY, ox: cropperState.offsetX, oy: cropperState.offsetY };
      pinchStart = null;
    } else if (pointers.size === 2) {
      const [p1, p2] = [...pointers.values()];
      pinchStart = { dist: Math.max(10, dist(p1, p2)), zoom: cropperState.zoom, mid: mid(p1, p2), ox: cropperState.offsetX, oy: cropperState.offsetY };
      dragStart = null;
    }
    drawCropperCanvas();
  });

  stage.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    e.preventDefault();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1 && dragStart) {
      cropperState.offsetX = dragStart.ox + (e.clientX - dragStart.x);
      cropperState.offsetY = dragStart.oy + (e.clientY - dragStart.y);
      drawCropperCanvas();
    } else if (pointers.size >= 2 && pinchStart) {
      const [p1, p2] = [...pointers.values()];
      const curDist = dist(p1, p2);
      const curMid = mid(p1, p2);
      const ratio = curDist / pinchStart.dist;
      cropperState.zoom = Math.max(1, Math.min(3.5, pinchStart.zoom * ratio));
      cropperState.offsetX = pinchStart.ox + (curMid.x - pinchStart.mid.x);
      cropperState.offsetY = pinchStart.oy + (curMid.y - pinchStart.mid.y);
      drawCropperCanvas();
    }
  });

  const endPointer = e => {
    pointers.delete(e.pointerId);
    if (pointers.size === 1) {
      const [rem] = [...pointers.values()];
      dragStart = { x: rem.x, y: rem.y, ox: cropperState.offsetX, oy: cropperState.offsetY };
      pinchStart = null;
    } else {
      dragStart = null;
      pinchStart = null;
      if (cropperState) cropperState.activeGesture = false;
    }
    drawCropperCanvas();
  };
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);

  stage.addEventListener('wheel', e => {
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.14 : -0.14;
    setCropZoom(cropperState.zoom + step);
  }, { passive: false });
}

function openPhotoCropperModal(pid, img, objectUrl = null) {
  revokeCropObjectUrl();
  cropperState = {
    playerId: pid,
    img,
    objectUrl,
    stageSize: 264,
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    activeGesture: false
  };
  openModal(`
    <div class="row between">
      <div>
        <h2>Encuadrar foto</h2>
        <div class="text-xs muted">Arrastra para centrar · pellizca o desliza para zoom</div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="cancelPhotoCrop('${pid}')">✕</button>
    </div>

    <div class="crop-wrap">
      <div id="crop-stage" class="crop-stage">
        <canvas id="crop-canvas"></canvas>
      </div>

      <div class="crop-controls">
        <div class="crop-zoom-row">
          <button type="button" class="stepper-btn" onclick="stepCropZoom(-0.2)" aria-label="Alejar">−</button>
          <input id="crop-zoom-range" class="crop-range" type="range" min="1" max="3.5" step="0.05" value="1" oninput="setCropZoom(this.value)" aria-label="Zoom de foto" />
          <button type="button" class="stepper-btn" onclick="stepCropZoom(0.2)" aria-label="Acercar">+</button>
          <span id="crop-zoom-val" class="crop-zoom-val tabular-nums">1.0×</span>
        </div>

        <div class="crop-tools-row">
          <button type="button" class="btn btn-outline btn-sm" onclick="rotateCropImage()">↻ Girar 90°</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="resetCropImage()">↺ Centrar</button>
        </div>
      </div>

      <div class="row" style="width:100%">
        <button type="button" class="btn btn-outline flex-1" onclick="cancelPhotoCrop('${pid}')">Cancelar</button>
        <button type="button" class="btn btn-primary flex-1" onclick="confirmPhotoCrop()">Guardar foto</button>
      </div>
    </div>
  `, true);

  bindCropperInteractions();
  drawCropperCanvas();
}

function cancelPhotoCrop(pid) {
  revokeCropObjectUrl();
  cropperState = null;
  openPlayerModal(pid, true);
}

function renderCroppedPhotoDataURL(cs, outSize = 320) {
  const { baseScale } = clampCropOffsets(cs);
  const ratio = outSize / cs.stageSize;
  const cv = document.createElement('canvas');
  cv.width = outSize;
  cv.height = outSize;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, outSize, outSize);
  ctx.translate(outSize / 2 + cs.offsetX * ratio, outSize / 2 + cs.offsetY * ratio);
  ctx.rotate((cs.rotation * Math.PI) / 180);
  const scale = baseScale * cs.zoom * ratio;
  ctx.drawImage(cs.img, (-cs.img.width * scale) / 2, (-cs.img.height * scale) / 2, cs.img.width * scale, cs.img.height * scale);
  return cv.toDataURL('image/jpeg', 0.86);
}

async function confirmPhotoCrop() {
  const cs = cropperState;
  if (!cs) return;
  const pid = cs.playerId;
  const p = getPlayer(pid);
  if (!p) return;
  try {
    const dataUrl = renderCroppedPhotoDataURL(cs, 320);
    p.photo = dataUrl;
    if (window.PadelCloud?.isEnabled()) {
      await window.PadelCloud.updateProfile(pid, p);
      await refreshCloudState();
    } else {
      saveState();
    }
    revokeCropObjectUrl();
    cropperState = null;
    showToast('Foto de perfil guardada.', 'success');
    openPlayerModal(pid, true);
    renderAll();
  } catch (err) {
    showToast(err.message || 'Error guardando la foto.', 'error');
  }
}

async function removePlayerPhoto(pid) {
  const p = getPlayer(pid); if (!p) return;
  p.photo = null;
  if (window.PadelCloud?.isEnabled()) { try { await window.PadelCloud.updateProfile(pid, p); } catch (err) { showToast(err.message, 'error'); } }
  else saveState();
  openPlayerModal(pid, true); renderAll();
}
async function savePlayerProfile(e, pid) {
  e.preventDefault(); if (!canEditProfile(pid)) return;
  const p = getPlayer(pid);
  p.name = document.getElementById('ep-name').value.trim();
  p.nickname = '';
  p.side = p.side || 'Indiferente';
  p.hand = p.hand || 'Diestro';
  p.bio = document.getElementById('ep-bio').value.trim();
  const pinEl = document.getElementById('ep-pin'); if (pinEl) p.pin = pinEl.value.trim();
  if (window.PadelCloud?.isEnabled()) {
    try { await window.PadelCloud.updateProfile(pid, p); await refreshCloudState(); showToast('Perfil guardado.', 'success'); openPlayerModal(pid, false); }
    catch (err) { showToast(err.message, 'error'); }
    return;
  }
  saveState(); showToast('Perfil guardado.', 'success'); openPlayerModal(pid, false); renderAll();
}

function openAddPlayerModal() {
  if (!canAddGuest()) return;
  const mg = isMultiGroupMode();
  openModal(`
    <div class="row between">
      <div>
        <h2>${mg ? 'Agregar invitado rápido' : 'Agregar jugador'}</h2>
        ${mg ? '<div class="text-xs muted">Solo escribe su nombre · luego podrá reclamar este perfil si crea cuenta</div>' : ''}
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">✕</button>
    </div>
    <form onsubmit="submitNewPlayer(event)" class="stack">
      <label class="field">Nombre completo<input id="np-name" class="input" required autofocus placeholder="Ej: Juan Pérez"/></label>
      ${!window.PadelCloud?.isEnabled() && !mg?`<label class="field">PIN personal (opcional)<input id="np-pin" class="input" inputmode="numeric" placeholder="Ej: 1234"/></label>`:''}
      <button class="btn btn-primary btn-full" type="submit">${mg ? 'Agregar invitado' : 'Agregar'}</button>
    </form>
  `, true);
}
async function submitNewPlayer(e) {
  e.preventDefault(); if (!canAddGuest()) return;
  const name = (document.getElementById('np-name')?.value || '').trim();
  if (name.length < 2) return showToast('Escribe un nombre válido.', 'error');
  const mg = isMultiGroupMode();
  const newP = {
    id: 'p'+Date.now(), name, nickname: '',
    side: 'Indiferente', hand: 'Diestro', pin: document.getElementById('np-pin')?.value?.trim() || '',
    isAdmin: false, groupRole: 'member', isGuest: mg, hasAccount: !mg,
    colorIdx: state.players.length % AVATAR_PALETTES.length, photo: null, bio: '', joinedAt: new Date().toISOString().slice(0,10)
  };
  if (window.PadelCloud?.isEnabled()) {
    try {
      if (window.PadelCloud.isMultiGroupEnabled()) {
        await window.PadelCloud.createGuestPlayer(getActiveGroup()?.id, name);
      } else {
        await window.PadelCloud.addProfile(newP);
        await refreshCloudState();
      }
      closeModal(); showToast(mg ? `Invitado "${name}" agregado al grupo.` : 'Jugador agregado.', 'success');
      renderAll();
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }
  state.players.push(newP);
  saveState(); closeModal(); showToast(mg ? `Invitado "${name}" agregado al grupo.` : 'Jugador agregado.', 'success'); renderAll();
}

async function quickAddGuestInTournament() {
  if (!canAddGuest() || !ui.ntDraft) return;
  syncNTName();
  const inp = document.getElementById('nt-quick-guest');
  const name = (inp?.value || '').trim();
  if (name.length < 2) return showToast('Escribe el nombre del invitado.', 'error');

  let addedId = null;
  if (window.PadelCloud?.isEnabled() && window.PadelCloud?.isMultiGroupEnabled()) {
    try {
      const created = await window.PadelCloud.createGuestPlayer(getActiveGroup()?.id, name);
      addedId = created?.id || null;
    } catch (err) { return showToast(err.message || 'No se pudo agregar invitado.', 'error'); }
  } else if (window.PadelCloud?.isEnabled()) {
    try {
      const newP = { name, nickname: '', side: 'Indiferente', hand: 'Diestro', bio: '', colorIdx: state.players.length % AVATAR_PALETTES.length };
      await window.PadelCloud.addProfile(newP);
      await refreshCloudState();
      addedId = state.players.find(p => p.name.toLowerCase() === name.toLowerCase())?.id || null;
    } catch (err) { return showToast(err.message || 'No se pudo agregar jugador.', 'error'); }
  } else {
    const newP = {
      id: 'p' + Date.now() + Math.floor(Math.random() * 100),
      name, nickname: '', side: 'Indiferente', hand: 'Diestro', pin: '',
      isAdmin: false, groupRole: 'member', isGuest: true, hasAccount: false,
      colorIdx: state.players.length % AVATAR_PALETTES.length, photo: null, bio: '', joinedAt: new Date().toISOString().slice(0, 10)
    };
    state.players.push(newP);
    saveState();
    addedId = newP.id;
  }

  if (addedId && !ui.ntDraft.playerIds.includes(addedId)) {
    ui.ntDraft.playerIds.push(addedId);
    const maxC = Math.max(1, Math.min(8, Math.floor(ui.ntDraft.playerIds.length / 4) || 1));
    if (ui.ntDraft.courts < maxC && ui.ntDraft.playerIds.length % 4 === 0 && maxC <= 2) ui.ntDraft.courts = maxC;
    if (ui.ntDraft.playerIds.length >= 4 && ui.ntDraft.rounds < 3) ui.ntDraft.rounds = ui.ntDraft.playerIds.length - 1;
  }
  showToast(`Invitado "${name}" agregado y seleccionado.`, 'success');
  renderCreateTournamentModal();
  const nextInp = document.getElementById('nt-quick-guest');
  if (nextInp) nextInp.focus();
}
function confirmDeletePlayer(pid) {
  const p = getPlayer(pid);
  openModal(`<h2>Eliminar jugador</h2><p class="text-sm muted">¿Eliminar a <strong>${escapeHtml(p?.name)}</strong>?</p><div class="row" style="justify-content:flex-end"><button class="btn btn-outline btn-sm" onclick="closeModal()">Cancelar</button><button class="btn btn-danger btn-sm" onclick="deletePlayer('${pid}')">Eliminar</button></div>`, true);
}
async function deletePlayer(pid) {
  if (!isAdmin()) return;
  if (window.PadelCloud?.isEnabled()) {
    try { await window.PadelCloud.deleteProfile(pid); await refreshCloudState(); closeModal(); showToast('Jugador eliminado.', 'info'); }
    catch (err) { showToast(err.message, 'error'); }
    return;
  }
  state.players = state.players.filter(p=>p.id!==pid); saveState(); closeModal(); showToast('Jugador eliminado.', 'info'); renderAll();
}

function getOffsetISODate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function getRecentVenues() {
  const seen = new Set();
  const out = [];
  (state?.tournaments || []).forEach(t => {
    const loc = (t.location || '').trim();
    if (loc && !seen.has(loc.toLowerCase())) {
      seen.add(loc.toLowerCase());
      out.push(loc);
    }
  });
  return out.slice(0, 5);
}

const COURT_QUICK_TAGS = ['Techada', 'Abierta', 'Central', 'Cristal', 'Panorámica'];

function applyCourtQuickTag(currentName, idx, tag) {
  const fallback = `Cancha ${idx + 1}`;
  const raw = String(currentName || '').trim() || fallback;
  const parts = raw.split('·').map(s => s.trim()).filter(Boolean);
  const base = parts[0] || fallback;
  const currentTag = parts[1] || '';
  if (currentTag.toLowerCase() === tag.toLowerCase()) return base;
  return `${base} · ${tag}`;
}

function getDefaultCourtNames(count, preferred = []) {
  const defaults = state?.settings?.defaultCourts || [];
  return Array.from({ length: Math.max(1, count) }, (_, i) => {
    const p = (preferred[i] || '').trim();
    if (p) return p;
    const d = (defaults[i] || '').trim();
    return d || `Cancha ${i + 1}`;
  });
}

function openCreateTournamentModal() {
  if (!canCreateTournament()) { openAuthModal('player'); return showToast('Inicia sesión como Jugador o Admin para crear un torneo.', 'info'); }
  const allIds = state.players.map(p => p.id);
  const autoCourts = Math.max(1, Math.min(2, Math.floor(allIds.length / 4) || 1));
  const autoRounds = allIds.length >= 4 ? Math.min(11, Math.max(3, allIds.length - 1)) : 7;
  const recentVenues = getRecentVenues();
  const lastCourtNames = state.tournaments[0]?.courtNames || [];
  ui.ntDraft = {
    name: `Americano #${state.tournaments.length + 1}`,
    location: recentVenues[0] || '',
    datePreset: 'today',
    date: getOffsetISODate(0),
    format: 'americano',
    points: 16,
    customPointsMode: false,
    courts: autoCourts,
    courtNames: getDefaultCourtNames(8, lastCourtNames),
    rounds: autoRounds,
    freeScore: false,
    playerIds: [...allIds]
  };
  renderCreateTournamentModal();
}

function syncNTName() {
  if (!ui.ntDraft) return;
  const el = document.getElementById('nt-name');
  if (el) ui.ntDraft.name = el.value;
  const locEl = document.getElementById('nt-location');
  if (locEl) ui.ntDraft.location = locEl.value;
  if (!Array.isArray(ui.ntDraft.courtNames)) ui.ntDraft.courtNames = getDefaultCourtNames(8);
  for (let i = 0; i < 8; i++) {
    const cEl = document.getElementById(`nt-court-name-${i}`);
    if (cEl) ui.ntDraft.courtNames[i] = cEl.value;
  }
}
function setNTCourtName(idx, val) {
  if (!ui.ntDraft) return;
  if (!Array.isArray(ui.ntDraft.courtNames)) ui.ntDraft.courtNames = getDefaultCourtNames(8);
  ui.ntDraft.courtNames[idx] = val;
}
function toggleNTCourtTag(idx, tag) {
  if (!ui.ntDraft) return;
  syncNTName();
  const next = applyCourtQuickTag(ui.ntDraft.courtNames[idx], idx, tag);
  ui.ntDraft.courtNames[idx] = next;
  const inp = document.getElementById(`nt-court-name-${idx}`);
  if (inp) inp.value = next;
  document.querySelectorAll(`[data-court-tag-idx="${idx}"]`).forEach(btn => {
    const t = btn.getAttribute('data-court-tag') || '';
    btn.classList.toggle('selected', next.toLowerCase().includes(t.toLowerCase()));
  });
}
function pickNTVenue(val) {
  if (!ui.ntDraft) return;
  ui.ntDraft.location = val;
  const locEl = document.getElementById('nt-location');
  if (locEl) locEl.value = val;
  document.querySelectorAll('.venue-chip').forEach(btn => {
    btn.classList.toggle('selected', btn.getAttribute('data-venue') === val);
  });
}
function setNTFormat(fmt) {
  syncNTName();
  ui.ntDraft.format = fmt;
  if (/^(Americano|Mexicano) #\d+$/.test(ui.ntDraft.name.trim())) {
    ui.ntDraft.name = `${fmt === 'mexicano' ? 'Mexicano' : 'Americano'} #${state.tournaments.length + 1}`;
  }
  renderCreateTournamentModal();
}
function setNTPoints(pts) {
  syncNTName();
  ui.ntDraft.points = pts;
  ui.ntDraft.customPointsMode = false;
  renderCreateTournamentModal();
}
function enableNTCustomPoints() {
  syncNTName();
  ui.ntDraft.customPointsMode = true;
  renderCreateTournamentModal();
  const inp = document.getElementById('nt-custom-points');
  if (inp) { inp.focus(); inp.select?.(); }
}
function updateNTPointsHintsOnly() {
  const d = ui.ntDraft;
  if (!d) return;
  const ch = document.getElementById('nt-changeover-hint');
  if (ch) ch.textContent = `Cambio de lado: pt ${Math.floor(d.points / 2)}`;
  const fh = document.getElementById('nt-free-hint');
  if (fh) fh.textContent = `No exige que ambos lados sumen exactamente ${d.points} pts`;
  const pv = document.getElementById('nt-custom-pill-val');
  if (pv) pv.textContent = String(d.points);
  const est = document.getElementById('nt-est-min');
  if (est) {
    const estMin = Math.round((d.format === 'mexicano' ? Math.max(5, d.rounds) : d.rounds) * (d.points * 0.45 + 2.5));
    est.textContent = `~${estMin} min`;
  }
}
function setNTCustomPoints(raw) {
  if (!ui.ntDraft) return;
  const n = parseInt(raw, 10);
  if (!isNaN(n)) {
    ui.ntDraft.points = Math.max(4, Math.min(99, n));
    ui.ntDraft.customPointsMode = true;
    updateNTPointsHintsOnly();
  }
}
function stepNTPoints(delta) {
  if (!ui.ntDraft) return;
  ui.ntDraft.points = Math.max(4, Math.min(99, (parseInt(ui.ntDraft.points, 10) || 24) + delta));
  ui.ntDraft.customPointsMode = true;
  const inp = document.getElementById('nt-custom-points');
  if (inp) inp.value = ui.ntDraft.points;
  updateNTPointsHintsOnly();
}
function setNTDatePreset(preset) {
  syncNTName();
  ui.ntDraft.datePreset = preset;
  if (preset === 'today') ui.ntDraft.date = getOffsetISODate(0);
  else if (preset === 'tomorrow') ui.ntDraft.date = getOffsetISODate(1);
  renderCreateTournamentModal();
}
function setNTCustomDate(val) { syncNTName(); ui.ntDraft.date = val; ui.ntDraft.datePreset = 'custom'; }
function stepNTCourts(delta) {
  syncNTName();
  const maxC = Math.max(1, Math.min(8, Math.floor(ui.ntDraft.playerIds.length / 4) || 1));
  ui.ntDraft.courts = Math.max(1, Math.min(maxC, ui.ntDraft.courts + delta));
  renderCreateTournamentModal();
}
function stepNTRounds(delta) {
  syncNTName();
  ui.ntDraft.rounds = Math.max(1, Math.min(15, ui.ntDraft.rounds + delta));
  renderCreateTournamentModal();
}
function applyOptimalRounds() {
  syncNTName();
  const n = ui.ntDraft.playerIds.length;
  if (n >= 4) ui.ntDraft.rounds = Math.min(15, n - 1);
  renderCreateTournamentModal();
}
function toggleNTFree() { syncNTName(); ui.ntDraft.freeScore = !ui.ntDraft.freeScore; renderCreateTournamentModal(); }
function toggleNTPlayer(pid) {
  syncNTName();
  const idx = ui.ntDraft.playerIds.indexOf(pid);
  if (idx >= 0) ui.ntDraft.playerIds.splice(idx, 1);
  else ui.ntDraft.playerIds.push(pid);
  const maxC = Math.max(1, Math.floor(ui.ntDraft.playerIds.length / 4) || 1);
  if (ui.ntDraft.courts > maxC) ui.ntDraft.courts = maxC;
  renderCreateTournamentModal();
}
function selectAllNTPlayers(all) {
  syncNTName();
  ui.ntDraft.playerIds = all ? state.players.map(p => p.id) : [];
  const maxC = Math.max(1, Math.floor(ui.ntDraft.playerIds.length / 4) || 1);
  ui.ntDraft.courts = Math.max(1, Math.min(ui.ntDraft.courts || 1, maxC));
  renderCreateTournamentModal();
}

function renderCreateTournamentModal() {
  const d = ui.ntDraft;
  if (!d) return;
  const count = d.playerIds.length;
  const maxCourts = Math.max(1, Math.min(8, Math.floor(count / 4) || 1));
  const activeCourts = Math.max(1, Math.min(d.courts, maxCourts));
  const resting = Math.max(0, count - activeCourts * 4);
  const isWhist = (count === 4 && activeCourts === 1) || (WHIST_STARTERS[count] && activeCourts === count / 4);
  const estMin = Math.round((d.format === 'mexicano' ? Math.max(5, d.rounds) : d.rounds) * (d.points * 0.45 + 2.5));
  const pointOptions = [
    { v: 12, tag: 'Rápido' },
    { v: 16, tag: 'Clásico' }
  ];
  const isCustomPoints = !!d.customPointsMode || !pointOptions.some(o => o.v === d.points);
  const recentVenues = getRecentVenues();

  openModal(`
    <div class="row between">
      <div>
        <h2>Nuevo torneo</h2>
        <div class="text-xs muted">Configura tocando las opciones visuales</div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">✕</button>
    </div>

    <form onsubmit="submitNewTournament(event)" class="stack" style="gap:14px">
      <!-- Nombre -->
      <div class="nt-section">
        <span class="nt-label">Nombre del torneo</span>
        <input id="nt-name" class="input" required value="${escapeAttr(d.name)}" oninput="ui.ntDraft.name=this.value" placeholder="Ej: Americano de los Jueves" />
      </div>

      <!-- Lugar / Club -->
      <div class="nt-section">
        <span class="nt-label">📍 Lugar donde jugamos</span>
        <input id="nt-location" class="input" value="${escapeAttr(d.location || '')}" oninput="ui.ntDraft.location=this.value" placeholder="Ej: Club Pádel Central, Canchas Norte..." />
        ${recentVenues.length ? `
          <div class="venue-chip-row">
            ${recentVenues.map(v => `<button type="button" class="venue-chip ${d.location===v?'selected':''}" data-venue="${escapeAttr(v)}" onclick="pickNTVenue(this.getAttribute('data-venue'))">📍 ${escapeHtml(v)}</button>`).join('')}
          </div>
        ` : ''}
      </div>

      <!-- Fecha con botones rápidos -->
      <div class="nt-section">
        <span class="nt-label">Fecha</span>
        <div class="pill-grid-3">
          <button type="button" class="pill-btn ${d.datePreset==='today'?'selected':''}" onclick="setNTDatePreset('today')">
            <span class="pill-btn-text">Hoy</span>
            <span class="pill-btn-sub">${formatDate(getOffsetISODate(0)).slice(0,6)}</span>
          </button>
          <button type="button" class="pill-btn ${d.datePreset==='tomorrow'?'selected':''}" onclick="setNTDatePreset('tomorrow')">
            <span class="pill-btn-text">Mañana</span>
            <span class="pill-btn-sub">${formatDate(getOffsetISODate(1)).slice(0,6)}</span>
          </button>
          <button type="button" class="pill-btn ${d.datePreset==='custom'?'selected':''}" onclick="setNTDatePreset('custom')">
            <span class="pill-btn-text">Otra fecha</span>
            <span class="pill-btn-sub">Calendario</span>
          </button>
        </div>
        ${d.datePreset === 'custom' ? `<input id="nt-date" class="input" type="date" value="${escapeAttr(d.date)}" onchange="setNTCustomDate(this.value)" />` : ''}
      </div>

      <!-- Modalidad (Tarjetas visuales) -->
      <div class="nt-section">
        <span class="nt-label">Modalidad</span>
        <div class="mode-grid">
          <button type="button" class="mode-card ${d.format==='americano'?'selected':''}" onclick="setNTFormat('americano')">
            <div class="mode-card-head">
              <span class="mode-icon">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
              </span>
              <span class="mode-check">✓</span>
            </div>
            <div class="mode-title">Americano</div>
            <div class="mode-desc">Todos con todos · rotación equilibrada</div>
          </button>
          <button type="button" class="mode-card ${d.format==='mexicano'?'selected':''}" onclick="setNTFormat('mexicano')">
            <div class="mode-card-head">
              <span class="mode-icon">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>
              </span>
              <span class="mode-check">✓</span>
            </div>
            <div class="mode-title">Mexicano</div>
            <div class="mode-desc">Empareja por ranking en cada ronda</div>
          </button>
        </div>
      </div>

      <!-- Puntos por partido (Presets + Personalizable) -->
      <div class="nt-section">
        <div class="nt-label-row">
          <span class="nt-label">Puntos por partido</span>
          <span id="nt-changeover-hint" class="text-xs muted">Cambio de lado: pt ${Math.floor(d.points/2)}</span>
        </div>
        <div class="pill-grid-3">
          ${pointOptions.map(o => `
            <button type="button" class="pill-btn ${!isCustomPoints && d.points===o.v?'selected':''}" onclick="setNTPoints(${o.v})">
              <span class="pill-btn-val tabular-nums">${o.v}</span>
              <span class="pill-btn-sub">${o.tag}</span>
            </button>
          `).join('')}
          <button type="button" class="pill-btn ${isCustomPoints?'selected':''}" onclick="enableNTCustomPoints()">
            <span id="nt-custom-pill-val" class="pill-btn-val tabular-nums">${isCustomPoints ? d.points : '✏️'}</span>
            <span class="pill-btn-sub">Personalizar</span>
          </button>
        </div>
        ${isCustomPoints ? `
          <div class="custom-points-bar">
            <div class="text-xs font-semibold">Puntos personalizados</div>
            <div class="row" style="gap:6px">
              <button type="button" class="stepper-btn" onclick="stepNTPoints(-1)" aria-label="Menos puntos">−</button>
              <input id="nt-custom-points" class="custom-points-input tabular-nums" type="number" inputmode="numeric" min="4" max="99" value="${d.points}" oninput="setNTCustomPoints(this.value)" />
              <button type="button" class="stepper-btn" onclick="stepNTPoints(1)" aria-label="Más puntos">+</button>
            </div>
          </div>
        ` : ''}
      </div>

      <!-- Canchas y Rondas (Steppers táctiles) -->
      <div class="stepper-grid">
        <div class="stepper-card">
          <span class="nt-label text-center">Canchas</span>
          <div class="stepper-controls">
            <button type="button" class="stepper-btn" ${activeCourts<=1?'disabled':''} onclick="stepNTCourts(-1)" aria-label="Menos canchas">−</button>
            <span class="stepper-val tabular-nums">${activeCourts}</span>
            <button type="button" class="stepper-btn" ${activeCourts>=maxCourts?'disabled':''} onclick="stepNTCourts(1)" aria-label="Más canchas">+</button>
          </div>
          <div class="stepper-hint">Máx. ${maxCourts} según jugadores</div>
        </div>

        <div class="stepper-card">
          <span class="nt-label text-center">Rondas</span>
          ${d.format === 'mexicano' ? `
            <div class="stepper-val" style="font-size:14px;padding:7px 0;color:var(--primary)">Dinámico</div>
            <div class="stepper-hint">Se genera ronda a ronda</div>
          ` : `
            <div class="stepper-controls">
              <button type="button" class="stepper-btn" ${d.rounds<=1?'disabled':''} onclick="stepNTRounds(-1)" aria-label="Menos rondas">−</button>
              <span class="stepper-val tabular-nums">${d.rounds}</span>
              <button type="button" class="stepper-btn" ${d.rounds>=15?'disabled':''} onclick="stepNTRounds(1)" aria-label="Más rondas">+</button>
            </div>
            <div class="stepper-hint">
              ${isWhist && d.rounds !== count - 1
                ? `<a href="#" onclick="event.preventDefault();applyOptimalRounds()">Usar óptimo (${count - 1})</a>`
                : isWhist ? 'Ciclo completo exacto ✓' : `Sugerido: ${Math.max(3, count - 1)}`}
            </div>
          `}
        </div>
      </div>

      <!-- Nombres de canchas (Personalizables + Chips rápidos) -->
      <div class="nt-section">
        <div class="nt-label-row">
          <span class="nt-label">🏟️ Nombre de las canchas</span>
          <span class="text-xs muted">Ej: Cancha 1 · Techada, Cancha 3 Abierta</span>
        </div>
        <div class="court-name-list">
          ${Array.from({ length: activeCourts }, (_, i) => {
            const curVal = (d.courtNames && d.courtNames[i]) || `Cancha ${i + 1}`;
            return `
              <div class="court-name-item">
                <div class="court-name-row">
                  <span class="court-num-pill tabular-nums">${i + 1}</span>
                  <input id="nt-court-name-${i}" class="input" style="padding:7px 10px;font-size:13px" value="${escapeAttr(curVal)}" oninput="setNTCourtName(${i}, this.value)" placeholder="Ej: Cancha ${i + 1} · Techada" />
                </div>
                <div class="court-tag-row">
                  ${COURT_QUICK_TAGS.map(tag => `<button type="button" class="court-tag-chip ${curVal.toLowerCase().includes(tag.toLowerCase())?'selected':''}" data-court-tag-idx="${i}" data-court-tag="${tag}" onclick="toggleNTCourtTag(${i}, '${tag}')">${tag}</button>`).join('')}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Switch Marcador Libre -->
      <button type="button" class="switch-row" onclick="toggleNTFree()">
        <div>
          <div class="text-sm font-semibold">Marcador libre</div>
          <div id="nt-free-hint" class="text-xs muted">No exige que ambos lados sumen exactamente ${d.points} pts</div>
        </div>
        <span class="switch-track ${d.freeScore?'on':''}"><span class="switch-thumb"></span></span>
      </button>

      <!-- Jugadores (Tarjetas con Avatar) -->
      <div class="nt-section">
        <div class="nt-label-row">
          <span class="nt-label">Jugadores (${count} seleccionados)</span>
          <div class="row" style="gap:6px">
            <button type="button" class="btn btn-outline btn-sm" onclick="selectAllNTPlayers(true)">Todos</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="selectAllNTPlayers(false)">Limpiar</button>
          </div>
        </div>
        ${canAddGuest() ? `
          <div class="quick-guest-row">
            <input id="nt-quick-guest" class="input" placeholder="¿Jugador nuevo? Escribe su nombre y toca +" onkeydown="if(event.key==='Enter'){event.preventDefault();quickAddGuestInTournament();}" />
            <button type="button" class="btn btn-outline btn-sm" onclick="quickAddGuestInTournament()">+ Invitado</button>
          </div>
        ` : ''}
        ${state.players.length === 0 ? `
          <div class="callout callout-warning text-xs">Aún no hay jugadores en este grupo. Escribe arriba el nombre de tus invitados rápidos para armar el torneo en segundos.</div>
        ` : `
          <div class="player-pick-grid">
            ${state.players.map(p => {
              const sel = d.playerIds.includes(p.id);
              return `
                <button type="button" class="player-pick-card ${sel?'selected':''}" onclick="toggleNTPlayer('${p.id}')">
                  ${renderAvatar(p, 'avatar-sm')}
                  <div class="min-w-0 flex-1">
                    <div class="text-xs font-bold truncate">${escapeHtml(p.name)}</div>
                    ${p.isGuest ? '<div style="font-size:9.5px;color:var(--warning);font-weight:700">Invitado</div>' : ''}
                  </div>
                  <span class="player-pick-check">✓</span>
                </button>
              `;
            }).join('')}
          </div>
        `}
      </div>

      <!-- Resumen en vivo -->
      <div class="nt-summary ${count < 4 ? 'warn' : ''}">
        ${count < 4
          ? `<span>⚠️ Selecciona al menos <strong>4 jugadores</strong> (faltan ${4 - count}).</span>`
          : `<span><strong>${count} jug.</strong> · <strong>${activeCourts} ${activeCourts===1?'cancha':'canchas'}</strong>${resting ? ` · ${resting} descansa(n)` : ''} · <span id="nt-est-min">~${estMin} min</span></span>
             ${d.format === 'americano' && isWhist ? `<span class="badge badge-success">Whist exacto ✓</span>` : `<span class="badge">${d.format === 'mexicano' ? 'Por ranking' : 'Rotación justa'}</span>`}`
        }
      </div>

      <button class="btn btn-primary btn-full" type="submit" ${count < 4 ? 'disabled style="opacity:0.5;cursor:not-allowed"' : ''}>
        Generar torneo y canchas
      </button>
    </form>
  `);
}

async function submitNewTournament(e) {
  e.preventDefault(); if (!canCreateTournament()) return showToast('Inicia sesión como Jugador o Admin para crear torneos.', 'error');
  syncNTName();
  const d = ui.ntDraft;
  if (!d) return;
  const ids = [...d.playerIds];
  if (ids.length < 4) return showToast('Selecciona al menos 4 jugadores.', 'error');
  const format = d.format;
  const pts = Math.max(4, Math.min(99, parseInt(d.points, 10) || 24));
  const cc = Math.max(1, Math.min(d.courts, Math.floor(ids.length / 4)));
  const tr = Math.max(1, Math.min(15, d.rounds));
  const cNames = Array.from({ length: cc }, (_, i) => {
    const custom = (d.courtNames && d.courtNames[i] || '').trim();
    return custom || state.settings.defaultCourts[i] || `Cancha ${i + 1}`;
  });
  const rounds = buildAmericanoSchedule(shuffle(ids), cc, format === 'mexicano' ? 1 : tr, cNames);
  const creatorId = isAdmin() ? (ui.auth.playerId || state.players.find(p => p.isAdmin)?.id || null) : ui.auth.playerId;
  const nt = {
    id: 't' + Date.now(),
    name: (d.name || '').trim() || `Americano #${state.tournaments.length + 1}`,
    location: (d.location || '').trim(),
    date: d.date || getOffsetISODate(0),
    format,
    status: 'active',
    pointsPerMatch: pts,
    freeScore: !!d.freeScore,
    courtsCount: cc,
    totalRounds: format === 'mexicano' ? 1 : tr,
    playerIds: ids,
    courtNames: cNames,
    rounds,
    createdBy: creatorId,
    createdAt: new Date().toISOString(),
    finishedAt: null,
    durationSec: null
  };
  if (window.PadelCloud?.isEnabled()) {
    try {
      const newId = await window.PadelCloud.createTournament(nt);
      ui.inlineScore = null;
      ui.selectedTournamentId = newId; ui.selectedRound = 1; ui.tab = 'canchas';
      await refreshCloudState(); closeModal(); showToast(`Torneo "${nt.name}" iniciado en vivo.`, 'success');
    } catch (err) { showToast(err.message, 'error'); }
    return;
  }
  state.tournaments.unshift(nt); ui.inlineScore = null; ui.selectedTournamentId = nt.id; ui.selectedRound = 1; ui.tab = 'canchas';
  saveState(); closeModal(); showToast(`Torneo "${nt.name}" iniciado.`, 'success'); renderAll();
}

function getNextRepeatedTournamentName(baseName) {
  const raw = String(baseName || '').trim() || 'Americano';
  const existing = new Set(state.tournaments.map(t => String(t.name || '').trim().toLowerCase()));
  const m = raw.match(/^(.*?)(\s*#?\s*)(\d+)$/);
  let prefix = raw;
  let sep = ' #';
  let num = 2;
  if (m) {
    const parsed = parseInt(m[3], 10);
    const looksLikeYear = !m[2].includes('#') && parsed >= 1900 && parsed <= 2100;
    if (!looksLikeYear && !isNaN(parsed)) {
      prefix = m[1].trimEnd();
      sep = m[2] || ' ';
      num = parsed + 1;
    }
  }
  let candidate = `${prefix}${sep}${num}`.trim();
  let guard = 0;
  while (existing.has(candidate.toLowerCase()) && guard < 500) {
    num += 1;
    candidate = `${prefix}${sep}${num}`.trim();
    guard += 1;
  }
  return candidate;
}

function openRepeatTournamentModal(tId) {
  if (!canCreateTournament()) return showToast('Inicia sesión como Jugador o Admin para repetir un torneo.', 'error');
  const src = getTournament(tId);
  if (!src) return;
  const validPlayerIds = (src.playerIds || []).filter(id => state.players.some(p => p.id === id));
  const suggestedName = getNextRepeatedTournamentName(src.name);
  if (validPlayerIds.length < 4) {
    showToast('Faltan jugadores del torneo original; ajusta la lista antes de iniciar.', 'error');
    openEditRepeatTournament(tId, suggestedName);
    return;
  }
  const pts = Math.max(4, Math.min(99, parseInt(src.pointsPerMatch, 10) || 24));
  const maxCourts = Math.max(1, Math.min(8, Math.floor(validPlayerIds.length / 4)));
  const courts = Math.max(1, Math.min(src.courtsCount || 1, maxCourts));
  const rounds = src.format === 'mexicano'
    ? 1
    : Math.max(1, Math.min(15, (src.rounds && src.rounds.length) || src.totalRounds || Math.min(15, validPlayerIds.length - 1)));
  const formatLabel = src.format === 'mexicano' ? 'Mexicano' : 'Americano';
  const courtLabels = Array.from({ length: courts }, (_, i) => (src.courtNames && src.courtNames[i]) || `Cancha ${i + 1}`);

  openModal(`
    <div class="row between">
      <div>
        <h2>🔁 Repetir torneo</h2>
        <div class="text-xs muted">Misma configuración que ${escapeHtml(src.name)}, con parejas nuevas</div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">✕</button>
    </div>

    <form onsubmit="submitRepeatTournament(event, '${src.id}')" class="stack" style="gap:12px">
      <div class="nt-section">
        <span class="nt-label">Nombre del nuevo torneo</span>
        <input id="repeat-t-name" class="input" required value="${escapeAttr(suggestedName)}" placeholder="Ej: Americano #5" />
      </div>

      <div class="callout text-xs" style="line-height:1.65">
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <span class="badge">${formatLabel}</span>
          <span class="badge">${pts} pts${src.freeScore ? ' · libre' : ''}</span>
          <span class="badge">${validPlayerIds.length} jugadores</span>
          <span class="badge">${courts} ${courts === 1 ? 'cancha' : 'canchas'}</span>
          <span class="badge">${src.format === 'mexicano' ? 'Rondas por ranking' : `${rounds} rondas`}</span>
          ${src.location ? `<span class="badge">📍 ${escapeHtml(src.location)}</span>` : ''}
          ${courtLabels.map(cn => `<span class="badge">🏟️ ${escapeHtml(cn)}</span>`).join('')}
        </div>
      </div>

      <div class="row between" style="gap:8px;flex-wrap:wrap">
        <button type="button" class="btn btn-outline btn-sm" onclick="openEditRepeatTournament('${src.id}')">✏️ Ajustar opciones</button>
        <button type="submit" class="btn btn-primary btn-sm">🎾 ¡Jugar otro!</button>
      </div>
    </form>
  `, true);
}

function openEditRepeatTournament(tId, forcedName) {
  const src = getTournament(tId);
  if (!src) return;
  const inputEl = document.getElementById('repeat-t-name');
  const chosenName = (inputEl ? inputEl.value : forcedName || '').trim() || getNextRepeatedTournamentName(src.name);
  const validPlayerIds = (src.playerIds || []).filter(id => state.players.some(p => p.id === id));
  const ids = validPlayerIds.length ? validPlayerIds : state.players.map(p => p.id);
  const pts = Math.max(4, Math.min(99, parseInt(src.pointsPerMatch, 10) || 24));
  const maxCourts = Math.max(1, Math.min(8, Math.floor(ids.length / 4) || 1));
  const courts = Math.max(1, Math.min(src.courtsCount || 1, maxCourts));
  const rounds = src.format === 'mexicano'
    ? Math.max(1, Math.min(15, (src.rounds && src.rounds.length) || 5))
    : Math.max(1, Math.min(15, (src.rounds && src.rounds.length) || src.totalRounds || Math.min(15, Math.max(1, ids.length - 1))));
  ui.ntDraft = {
    name: chosenName,
    location: src.location || '',
    date: getOffsetISODate(0),
    datePreset: 'today',
    format: src.format === 'mexicano' ? 'mexicano' : 'americano',
    points: pts,
    customPointsMode: ![12, 16].includes(pts),
    courts,
    courtNames: getDefaultCourtNames(8, src.courtNames || []),
    rounds,
    freeScore: !!src.freeScore,
    playerIds: [...ids]
  };
  renderCreateTournamentModal();
}

async function submitRepeatTournament(e, tId) {
  e.preventDefault();
  if (!canCreateTournament()) return showToast('Inicia sesión como Jugador o Admin para repetir un torneo.', 'error');
  const src = getTournament(tId);
  if (!src) return;
  const ids = (src.playerIds || []).filter(id => state.players.some(p => p.id === id));
  if (ids.length < 4) {
    showToast('Faltan jugadores del torneo original; ajusta la lista.', 'error');
    openEditRepeatTournament(tId);
    return;
  }
  const nameInput = document.getElementById('repeat-t-name');
  const newName = (nameInput ? nameInput.value : '').trim() || getNextRepeatedTournamentName(src.name);
  const format = src.format === 'mexicano' ? 'mexicano' : 'americano';
  const pts = Math.max(4, Math.min(99, parseInt(src.pointsPerMatch, 10) || 24));
  const cc = Math.max(1, Math.min(src.courtsCount || 1, Math.floor(ids.length / 4)));
  const tr = format === 'mexicano'
    ? 1
    : Math.max(1, Math.min(15, (src.rounds && src.rounds.length) || src.totalRounds || Math.min(15, ids.length - 1)));
  const cNames = Array.from({ length: cc }, (_, i) => (src.courtNames && src.courtNames[i]) || state.settings.defaultCourts[i] || `Cancha ${i + 1}`);
  const rounds = buildAmericanoSchedule(shuffle(ids), cc, tr, cNames);
  const creatorId = isAdmin() ? (ui.auth.playerId || state.players.find(p => p.isAdmin)?.id || null) : ui.auth.playerId;
  const nt = {
    id: 't' + Date.now(),
    name: newName,
    location: (src.location || '').trim(),
    date: getOffsetISODate(0),
    format,
    status: 'active',
    pointsPerMatch: pts,
    freeScore: !!src.freeScore,
    courtsCount: cc,
    totalRounds: tr,
    playerIds: [...ids],
    courtNames: cNames,
    rounds,
    createdBy: creatorId,
    createdAt: new Date().toISOString(),
    finishedAt: null,
    durationSec: null
  };
  if (window.PadelCloud?.isEnabled()) {
    try {
      const newId = await window.PadelCloud.createTournament(nt);
      ui.inlineScore = null;
      ui.selectedTournamentId = newId;
      ui.selectedRound = 1;
      ui.tab = 'canchas';
      await refreshCloudState();
      closeModal();
      showToast(`Nuevo torneo "${nt.name}" iniciado en vivo.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }
  state.tournaments.unshift(nt);
  ui.inlineScore = null;
  ui.selectedTournamentId = nt.id;
  ui.selectedRound = 1;
  ui.tab = 'canchas';
  saveState();
  closeModal();
  showToast(`Nuevo torneo "${nt.name}" iniciado.`, 'success');
  renderAll();
}
async function handleGenerateMexicano(tId) {
  const t = getTournament(tId);
  if (!canManageActiveTournament(t)) return showToast('Solo el creador del torneo abierto o el Admin generan rondas.', 'error');
  generateNextMexicanoRound(t);
  const newRoundNum = t.rounds.length;
  ui.inlineScore = null;
  ui.selectedRound = newRoundNum;
  if (window.PadelCloud?.isEnabled()) {
    try { await window.PadelCloud.insertRound(t.id, t.rounds[t.rounds.length - 1]); await refreshCloudState(); }
    catch (err) { showToast(err.message, 'error'); return; }
  }
  showToast(`Ronda ${newRoundNum} generada por ranking.`, 'success'); renderAll();
}
async function toggleTournamentStatus(tId) {
  const t = getTournament(tId); if (!t) return;
  if (t.status === 'active') {
    if (!canManageActiveTournament(t)) return showToast('Solo el creador o el Admin pueden terminar este torneo.', 'error');
    const dur = getTournamentDurationInfo(t);
    const nowIso = new Date().toISOString();
    const closeIso = dur.closedAtIso || nowIso;
    const summaryLines = [
      t.location ? `📍 Lugar: <strong>${escapeHtml(t.location)}</strong>` : null,
      dur.openedAtIso ? `🟢 Inicio: <strong>${formatDateTime(dur.openedAtIso)}</strong>` : null,
      `🏁 Cierre: <strong>${formatDateTime(closeIso)}</strong>`,
      `⏱️ Duración: <strong>${dur.isLive ? dur.clockText : dur.shortText}</strong>`
    ].filter(Boolean).join('<br/>');
    const note = isAdmin()
      ? `Al cerrar <strong>${escapeHtml(t.name)}</strong> se guardará la ficha final del torneo.`
      : `Una vez cerrado <strong>${escapeHtml(t.name)}</strong>, solo el Administrador podrá reabrirlo, editarlo o eliminarlo.`;
    openModal(`
      <h2>🏁 Terminar torneo</h2>
      <p class="text-sm muted">${note}</p>
      <div class="callout text-xs" style="line-height:1.6"><div>${summaryLines}</div></div>
      <div class="row" style="justify-content:flex-end">
        <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Cancelar</button>
        <button type="button" class="btn btn-primary btn-sm" onclick="finishTournamentConfirmed('${tId}')">Sí, terminar torneo</button>
      </div>
    `, true);
    return;
  } else {
    if (!canReopenTournament()) return showToast('Solo el Administrador puede reabrir un torneo cerrado.', 'error');
    clearTournamentFinishedAt(tId);
    if (window.PadelCloud?.isEnabled()) {
      try {
        await window.PadelCloud.updateTournamentStatus(tId, 'active', { location: t.location || '', courtNames: t.courtNames || [] });
        await refreshCloudState();
      } catch (err) { return showToast(err.message, 'error'); }
    } else { t.status = 'active'; saveState(); renderAll(); }
    showToast('Torneo reabierto por el Administrador.', 'success');
  }
}
async function finishTournamentConfirmed(tId) {
  const t = getTournament(tId); if (!canManageActiveTournament(t)) return;
  const durBefore = getTournamentDurationInfo(t);
  const finishedAt = durBefore.closedAtIso || new Date().toISOString();
  const startMs = Date.parse(durBefore.openedAtIso) || Date.parse(t.createdAt) || Date.now();
  const endMs = Date.parse(finishedAt) || Date.now();
  const durationSec = Math.max(0, Math.floor((endMs - startMs) / 1000));
  recordTournamentFinishedAt(tId, finishedAt);
  t.finishedAt = finishedAt;
  t.durationSec = durationSec;
  ui.inlineScore = null;
  ui.selectedTournamentId = tId;
  ui.tab = 'torneos';
  if (window.PadelCloud?.isEnabled()) {
    try {
      await window.PadelCloud.updateTournamentStatus(tId, 'finished', {
        finishedAt,
        durationSec,
        location: t.location || '',
        courtNames: t.courtNames || []
      });
      await refreshCloudState(); closeModal();
    } catch (err) { return showToast(err.message, 'error'); }
  } else { t.status = 'finished'; saveState(); closeModal(); renderAll(); }
  showToast(`🏁 Torneo cerrado · Duración: ${formatDurationShort(durationSec)}`, 'success');
}

function openRenameCourtModal(tId, courtIndex) {
  const t = getTournament(tId);
  if (!t || !canManageActiveTournament(t)) return showToast('Solo el creador o el Admin pueden renombrar las canchas.', 'error');
  const currentName = (t.courtNames && t.courtNames[courtIndex]) ||
    t.rounds[0]?.matches?.find(m => m.courtIndex === courtIndex)?.courtName ||
    `Cancha ${courtIndex + 1}`;
  openModal(`
    <div class="row between">
      <div>
        <h2>🏟️ Renombrar cancha</h2>
        <div class="text-xs muted">Se actualiza en todas las rondas de ${escapeHtml(t.name)}</div>
      </div>
      <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">✕</button>
    </div>
    <form onsubmit="submitRenameCourt(event, '${t.id}', ${courtIndex})" class="stack" style="gap:12px">
      <div class="nt-section">
        <span class="nt-label">Nombre de la cancha</span>
        <input id="rename-court-input" class="input" required value="${escapeAttr(currentName)}" placeholder="Ej: Cancha 3 · Techada" />
        <div class="court-tag-row" style="margin-top:4px">
          ${COURT_QUICK_TAGS.map(tag => `<button type="button" class="court-tag-chip ${currentName.toLowerCase().includes(tag.toLowerCase())?'selected':''}" data-rename-tag="${tag}" onclick="applyRenameCourtTag(${courtIndex}, '${tag}')">${tag}</button>`).join('')}
        </div>
      </div>
      <div class="row" style="justify-content:flex-end;gap:8px">
        <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Cancelar</button>
        <button type="submit" class="btn btn-primary btn-sm">Guardar nombre</button>
      </div>
    </form>
  `, true);
}

function applyRenameCourtTag(courtIndex, tag) {
  const inp = document.getElementById('rename-court-input');
  if (!inp) return;
  const next = applyCourtQuickTag(inp.value, courtIndex, tag);
  inp.value = next;
  document.querySelectorAll('[data-rename-tag]').forEach(btn => {
    const t = btn.getAttribute('data-rename-tag') || '';
    btn.classList.toggle('selected', next.toLowerCase().includes(t.toLowerCase()));
  });
}

async function submitRenameCourt(e, tId, courtIndex) {
  e.preventDefault();
  const t = getTournament(tId);
  if (!t || !canManageActiveTournament(t)) return;
  const inp = document.getElementById('rename-court-input');
  const newName = (inp ? inp.value : '').trim() || `Cancha ${courtIndex + 1}`;
  if (!Array.isArray(t.courtNames)) t.courtNames = [];
  for (let i = 0; i < (t.courtsCount || 1); i++) {
    if (!t.courtNames[i]) t.courtNames[i] = `Cancha ${i + 1}`;
  }
  t.courtNames[courtIndex] = newName;
  t.rounds.forEach(rd => {
    rd.matches.forEach(m => {
      if (m.courtIndex === courtIndex) m.courtName = newName;
    });
  });
  if (window.PadelCloud?.isEnabled()) {
    try {
      await window.PadelCloud.updateCourtName(tId, courtIndex, newName, {
        courtNames: t.courtNames,
        location: t.location || '',
        finishedAt: t.finishedAt || null,
        durationSec: typeof t.durationSec === 'number' ? t.durationSec : null
      });
      await refreshCloudState();
      closeModal();
      showToast(`Cancha actualizada a "${newName}".`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
    return;
  }
  saveState();
  closeModal();
  showToast(`Cancha actualizada a "${newName}".`, 'success');
  renderAll();
}

function copyTournamentSummary(tId) {
  const t = getTournament(tId);
  if (!t) return;
  const rows = computeTournamentStandings(t, 'points');
  const dur = getTournamentDurationInfo(t);
  const lines = [
    `🎾 *${t.name}* (${t.format === 'mexicano' ? 'Mexicano' : 'Americano'} · a ${t.pointsPerMatch} pts)`
  ];
  if (t.location) lines.push(`📍 ${t.location}`);
  if (dur.openedAtIso) lines.push(`📅 ${formatDateTime(dur.openedAtIso)}${dur.hasKnownEnd ? ` · ⏱️ ${dur.shortText}` : ''}`);
  lines.push('');
  const medals = ['🥇', '🥈', '🥉'];
  rows.forEach((r, idx) => {
    const p = getPlayer(r.playerId);
    const pos = idx < 3 ? medals[idx] : `${idx + 1}.`;
    lines.push(`${pos} *${p?.name || '?'}* — ${r.pointsFor} pts (${r.wins}G-${r.draws}E-${r.losses}P)`);
  });
  const text = lines.join('\n');
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(
      () => showToast('Resultados copiados para pegar en WhatsApp.', 'success'),
      () => showToast('No se pudo copiar automáticamente.', 'error')
    );
  } else {
    showToast('Resultados listos para compartir.', 'info');
  }
}
function confirmDeleteTournament(tId) {
  const t = getTournament(tId);
  if (!canDeleteTournament(t)) return showToast(t?.status==='finished'?'Los torneos cerrados solo puede borrarlos el Admin.':'Solo el creador o el Admin pueden borrar este torneo abierto.', 'error');
  openModal(`<h2>Eliminar torneo</h2><p class="text-sm muted">¿Borrar <strong>${escapeHtml(t?.name)}</strong>?</p><div class="row" style="justify-content:flex-end"><button class="btn btn-outline btn-sm" onclick="closeModal()">Cancelar</button><button class="btn btn-danger btn-sm" onclick="deleteTournament('${tId}')">Eliminar</button></div>`, true);
}
async function deleteTournament(tId) {
  const t = getTournament(tId);
  if (!canDeleteTournament(t)) return showToast('Permiso denegado: solo el Admin elimina torneos cerrados o de otros.', 'error');
  if (window.PadelCloud?.isEnabled()) {
    try { await window.PadelCloud.deleteTournament(tId); await refreshCloudState(); closeModal(); showToast('Torneo eliminado.', 'info'); }
    catch (err) { showToast(err.message, 'error'); }
    return;
  }
  state.tournaments = state.tournaments.filter(x=>x.id!==tId); ui.selectedTournamentId = state.tournaments[0]?.id||null; saveState(); closeModal(); showToast('Torneo eliminado.', 'info'); renderAll();
}

async function saveSettings() {
  if (!isAdmin()) return;
  state.settings.clubName = document.getElementById('cfg-club').value.trim() || 'PádelClub';
  const pinEl = document.getElementById('cfg-pin');
  if (pinEl) state.settings.adminPin = pinEl.value.trim() || '1234';
  state.settings.scoringMode = document.getElementById('cfg-scoring').value;
  state.settings.courtTheme = document.getElementById('cfg-theme').value;
  const c = document.getElementById('cfg-courts').value.split(',').map(x=>x.trim()).filter(Boolean);
  if (c.length) state.settings.defaultCourts = c;
  if (window.PadelCloud?.isEnabled()) {
    try { await window.PadelCloud.saveSettings(state.settings); await refreshCloudState(); showToast('Configuración guardada.', 'success'); }
    catch (err) { showToast(err.message, 'error'); }
    return;
  }
  saveState(); showToast('Configuración guardada.', 'success'); renderAll();
}

function saveSupabaseOverride(e) {
  e.preventDefault();
  const url = document.getElementById('sb-url').value.trim();
  const anonKey = document.getElementById('sb-key').value.trim();
  try { localStorage.setItem('padelclub_supabase_override', JSON.stringify({ url, anonKey })); } catch {}
  showToast('Conectando...', 'info');
  initCloudIfConfigured();
}
function disconnectSupabaseOverride() {
  try { localStorage.removeItem('padelclub_supabase_override'); } catch {}
  location.reload();
}
async function refreshCloudState() {
  if (!window.PadelCloud?.isEnabled()) return;
  try {
    await window.PadelCloud.pullAll(
      cloudState => { state = cloudState; renderAll(); },
      authObj => { ui.auth = authObj; renderAll(); }
    );
  } catch (err) { showToast('Error sincronizando: ' + err.message, 'error'); }
}

function hasCloudConfig() {
  try {
    const cfg = window.PadelCloud?.getConfig?.();
    return !!(cfg && cfg.url && cfg.anonKey && typeof window.supabase !== 'undefined');
  } catch { return false; }
}

function parseUrlParamsForBoot() {
  try {
    const params = new URLSearchParams(window.location?.search || '');
    const inv = (params.get('invite') || params.get('code') || '').trim().toUpperCase();
    if (inv) setPendingInviteCode(inv);
    else {
      const saved = sessionStorage.getItem(INVITE_SESSION_KEY);
      if (saved) ui.pendingInviteCode = saved;
    }
    const pubT = (params.get('t') || '').trim();
    if (pubT) ui.publicTournamentId = pubT;
  } catch {}
}

async function initCloudIfConfigured() {
  if (!window.PadelCloud) {
    if (ui.isBootingCloud) { ui.isBootingCloud = false; state = loadState(); renderAll(); }
    return;
  }
  const ok = await window.PadelCloud.init(
    cloudState => {
      state = cloudState;
      const cur = state.tournaments.find(t => t.id === ui.selectedTournamentId) || state.tournaments.find(t => t.status === 'active') || state.tournaments[0];
      if (cur) { ui.selectedTournamentId = cur.id; if (!ui.selectedRound) ui.selectedRound = getDefaultRoundIndex(cur); }
      if (!ui.isBootingCloud) renderAll();
    },
    authObj => {
      ui.auth = authObj;
      if (!ui.isBootingCloud) renderAll();
    },
    { publicTournamentId: ui.publicTournamentId }
  );
  if (ok) {
    if (ui.pendingInviteCode && window.PadelCloud.isMultiGroupEnabled()) {
      try {
        const preview = await window.PadelCloud.getGroupPreviewByCode(ui.pendingInviteCode);
        ui.pendingInvitePreview = preview;
        if (preview && isLoggedIn() && (state.groups || []).some(g => g.id === preview.id)) {
          clearPendingInvite();
          await switchGroup(preview.id);
        }
      } catch {}
    }
    ui.isBootingCloud = false;
    renderAll();
    if (ui.pendingInvitePreview && isLoggedIn() && !(state.groups || []).some(g => g.id === ui.pendingInvitePreview.id)) {
      openInviteWelcomeModal(ui.pendingInvitePreview);
    }
  } else if (ui.isBootingCloud) {
    ui.isBootingCloud = false;
    state = loadState();
    const initT = state.tournaments.find(t => t.status === 'active') || state.tournaments[0];
    if (initT) { ui.selectedTournamentId = initT.id; ui.selectedRound = getDefaultRoundIndex(initT); }
    renderAll();
  }
}

function getBaseAppUrl() {
  try {
    const u = new URL(location.href);
    return u.origin + u.pathname;
  } catch {
    return location.href.split('?')[0];
  }
}

function openShareModal(tab) {
  const ag = getActiveGroup();
  const hasInvite = isMultiGroupMode() && !!ag?.inviteCode && !state?.isPublicSnapshot;
  const activeTab = hasInvite ? (tab === 'tournament' ? 'tournament' : 'invite') : 'tournament';

  const baseUrl = getBaseAppUrl();
  const inviteUrl = hasInvite ? `${baseUrl}?invite=${encodeURIComponent(ag.inviteCode)}` : baseUrl;
  const inviteWaText = hasInvite
    ? `🎾 ¡Únete a mi grupo *${ag.name}* en PádelClub!\n\n🎟️ Código: *${ag.inviteCode}*\n🔗 Entra directo aquí: ${inviteUrl}`
    : '';

  const t = getTournament(ui.selectedTournamentId);
  const rd = t?.rounds.find(r=>r.number===ui.selectedRound) || t?.rounds[0];
  const st = t ? computeTournamentStandings(t,'points').slice(0,5) : [];
  const dur = t ? getTournamentDurationInfo(t) : null;
  const tUrl = (t && window.PadelCloud?.isEnabled() && window.PadelCloud?.isMultiGroupEnabled()) ? `${baseUrl}?t=${encodeURIComponent(t.id)}` : baseUrl;

  let txt = t ? `🎾 *${t.name}* (${t.format} · ${t.pointsPerMatch} pts)\n` : '🎾 *PádelClub*\n';
  if (t?.location) txt += `📍 Lugar: ${t.location}\n`;
  if (dur?.openedAtIso) txt += `🟢 Inicio: ${formatDateTime(dur.openedAtIso)}\n`;
  if (dur && !dur.isLive && dur.closedAtIso) txt += `🏁 Cierre: ${formatDateTime(dur.closedAtIso)}\n`;
  if (dur && (dur.isLive || dur.hasKnownEnd)) txt += `⏱️ Duración: ${dur.isLive ? dur.clockText : dur.shortText}\n`;
  if (rd) {
    txt += `\n🎾 *Ronda ${rd.number}:*\n`;
    rd.matches.forEach(m => {
      const a = m.teamA.map(id=>getShortPlayerName(getPlayer(id))).join('+');
      const b = m.teamB.map(id=>getShortPlayerName(getPlayer(id))).join('+');
      txt += `• ${m.courtName}: ${a} vs ${b}${m.scoreA!==null?` [${m.scoreA}-${m.scoreB}]`:''}\n`;
    });
  }
  if (st.length) {
    txt += `\n🏆 *Top 5:*\n`;
    st.forEach(r => txt += `${r.rank<=3?['🥇','🥈','🥉'][r.rank-1]:r.rank+'.'} ${getPlayer(r.playerId)?.name} — ${r.pointsFor} pts\n`);
  }
  txt += `\n🔗 ${tUrl}`;

  openModal(`
    <div class="row between">
      <h2>${activeTab === 'invite' ? 'Invitar al grupo' : 'Compartir torneo'}</h2>
      <button class="btn btn-outline btn-sm" onclick="closeModal()">✕</button>
    </div>
    ${hasInvite ? `
      <div class="grid-2">
        <button class="btn ${activeTab==='invite'?'btn-primary':'btn-outline'} btn-sm" onclick="openShareModal('invite')">🔗 Invitar al grupo</button>
        <button class="btn ${activeTab==='tournament'?'btn-primary':'btn-outline'} btn-sm" onclick="openShareModal('tournament')">📲 Resumen torneo</button>
      </div>
    ` : ''}
    ${activeTab === 'invite' ? `
      <div class="invite-code-box">
        <div class="text-xs" style="opacity:0.85">CÓDIGO DE INVITACIÓN · ${escapeHtml(ag.name.toUpperCase())}</div>
        <div class="invite-code-chars">${escapeHtml(ag.inviteCode)}</div>
        <div class="text-xs" style="opacity:0.85">Quien abra este enlace entrará directamente a este grupo privado.</div>
      </div>
      <input id="invite-link-inp" class="input text-xs" readonly value="${escapeAttr(inviteUrl)}" onclick="this.select()" />
      <div class="grid-2">
        <button class="btn btn-primary" onclick="navigator.clipboard?.writeText(document.getElementById('invite-link-inp').value);showToast('¡Link de invitación copiado!','success')">📋 Copiar link</button>
        <a class="btn btn-success" href="https://wa.me/?text=${encodeURIComponent(inviteWaText)}" target="_blank" rel="noopener">WhatsApp ↗</a>
      </div>
      ${isAdmin() ? `<div class="row between"><span class="text-xs muted">¿Se filtró el enlace?</span><button class="btn btn-outline btn-sm" onclick="regenerateGroupInviteCode().then(()=>openShareModal('invite'))">↻ Regenerar código</button></div>` : ''}
    ` : `
      <textarea id="wa-txt" class="textarea" rows="10" readonly>${escapeHtml(txt)}</textarea>
      <div class="grid-2">
        <button class="btn btn-primary" onclick="navigator.clipboard?.writeText(document.getElementById('wa-txt').value);showToast('¡Copiado para WhatsApp!','success')">Copiar resumen</button>
        <a class="btn btn-success" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">Abrir WhatsApp ↗</a>
      </div>
      <div class="text-xs muted">Comparte este enlace directo por WhatsApp para que vean el torneo en vivo desde su celular.</div>
    `}
  `, activeTab === 'invite');
}

function exportBackupJSON() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `padelclub-respaldo-${new Date().toISOString().slice(0,10)}.json`; a.click();
  URL.revokeObjectURL(a.href); showToast('Respaldo descargado.', 'success');
}
function importBackupJSON(e) {
  if (!isAdmin()) return;
  const input = e?.target;
  const f = input?.files?.[0]; if (!f) return;
  if (input) { try { input.value = ''; } catch {} }
  const r = new FileReader();
  r.onload = ev => {
    try { const p = JSON.parse(ev.target.result); if (!p.players || !p.tournaments) throw 0; state = p; saveState(); renderAll(); showToast('Respaldo importado.', 'success'); }
    catch { showToast('Archivo inválido.', 'error'); }
  };
  r.readAsText(f);
}
function confirmResetDemo() { openModal(`<h2>Restaurar datos demo</h2><p class="text-sm muted">Reemplazará los datos locales actuales.</p><div class="row" style="justify-content:flex-end"><button class="btn btn-outline btn-sm" onclick="closeModal()">Cancelar</button><button class="btn btn-danger btn-sm" onclick="localGroupsStore=buildLocalStoreFromSingleState(generateSeedState());localStorage.setItem(GROUPS_STORAGE_KEY,JSON.stringify(localGroupsStore));state=projectLocalActiveGroup(localGroupsStore);ui.selectedTournamentId=state.tournaments[0]?.id||null;ui.selectedRound=state.tournaments[0]?getDefaultRoundIndex(state.tournaments[0]):1;closeModal();renderAll();showToast('Datos restaurados.','info')">Restaurar</button></div>`, true); }

// DISABLE ZOOM (iOS Safari, Android Chrome y escritorio — capture phase)
(function disableZoom() {
  if (typeof window === 'undefined' || !window.addEventListener) return;
  const getEl = t => (t && t.nodeType === 1 ? t : t?.parentElement || null);
  const isInteractive = el => !!el && (el.type === 'file' || !!el.closest?.('button, input, select, textarea, a, label, [role="button"]'));
  const preventGesture = e => {
    if (getEl(e.target)?.closest?.('#crop-stage')) return;
    e.preventDefault();
  };
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => {
    window.addEventListener(ev, preventGesture, { passive: false, capture: true });
    document.addEventListener(ev, preventGesture, { passive: false, capture: true });
  });
  window.addEventListener('touchstart', e => {
    const el = getEl(e.target);
    if (el?.closest?.('#crop-stage')) return;
    if (e.touches && e.touches.length > 1) e.preventDefault();
  }, { passive: false, capture: true });
  window.addEventListener('touchmove', e => {
    const el = getEl(e.target);
    if (el?.closest?.('#crop-stage')) return;
    if ((e.touches && e.touches.length > 1) || (typeof e.scale === 'number' && e.scale !== 1)) {
      e.preventDefault();
    }
  }, { passive: false, capture: true });
  let lastTouchEnd = 0;
  window.addEventListener('touchend', e => {
    const el = getEl(e.target);
    if (el?.closest?.('#crop-stage') || isInteractive(el)) return;
    const now = Date.now();
    if (now - lastTouchEnd <= 320) {
      e.preventDefault();
    }
    lastTouchEnd = now;
  }, { passive: false, capture: true });
  window.addEventListener('dblclick', e => {
    const el = getEl(e.target);
    if (el?.closest?.('#crop-stage') || isInteractive(el)) return;
    e.preventDefault();
  }, { passive: false, capture: true });
  window.addEventListener('wheel', e => {
    if (getEl(e.target)?.closest?.('#crop-stage')) return;
    if (e.ctrlKey || e.metaKey) e.preventDefault();
  }, { passive: false, capture: true });
  window.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0', 'Add', 'Subtract'].includes(e.key)) {
      e.preventDefault();
    }
  }, { capture: true });
})();

// INIT
parseUrlParamsForBoot();
try { applyTheme(localStorage.getItem(THEME_KEY) || 'dark'); } catch { applyTheme('dark'); }
if (hasCloudConfig()) {
  ui.isBootingCloud = true;
  state = {
    multiGroup: true,
    groups: [],
    activeGroup: null,
    settings: { clubName: 'PádelClub', adminPin: '', scoringMode: 'approval', courtTheme: 'sunset', defaultCourts: [] },
    players: [],
    historicalPlayers: [],
    tournaments: []
  };
} else {
  state = loadState();
  const initT = state.tournaments.find(t => t.status === 'active') || state.tournaments[0];
  if (initT) { ui.selectedTournamentId = initT.id; ui.selectedRound = getDefaultRoundIndex(initT); }
}
ensureGlobalFileInputs();
ensureDurationTicker();
renderAll();
initCloudIfConfigured();

