// ============================================================
// PádelClub · Adaptador de Sincronización en Vivo con Supabase
// Soporta automáticamente:
//   • Modo Multi-Grupos (si se ejecutó supabase-groups-migration.sql)
//   • Modo Club Único legacy (retrocompatible sin interrupción)
// ============================================================
window.PadelCloud = (function () {
  const ACTIVE_GROUP_KEY = 'padelclub_active_group_v1';

  let client = null;
  let realtimeChannel = null;
  let reloadTimer = null;
  let currentUser = null;
  let currentProfile = null;
  let isEnabled = false;
  let multiGroupEnabled = false;
  let myGroups = [];
  let activeGroupId = null;
  let lastStateCb = null;
  let lastAuthCb = null;
  let publicTournamentId = null;

  function getConfig() {
    const fileCfg = window.PADELCLUB_SUPABASE_CONFIG || {};
    let localCfg = {};
    try { localCfg = JSON.parse(localStorage.getItem('padelclub_supabase_override') || '{}'); } catch {}
    return {
      url: (fileCfg.url || localCfg.url || '').trim(),
      anonKey: (fileCfg.anonKey || localCfg.anonKey || '').trim()
    };
  }

  function getSavedActiveGroupId() {
    try { return localStorage.getItem(ACTIVE_GROUP_KEY) || null; } catch { return null; }
  }
  function saveActiveGroupId(gid) {
    activeGroupId = gid || null;
    try {
      if (gid) localStorage.setItem(ACTIVE_GROUP_KEY, gid);
      else localStorage.removeItem(ACTIVE_GROUP_KEY);
    } catch {}
  }

  function isMissingTableOrColumn(err) {
    const msg = String(err?.message || '').toLowerCase();
    return err?.code === 'PGRST205' || err?.code === 'PGRST204' || err?.code === '42P01' || err?.code === '42703' || msg.includes('schema cache') || msg.includes('does not exist') || msg.includes('could not find the table');
  }

  async function detectMultiGroup() {
    if (!client) return false;
    try {
      const { error } = await client.from('groups').select('id').limit(1);
      if (error && isMissingTableOrColumn(error)) return false;
      return !error;
    } catch {
      return false;
    }
  }

  async function init(onStateUpdate, onAuthUpdate, opts = {}) {
    lastStateCb = onStateUpdate;
    lastAuthCb = onAuthUpdate;
    publicTournamentId = opts.publicTournamentId || null;

    const cfg = getConfig();
    if (!cfg.url || !cfg.anonKey || !window.supabase) {
      isEnabled = false;
      return false;
    }
    try {
      client = window.supabase.createClient(cfg.url, cfg.anonKey);
      isEnabled = true;

      const { data: { session } } = await client.auth.getSession();
      currentUser = session?.user || null;

      multiGroupEnabled = await detectMultiGroup();
      activeGroupId = getSavedActiveGroupId();

      await pullAll(onStateUpdate, onAuthUpdate);

      client.auth.onAuthStateChange(async (_event, sess) => {
        const prevUid = currentUser?.id || null;
        currentUser = sess?.user || null;
        const nextUid = currentUser?.id || null;
        if (multiGroupEnabled && prevUid !== nextUid) {
          await pullAll(onStateUpdate, onAuthUpdate);
        } else {
          await syncAuthProfile(onAuthUpdate);
        }
      });

      subscribeRealtime(onStateUpdate, onAuthUpdate);
      return true;
    } catch (err) {
      console.error('Error iniciando Supabase:', err);
      isEnabled = false;
      return false;
    }
  }

  function subscribeRealtime(onStateUpdate, onAuthUpdate) {
    if (!client) return;
    if (realtimeChannel) client.removeChannel(realtimeChannel);
    const scheduleReload = () => {
      clearTimeout(reloadTimer);
      reloadTimer = setTimeout(() => pullAll(onStateUpdate, onAuthUpdate), 260);
    };
    let ch = client
      .channel('padelclub-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tournaments' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'club_settings' }, scheduleReload);
    if (multiGroupEnabled) {
      ch = ch
        .on('postgres_changes', { event: '*', schema: 'public', table: 'groups' }, scheduleReload)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'group_members' }, scheduleReload);
    }
    realtimeChannel = ch.subscribe();
  }

  function buildAuthPayload() {
    if (!currentUser) {
      return {
        role: 'viewer',
        playerId: null,
        email: null,
        isLoggedIn: false,
        multiGroup: multiGroupEnabled,
        groupsCount: 0,
        activeGroupId: null
      };
    }
    if (multiGroupEnabled) {
      const activeG = myGroups.find(g => g.id === activeGroupId) || null;
      const groupRole = activeG?.myRole === 'admin' ? 'admin' : 'player';
      return {
        role: activeG ? groupRole : 'player',
        playerId: currentProfile?.id || null,
        email: currentUser.email || null,
        isLoggedIn: true,
        multiGroup: true,
        groupsCount: myGroups.length,
        activeGroupId: activeG?.id || null
      };
    }
    return {
      role: currentProfile?.role === 'admin' ? 'admin' : 'player',
      playerId: currentProfile?.id || null,
      email: currentUser.email || null,
      isLoggedIn: true,
      multiGroup: false,
      groupsCount: 1,
      activeGroupId: null
    };
  }

  async function syncAuthProfile(onAuthUpdate) {
    const cb = onAuthUpdate || lastAuthCb;
    if (!client || !currentUser) {
      currentProfile = null;
      if (cb) cb(buildAuthPayload());
      return;
    }
    const { data } = await client.from('profiles').select('*').eq('user_id', currentUser.id).maybeSingle();
    currentProfile = data || null;
    if (cb) cb(buildAuthPayload());
  }

  const META_PREFIX = '__meta__:';
  function unpackCourtNamesAndMeta(arr) {
    const courtNames = [];
    let meta = {};
    (arr || []).forEach(item => {
      if (typeof item === 'string' && item.startsWith(META_PREFIX)) {
        try { meta = Object.assign(meta, JSON.parse(item.slice(META_PREFIX.length))); } catch {}
      } else {
        courtNames.push(item);
      }
    });
    return { courtNames, meta };
  }

  function packCourtNamesWithMeta(courtNames, meta) {
    const clean = (courtNames || []).filter(x => typeof x === 'string' && !x.startsWith(META_PREFIX));
    const payload = {};
    if (meta?.location) payload.location = meta.location;
    if (meta?.finishedAt) payload.finishedAt = meta.finishedAt;
    if (typeof meta?.durationSec === 'number' && !isNaN(meta.durationSec)) payload.durationSec = Math.max(0, Math.floor(meta.durationSec));
    if (Object.keys(payload).length) clean.push(META_PREFIX + JSON.stringify(payload));
    return clean;
  }

  function mapTournaments(tRows, mRows, rRows) {
    const matchesByT = new Map();
    (mRows || []).forEach(m => {
      if (!matchesByT.has(m.tournament_id)) matchesByT.set(m.tournament_id, new Map());
      const rMap = matchesByT.get(m.tournament_id);
      if (!rMap.has(m.round_number)) rMap.set(m.round_number, { number: m.round_number, restIds: [], matches: [] });
      rMap.get(m.round_number).matches.push({
        id: m.id,
        courtIndex: m.court_index,
        courtName: m.court_name,
        teamA: m.team_a || [],
        teamB: m.team_b || [],
        scoreA: m.score_a,
        scoreB: m.score_b,
        status: m.status,
        submittedBy: m.submitted_by,
        updatedAt: m.updated_at || null
      });
    });

    (rRows || []).forEach(rr => {
      const rMap = matchesByT.get(rr.tournament_id);
      if (rMap && rMap.has(rr.round_number)) {
        rMap.get(rr.round_number).restIds.push(rr.player_id);
      }
    });

    return (tRows || []).map(t => {
      const rMap = matchesByT.get(t.id) || new Map();
      const rounds = [...rMap.values()].sort((a, b) => a.number - b.number);
      const { courtNames, meta } = unpackCourtNamesAndMeta(t.court_names || []);
      return {
        id: t.id,
        groupId: t.group_id || null,
        name: t.name,
        date: t.event_date,
        location: (typeof t.location === 'string' && t.location.trim()) ? t.location.trim() : (meta.location || ''),
        format: t.format,
        status: t.status,
        pointsPerMatch: t.points_per_match,
        freeScore: !!t.free_score,
        courtsCount: t.courts_count,
        totalRounds: t.total_rounds,
        playerIds: t.player_ids || [],
        courtNames,
        rounds,
        createdBy: t.created_by_profile || null,
        createdByUser: t.created_by || null,
        createdAt: t.created_at,
        finishedAt: t.finished_at || meta.finishedAt || null,
        durationSec: typeof t.duration_sec === 'number' ? t.duration_sec : (typeof meta.durationSec === 'number' ? meta.durationSec : null)
      };
    });
  }

  function mapProfile(p, memberRole = null) {
    const isGuest = p.is_guest === true || !p.user_id;
    return {
      id: p.id,
      userId: p.user_id || null,
      name: p.name,
      nickname: p.nickname || '',
      side: p.side || 'Indiferente',
      hand: p.hand || 'Diestro',
      bio: p.bio || '',
      photo: p.photo_url || null,
      colorIdx: p.color_idx || 0,
      isAdmin: memberRole ? memberRole === 'admin' : p.role === 'admin',
      groupRole: memberRole || (p.role === 'admin' ? 'admin' : 'member'),
      isGuest,
      hasAccount: !isGuest,
      pin: '',
      joinedAt: (p.created_at || '').slice(0, 10)
    };
  }

  async function pullPublicTournament(tId) {
    if (!client || !tId) return null;
    const { data, error } = await client.rpc('get_public_tournament_snapshot', { p_tournament_id: tId });
    if (error || !data || !data.tournament) return null;
    const g = data.group || {};
    const players = (data.players || []).map(p => mapProfile(p, 'member'));
    const tournaments = mapTournaments([data.tournament], data.matches || [], data.rests || []);
    return {
      isPublicSnapshot: true,
      multiGroup: true,
      groups: [],
      activeGroup: { id: g.id || null, name: g.name || 'Torneo compartido', inviteCode: null, myRole: 'viewer', memberCount: players.length },
      settings: {
        clubName: g.name || 'Torneo compartido',
        adminPin: '',
        scoringMode: g.scoring_mode || 'approval',
        courtTheme: g.court_theme || 'sunset',
        defaultCourts: g.default_courts || ['Cancha 1 · Central', 'Cancha 2 · Panorámica', 'Cancha 3 · Techada', 'Cancha 4 · Cristal']
      },
      players,
      historicalPlayers: players,
      tournaments
    };
  }

  async function pullMultiGroup(onStateUpdate, onAuthUpdate) {
    // Si no ha iniciado sesión, solo cargamos snapshot público si hay ?t=<uuid>
    if (!currentUser) {
      currentProfile = null;
      myGroups = [];
      let payload = {
        multiGroup: true,
        needsAuth: true,
        groups: [],
        activeGroup: null,
        settings: {
          clubName: 'PádelClub',
          adminPin: '',
          scoringMode: 'approval',
          courtTheme: 'sunset',
          defaultCourts: ['Cancha 1 · Central', 'Cancha 2 · Panorámica', 'Cancha 3 · Techada', 'Cancha 4 · Cristal']
        },
        players: [],
        historicalPlayers: [],
        tournaments: []
      };
      if (publicTournamentId) {
        const snap = await pullPublicTournament(publicTournamentId);
        if (snap) payload = snap;
      }
      if (onStateUpdate) onStateUpdate(payload);
      if (onAuthUpdate) onAuthUpdate(buildAuthPayload());
      return payload;
    }

    // Obtener perfil propio y todos los grupos del usuario
    const [meRes, gRes, allGmRes] = await Promise.all([
      client.from('profiles').select('*').eq('user_id', currentUser.id).maybeSingle(),
      client.from('groups').select('*').order('created_at', { ascending: true }),
      client.from('group_members').select('*')
    ]);
    if (gRes.error) throw new Error(gRes.error.message);
    currentProfile = meRes.data || null;

    const membersByGroup = new Map();
    (allGmRes.data || []).forEach(gm => {
      if (!membersByGroup.has(gm.group_id)) membersByGroup.set(gm.group_id, []);
      membersByGroup.get(gm.group_id).push(gm);
    });

    myGroups = (gRes.data || []).map(g => {
      const gms = membersByGroup.get(g.id) || [];
      const myGm = currentProfile ? gms.find(x => x.profile_id === currentProfile.id) : null;
      return {
        id: g.id,
        name: g.name,
        inviteCode: g.invite_code,
        scoringMode: g.scoring_mode || 'approval',
        courtTheme: g.court_theme || 'sunset',
        defaultCourts: g.default_courts || ['Cancha 1 · Central', 'Cancha 2 · Panorámica', 'Cancha 3 · Techada', 'Cancha 4 · Cristal'],
        myRole: myGm?.role || 'member',
        memberCount: gms.length
      };
    });

    if (!myGroups.length) {
      saveActiveGroupId(null);
      let payload = {
        multiGroup: true,
        needsGroup: true,
        groups: [],
        activeGroup: null,
        settings: {
          clubName: 'PádelClub',
          adminPin: '',
          scoringMode: 'approval',
          courtTheme: 'sunset',
          defaultCourts: ['Cancha 1 · Central', 'Cancha 2 · Panorámica', 'Cancha 3 · Techada', 'Cancha 4 · Cristal']
        },
        players: currentProfile ? [mapProfile(currentProfile, 'member')] : [],
        historicalPlayers: currentProfile ? [mapProfile(currentProfile, 'member')] : [],
        tournaments: []
      };
      if (publicTournamentId) {
        const snap = await pullPublicTournament(publicTournamentId);
        if (snap) payload = { ...snap, groups: [], needsGroup: false };
      }
      if (onStateUpdate) onStateUpdate(payload);
      if (onAuthUpdate) onAuthUpdate(buildAuthPayload());
      return payload;
    }

    if (!activeGroupId || !myGroups.some(g => g.id === activeGroupId)) {
      saveActiveGroupId(myGroups[0].id);
    }
    const activeG = myGroups.find(g => g.id === activeGroupId) || myGroups[0];
    const activeMembers = membersByGroup.get(activeG.id) || [];
    const roleByProfile = new Map(activeMembers.map(gm => [gm.profile_id, gm.role]));
    const activeMemberIds = new Set(activeMembers.map(gm => gm.profile_id));

    const [pRes, tRes] = await Promise.all([
      client.from('profiles').select('*').order('created_at', { ascending: true }),
      client.from('tournaments').select('*').eq('group_id', activeG.id).order('event_date', { ascending: false }).order('created_at', { ascending: false })
    ]);
    if (pRes.error || tRes.error) throw new Error(pRes.error?.message || tRes.error?.message);

    const tRows = tRes.data || [];
    const tIds = tRows.map(t => t.id);
    let mRows = [], rRows = [];
    if (tIds.length) {
      const [mRes, rRes] = await Promise.all([
        client.from('matches').select('*').in('tournament_id', tIds).order('round_number', { ascending: true }).order('court_index', { ascending: true }),
        client.from('round_rests').select('*').in('tournament_id', tIds)
      ]);
      if (mRes.error) throw new Error(mRes.error.message);
      mRows = mRes.data || [];
      rRows = rRes.data || [];
    }

    const allVisibleProfiles = (pRes.data || []).map(p => mapProfile(p, roleByProfile.get(p.id) || 'member'));
    const players = allVisibleProfiles.filter(p => activeMemberIds.has(p.id));
    const tournaments = mapTournaments(tRows, mRows, rRows);

    const payload = {
      multiGroup: true,
      groups: myGroups,
      activeGroup: activeG,
      settings: {
        clubName: activeG.name,
        adminPin: '',
        scoringMode: activeG.scoringMode,
        courtTheme: activeG.courtTheme,
        defaultCourts: activeG.defaultCourts
      },
      players,
      historicalPlayers: allVisibleProfiles,
      tournaments
    };

    if (onStateUpdate) onStateUpdate(payload);
    if (onAuthUpdate) onAuthUpdate(buildAuthPayload());
    return payload;
  }

  async function pullLegacy(onStateUpdate, onAuthUpdate) {
    const [pRes, sRes, tRes, mRes, rRes] = await Promise.all([
      client.from('profiles').select('*').order('created_at', { ascending: true }),
      client.from('club_settings').select('*').eq('id', 1).maybeSingle(),
      client.from('tournaments').select('*').order('event_date', { ascending: false }).order('created_at', { ascending: false }),
      client.from('matches').select('*').order('round_number', { ascending: true }).order('court_index', { ascending: true }),
      client.from('round_rests').select('*')
    ]);
    if (pRes.error || tRes.error || mRes.error) {
      throw new Error(pRes.error?.message || tRes.error?.message || mRes.error?.message);
    }

    const players = (pRes.data || []).map(p => mapProfile(p, null));
    const tournaments = mapTournaments(tRes.data || [], mRes.data || [], rRes.data || []);
    const s = sRes.data;
    const settings = {
      clubName: s?.club_name || 'PádelClub · Americano',
      adminPin: '1234',
      scoringMode: s?.scoring_mode || 'approval',
      courtTheme: s?.court_theme || 'sunset',
      defaultCourts: s?.default_courts || ['Cancha 1 · Central', 'Cancha 2 · Panorámica', 'Cancha 3 · Techada', 'Cancha 4 · Cristal']
    };

    const payload = { multiGroup: false, groups: [], activeGroup: null, settings, players, historicalPlayers: players, tournaments };
    if (onStateUpdate) onStateUpdate(payload);
    await syncAuthProfile(onAuthUpdate);
    return payload;
  }

  async function pullAll(onStateUpdate, onAuthUpdate) {
    if (!client) return null;
    const stateCb = onStateUpdate || lastStateCb;
    const authCb = onAuthUpdate || lastAuthCb;
    if (multiGroupEnabled) return pullMultiGroup(stateCb, authCb);
    return pullLegacy(stateCb, authCb);
  }

  async function setActiveGroup(gid) {
    saveActiveGroupId(gid);
    publicTournamentId = null;
    return pullAll();
  }

  async function signUp(email, password, name, inviteCode = '') {
    const meta = { name };
    if (inviteCode && inviteCode.trim()) meta.invite_code = inviteCode.trim().toUpperCase();
    const { data, error } = await client.auth.signUp({ email, password, options: { data: meta } });
    if (error) throw error;
    return data;
  }

  async function signIn(email, password) {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }

  async function signOut() {
    await client.auth.signOut();
    currentUser = null;
    currentProfile = null;
    myGroups = [];
  }

  async function getGroupPreviewByCode(code) {
    if (!client || !multiGroupEnabled || !code) return null;
    const { data, error } = await client.rpc('get_group_preview_by_code', { p_code: code.trim().toUpperCase() });
    if (error) return null;
    return data || null;
  }

  async function createGroup(name) {
    const { data, error } = await client.rpc('create_group', { p_name: name.trim() });
    if (error) throw error;
    if (data?.id) saveActiveGroupId(data.id);
    publicTournamentId = null;
    await pullAll();
    return data;
  }

  async function joinGroupByCode(code) {
    const { data, error } = await client.rpc('join_group_by_code', { p_code: code.trim().toUpperCase() });
    if (error) throw error;
    if (data?.id) saveActiveGroupId(data.id);
    publicTournamentId = null;
    await pullAll();
    return data;
  }

  async function createGuestPlayer(groupId, name) {
    const gid = groupId || activeGroupId;
    const { data, error } = await client.rpc('create_guest_player', { p_group_id: gid, p_name: name.trim() });
    if (error) throw error;
    await pullAll();
    return data;
  }

  async function claimGuestProfile(groupId, guestProfileId) {
    const gid = groupId || activeGroupId;
    const { data, error } = await client.rpc('claim_guest_profile', { p_group_id: gid, p_guest_profile_id: guestProfileId });
    if (error) throw error;
    await pullAll();
    return data;
  }

  async function setGroupMemberRole(groupId, profileId, role) {
    const gid = groupId || activeGroupId;
    const { error } = await client.rpc('set_group_member_role', { p_group_id: gid, p_profile_id: profileId, p_role: role });
    if (error) throw error;
    await pullAll();
  }

  async function removeGroupMember(groupId, profileId) {
    const gid = groupId || activeGroupId;
    const { error } = await client.rpc('remove_group_member', { p_group_id: gid, p_profile_id: profileId });
    if (error) throw error;
    await pullAll();
  }

  async function leaveGroup(groupId) {
    const gid = groupId || activeGroupId;
    if (!currentProfile?.id) throw new Error('Perfil no cargado. Intenta recargar.');
    const { error } = await client.rpc('remove_group_member', { p_group_id: gid, p_profile_id: currentProfile.id });
    if (error) throw error;
    if (gid === activeGroupId) saveActiveGroupId(null);
    await pullAll();
  }

  async function deleteGroup(groupId) {
    const gid = groupId || activeGroupId;
    const { error } = await client.rpc('delete_group', { p_group_id: gid });
    if (error) throw error;
    if (gid === activeGroupId) saveActiveGroupId(null);
    await pullAll();
  }

  async function regenerateInviteCode(groupId) {
    const gid = groupId || activeGroupId;
    const { data, error } = await client.rpc('regenerate_group_invite_code', { p_group_id: gid });
    if (error) throw error;
    await pullAll();
    return data;
  }

  async function createTournament(nt) {
    const packedCourts = packCourtNamesWithMeta(nt.courtNames, { location: nt.location || '', finishedAt: null, durationSec: null });
    const baseRow = {
      name: nt.name,
      event_date: nt.date,
      format: nt.format,
      status: 'active',
      points_per_match: nt.pointsPerMatch,
      free_score: !!nt.freeScore,
      courts_count: nt.courtsCount,
      total_rounds: nt.totalRounds,
      court_names: packedCourts,
      player_ids: nt.playerIds,
      created_by: currentUser?.id || null,
      created_by_profile: currentProfile?.id || null
    };
    if (multiGroupEnabled && activeGroupId) baseRow.group_id = activeGroupId;

    let { data: tRow, error: tErr } = await client.from('tournaments').insert({
      ...baseRow,
      location: nt.location || '',
      finished_at: null,
      duration_sec: null
    }).select().single();
    if (tErr && isMissingTableOrColumn(tErr)) {
      const retry = await client.from('tournaments').insert(baseRow).select().single();
      tRow = retry.data;
      tErr = retry.error;
    }
    if (tErr) throw tErr;

    const matchRows = [];
    const restRows = [];
    nt.rounds.forEach(rd => {
      rd.matches.forEach(m => {
        matchRows.push({
          tournament_id: tRow.id,
          round_number: rd.number,
          court_index: m.courtIndex,
          court_name: m.courtName,
          team_a: m.teamA,
          team_b: m.teamB,
          score_a: null,
          score_b: null,
          status: 'scheduled'
        });
      });
      (rd.restIds || []).forEach(pid => {
        restRows.push({ tournament_id: tRow.id, round_number: rd.number, player_id: pid });
      });
    });

    if (matchRows.length) {
      const { error: mErr } = await client.from('matches').insert(matchRows);
      if (mErr) throw mErr;
    }
    if (restRows.length) {
      const { error: rErr } = await client.from('round_rests').insert(restRows);
      if (rErr) throw rErr;
    }
    return tRow.id;
  }

  async function insertRound(tournamentId, roundObj) {
    const matchRows = roundObj.matches.map(m => ({
      tournament_id: tournamentId,
      round_number: roundObj.number,
      court_index: m.courtIndex,
      court_name: m.courtName,
      team_a: m.teamA,
      team_b: m.teamB,
      score_a: null,
      score_b: null,
      status: 'scheduled'
    }));
    const { error: mErr } = await client.from('matches').insert(matchRows);
    if (mErr) throw mErr;
    if ((roundObj.restIds || []).length) {
      const { error: rErr } = await client.from('round_rests').insert(
        roundObj.restIds.map(pid => ({ tournament_id: tournamentId, round_number: roundObj.number, player_id: pid }))
      );
      if (rErr) throw rErr;
    }
    await client.from('tournaments').update({ total_rounds: roundObj.number }).eq('id', tournamentId);
  }

  async function updateMatch(matchId, patch) {
    const payload = {
      score_a: patch.scoreA,
      score_b: patch.scoreB,
      status: patch.status,
      submitted_by: patch.status === 'scheduled' ? null : (currentUser?.id || null),
      updated_at: new Date().toISOString()
    };
    const { error } = await client.from('matches').update(payload).eq('id', matchId);
    if (error) throw error;
  }

  async function updateTournamentStatus(tId, status, extra = {}) {
    const packedCourts = packCourtNamesWithMeta(extra.courtNames || [], {
      location: extra.location || '',
      finishedAt: status === 'finished' ? (extra.finishedAt || new Date().toISOString()) : null,
      durationSec: status === 'finished' ? (typeof extra.durationSec === 'number' ? extra.durationSec : null) : null
    });
    const baseUpdate = { status, court_names: packedCourts };
    let { error } = await client.from('tournaments').update({
      ...baseUpdate,
      finished_at: status === 'finished' ? (extra.finishedAt || new Date().toISOString()) : null,
      duration_sec: status === 'finished' ? (typeof extra.durationSec === 'number' ? Math.max(0, Math.floor(extra.durationSec)) : null) : null
    }).eq('id', tId);
    if (error && isMissingTableOrColumn(error)) {
      const retry = await client.from('tournaments').update(baseUpdate).eq('id', tId);
      error = retry.error;
    }
    if (error) throw error;
  }

  async function deleteTournament(tId) {
    const { error } = await client.from('tournaments').delete().eq('id', tId);
    if (error) throw error;
  }

  async function updateProfile(pid, patch) {
    const { error } = await client.from('profiles').update({
      name: patch.name,
      nickname: patch.nickname,
      side: patch.side,
      hand: patch.hand,
      bio: patch.bio,
      photo_url: patch.photo
    }).eq('id', pid);
    if (error) throw error;
  }

  async function addProfile(p) {
    if (multiGroupEnabled) {
      return createGuestPlayer(activeGroupId, p.name);
    }
    const { error } = await client.from('profiles').insert({
      name: p.name,
      nickname: p.nickname,
      side: p.side,
      hand: p.hand,
      bio: p.bio || '',
      color_idx: p.colorIdx || 0,
      role: 'player'
    });
    if (error) throw error;
  }

  async function deleteProfile(pid) {
    if (multiGroupEnabled) {
      return removeGroupMember(activeGroupId, pid);
    }
    const { error } = await client.from('profiles').delete().eq('id', pid);
    if (error) throw error;
  }

  async function saveSettings(s) {
    if (multiGroupEnabled && activeGroupId) {
      const { error } = await client.rpc('update_group_settings', {
        p_group_id: activeGroupId,
        p_name: s.clubName,
        p_scoring_mode: s.scoringMode,
        p_court_theme: s.courtTheme,
        p_default_courts: s.defaultCourts
      });
      if (error) throw error;
      return;
    }
    const { error } = await client.from('club_settings').upsert({
      id: 1,
      club_name: s.clubName,
      scoring_mode: s.scoringMode,
      court_theme: s.courtTheme,
      default_courts: s.defaultCourts,
      updated_at: new Date().toISOString()
    });
    if (error) throw error;
  }

  async function updateCourtName(tId, courtIndex, newName, extra = {}) {
    const cleanCourts = Array.isArray(extra.courtNames) ? [...extra.courtNames] : [];
    cleanCourts[courtIndex] = newName;
    const packedCourts = packCourtNamesWithMeta(cleanCourts, {
      location: extra.location || '',
      finishedAt: extra.finishedAt || null,
      durationSec: typeof extra.durationSec === 'number' ? extra.durationSec : null
    });
    const { error: tErr } = await client.from('tournaments').update({ court_names: packedCourts }).eq('id', tId);
    if (tErr) throw tErr;
    const { error: mErr } = await client.from('matches')
      .update({ court_name: newName, updated_at: new Date().toISOString() })
      .eq('tournament_id', tId)
      .eq('court_index', courtIndex);
    if (mErr) throw mErr;
  }

  return {
    isEnabled: () => isEnabled,
    isMultiGroupEnabled: () => multiGroupEnabled,
    getUser: () => currentUser,
    getProfile: () => currentProfile,
    getGroups: () => myGroups,
    getActiveGroupId: () => activeGroupId,
    getConfig,
    init,
    pullAll,
    pullPublicTournament,
    setActiveGroup,
    getGroupPreviewByCode,
    createGroup,
    joinGroupByCode,
    createGuestPlayer,
    claimGuestProfile,
    setGroupMemberRole,
    removeGroupMember,
    leaveGroup,
    deleteGroup,
    regenerateInviteCode,
    signUp,
    signIn,
    signOut,
    createTournament,
    insertRound,
    updateMatch,
    updateTournamentStatus,
    updateCourtName,
    deleteTournament,
    updateProfile,
    addProfile,
    deleteProfile,
    saveSettings
  };
})();
