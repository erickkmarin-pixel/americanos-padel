// ============================================================
// PádelClub · Adaptador de Sincronización en Vivo con Supabase
// Se activa automáticamente si supabase-config.js tiene url y anonKey.
// ============================================================
window.PadelCloud = (function () {
  let client = null;
  let realtimeChannel = null;
  let reloadTimer = null;
  let currentUser = null;
  let currentProfile = null;
  let isEnabled = false;

  function getConfig() {
    const fileCfg = window.PADELCLUB_SUPABASE_CONFIG || {};
    let localCfg = {};
    try { localCfg = JSON.parse(localStorage.getItem('padelclub_supabase_override') || '{}'); } catch {}
    return {
      url: (fileCfg.url || localCfg.url || '').trim(),
      anonKey: (fileCfg.anonKey || localCfg.anonKey || '').trim()
    };
  }

  async function init(onStateUpdate, onAuthUpdate) {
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

      await pullAll(onStateUpdate, onAuthUpdate);

      client.auth.onAuthStateChange(async (_event, sess) => {
        currentUser = sess?.user || null;
        await syncAuthProfile(onAuthUpdate);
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
      reloadTimer = setTimeout(() => pullAll(onStateUpdate, onAuthUpdate), 250);
    };
    realtimeChannel = client
      .channel('padelclub-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tournaments' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'club_settings' }, scheduleReload)
      .subscribe();
  }

  async function syncAuthProfile(onAuthUpdate) {
    if (!client || !currentUser) {
      currentProfile = null;
      if (onAuthUpdate) onAuthUpdate({ role: 'viewer', playerId: null, email: null });
      return;
    }
    const { data } = await client.from('profiles').select('*').eq('user_id', currentUser.id).maybeSingle();
    currentProfile = data || null;
    if (onAuthUpdate) {
      onAuthUpdate({
        role: currentProfile?.role === 'admin' ? 'admin' : 'player',
        playerId: currentProfile?.id || null,
        email: currentUser.email || null
      });
    }
  }

  async function pullAll(onStateUpdate, onAuthUpdate) {
    if (!client) return null;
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

    const players = (pRes.data || []).map(p => ({
      id: p.id,
      userId: p.user_id,
      name: p.name,
      nickname: p.nickname || '',
      side: p.side || 'Indiferente',
      hand: p.hand || 'Diestro',
      bio: p.bio || '',
      photo: p.photo_url || null,
      colorIdx: p.color_idx || 0,
      isAdmin: p.role === 'admin',
      pin: '',
      joinedAt: (p.created_at || '').slice(0, 10)
    }));

    const matchesByT = new Map();
    (mRes.data || []).forEach(m => {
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

    (rRes.data || []).forEach(rr => {
      const rMap = matchesByT.get(rr.tournament_id);
      if (rMap && rMap.has(rr.round_number)) {
        rMap.get(rr.round_number).restIds.push(rr.player_id);
      }
    });

    const META_PREFIX = '__meta__:';
    const unpackCourtNamesAndMeta = (arr) => {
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
    };

    const tournaments = (tRes.data || []).map(t => {
      const rMap = matchesByT.get(t.id) || new Map();
      const rounds = [...rMap.values()].sort((a, b) => a.number - b.number);
      const { courtNames, meta } = unpackCourtNamesAndMeta(t.court_names || []);
      return {
        id: t.id,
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

    const s = sRes.data;
    const settings = {
      clubName: s?.club_name || 'PádelClub · Americano',
      adminPin: '1234',
      scoringMode: s?.scoring_mode || 'approval',
      courtTheme: s?.court_theme || 'wptBlue',
      defaultCourts: s?.default_courts || ['Cancha 1 · Central', 'Cancha 2 · Panorámica', 'Cancha 3 · Techada', 'Cancha 4 · Cristal']
    };

    if (onStateUpdate) onStateUpdate({ settings, players, tournaments });
    await syncAuthProfile(onAuthUpdate);
    return { settings, players, tournaments };
  }

  function packCourtNamesWithMeta(courtNames, meta) {
    const clean = (courtNames || []).filter(x => typeof x === 'string' && !x.startsWith('__meta__:'));
    const payload = {};
    if (meta?.location) payload.location = meta.location;
    if (meta?.finishedAt) payload.finishedAt = meta.finishedAt;
    if (typeof meta?.durationSec === 'number' && !isNaN(meta.durationSec)) payload.durationSec = Math.max(0, Math.floor(meta.durationSec));
    if (Object.keys(payload).length) clean.push('__meta__:' + JSON.stringify(payload));
    return clean;
  }

  function isMissingColumnError(err) {
    const msg = String(err?.message || '').toLowerCase();
    return err?.code === 'PGRST204' || err?.code === '42703' || msg.includes('schema cache') || msg.includes('column');
  }

  async function signUp(email, password, name) {
    const { data, error } = await client.auth.signUp({ email, password, options: { data: { name } } });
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
    let { data: tRow, error: tErr } = await client.from('tournaments').insert({
      ...baseRow,
      location: nt.location || '',
      finished_at: null,
      duration_sec: null
    }).select().single();
    if (tErr && isMissingColumnError(tErr)) {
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
    if (error && isMissingColumnError(error)) {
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
    const { error } = await client.from('profiles').delete().eq('id', pid);
    if (error) throw error;
  }

  async function saveSettings(s) {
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
    getUser: () => currentUser,
    getConfig,
    init,
    pullAll,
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
