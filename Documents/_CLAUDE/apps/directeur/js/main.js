// ── apps/directeur/js/main.js ─────────────────────────────────────
// Globals, auth, navigation, data loading, shared utilities
// Dépend de : shared/supabase.js (SB), shared/store.js (S),
//             shared/constants.js, shared/date-utils.js
// ─────────────────────────────────────────────────────────────────

// ── AUTH STUBS POUR L'ÉCRAN DE LOGIN ─────────────────────────────
window._appSetRole = function(r) {
  _role = r;
  var td = document.getElementById('ltab-dir');
  var tt = document.getElementById('ltab-drv');
  var dg = document.getElementById('drv-grp');
  if (td) td.classList.toggle('on', r === 'dir');
  if (tt) tt.classList.toggle('on', r === 'drv');
  if (dg) dg.style.display = (r === 'drv') ? 'block' : 'none';
};

window._appLogin = function() {
  var pwd = (document.getElementById('pwd') || {}).value || '';
  var err = document.getElementById('lerr');
  if (err) err.style.display = 'none';
  if (_role === 'dir' && pwd === 'admin') {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('dir-app').style.display = 'flex';
    initDir();
    return;
  }
  if (_role === 'drv') {
    var ds = (document.getElementById('drv-sel') || {}).value || '';
    if (!ds) { if (err) { err.textContent = 'Sélectionnez un chauffeur'; err.style.display = 'block'; } return; }
    var acc = driverAccounts[ds];
    if (!acc)               { if (err) { err.textContent = 'Compte introuvable';  err.style.display = 'block'; } return; }
    if (acc.active === false) { if (err) { err.textContent = 'Compte désactivé';   err.style.display = 'block'; } return; }
    if (acc.pwd !== pwd)    { if (err) { err.textContent = 'Mot de passe incorrect'; err.style.display = 'block'; } return; }
    currentDriver = null;
    for (var i = 0; i < PLANNING.length; i++) { if (PLANNING[i].id === ds) { currentDriver = PLANNING[i]; break; } }
    if (!currentDriver) { if (err) { err.textContent = 'Chauffeur introuvable'; err.style.display = 'block'; } return; }
    document.getElementById('login-screen').style.display = 'none';
    var da = document.getElementById('drv-app');
    da.style.display = 'flex'; da.style.flexDirection = 'column';
    initDrv();
    return;
  }
  if (err) { err.textContent = 'Identifiants incorrects'; err.style.display = 'block'; }
};

// ── VARIABLES GLOBALES ────────────────────────────────────────────
var LINE_DETAILS    = {};  // horaires détaillés par ligne (chargés depuis Supabase)
var REGULAR_LINES   = {};  // horaires lignes régulières
var SERVICES_HS     = {};  // services haute saison (chargés depuis Supabase)
var SERVICES_BS     = {};  // services basse saison
var SERVICE_TEMPLATES = {};
var _role           = 'dir';
var role            = 'dir';
var currentDriver   = null;
var weekOffset      = 0;
var editDrvId       = null;
var editUserId      = null;
var editVehId       = null;
var modalCtx        = {};
var _dashInterval   = null;
var serviceVersions = [];
var boardedPax      = {};
var gpsWatchId      = null;
var drvWeekOffset   = 0;
var activeVehicleSessions = [];

// ── LINE COLORS ───────────────────────────────────────────────────
// Note : LINE_COLORS est aussi dans shared/constants.js pour les autres apps.
// Cette version (directeur) prend le dessus car main.js se charge après constants.js.
var LINE_COLORS = {
  L1:'#2563EB', L2:'#059669', L3:'#D97706', L4:'#7C3AED',
  L5:'#0891B2', L6:'#DC2626', L7:'#9333EA', L8:'#EA580C',
  L9:'#16A34A', L10:'#2563EB', L11:'#64748B', L12:'#BE185D', L14:'#B45309',
  LIR:'#374151', '—':'#9CA3AF', TAD:'#E8622A', pause:'#9CA3AF'
};

function lineBadge(ln, size) {
  size = size || 22;
  var c   = LINE_COLORS[ln] || LINE_COLORS[(ln || '').toUpperCase()] || '#9CA3AF';
  var txt = (ln || '—').replace('pause', 'P').substring(0, 3);
  return '<span class="line-badge" style="background:' + c + ';width:' + size + 'px;height:' + size + 'px;font-size:' + (size > 22 ? 11 : 10) + 'px">' + txt + '</span>';
}

function lineColor(ln) {
  return LINE_COLORS[(ln || '').toUpperCase()] || LINE_COLORS[ln] || '#9CA3AF';
}

function rotChip(r, day) {
  var ln = getLn(r, day);
  var c  = lineColor(ln);
  var isTad = r.type === 'tad';
  return '<div class="rot-chip" style="background:' + c + '18;border:1px solid ' + c + '44;color:' + c + '">'
    + '<span style="width:14px;height:14px;border-radius:3px;background:' + c + ';display:inline-flex;align-items:center;justify-content:center;font-size:8px;font-weight:900;color:#fff;flex-shrink:0">' + ln.substring(0, 2) + '</span>'
    + '<span class="rot-chip-time">' + r.t + '</span>'
    + (isTad ? '<span style="font-size:8px;font-weight:800;color:var(--orange)">TAD</span>' : '')
    + '</div>';
}

// ── DONNÉES STATIQUES ─────────────────────────────────────────────
var TAD      = {};
var PLANNING = [];
var DAYS     = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

var JOURS_FERIES_2026 = [
  '2026-01-01', '2026-04-06', '2026-05-01', '2026-05-08',
  '2026-05-14', '2026-05-25', '2026-07-14', '2026-08-15',
  '2026-11-01', '2026-11-11', '2026-12-25'
];

// ── DONNÉES APPLICATIVES (avec fallback localStorage) ─────────────
var suiviServices  = S.get('suiviServices')  || [];
var SAISON_CONFIG  = S.get('saisonConfig')   || { haute: [{ from: '2026-06-15', to: '2026-09-13' }] };
var userDocs       = S.get('userDocs')       || [];
var reservations   = S.get('resa')           || [];
var users          = S.get('users')          || [
  { id:'u1', prenom:'Marie',   tel:'06 11 22 33 44', lines:['L6'], montee:'Belgodère Village',        descente:'Gare Routière Île-Rousse', notes:'',    created:Date.now() },
  { id:'u2', prenom:'Jean',    tel:'06 55 44 33 22', lines:['L8'], montee:'Lama',                    descente:'Gare Routière Île-Rousse', notes:'PMR', created:Date.now() },
  { id:'u3', prenom:'Antonia', tel:'07 12 34 56 78', lines:['L5'], montee:'Speloncatu',              descente:'Gare Routière Île-Rousse', notes:'',    created:Date.now() },
];
var driverProfiles = S.get('drvProfiles') || [
  { id:'christophe', name:'Christophe',      contrat:'CDI', permis:'D', fimo:'2024-06-01', fco:'2026-06-01', heures_contrat:30, semaines:[], leaves:[], sick_periods:[], leaves_total:30 },
  { id:'alex',       name:'Alex / Alexandre', contrat:'CDI', permis:'D', fimo:'2024-09-15', fco:'2026-09-15', heures_contrat:30, semaines:[], leaves:[], sick_periods:[], leaves_total:30 },
  { id:'dominique',  name:'Dominique',       contrat:'CDI', permis:'D', fimo:'2025-03-20', fco:'2027-03-20', heures_contrat:30, semaines:[], leaves:[], sick_periods:[], leaves_total:30 },
  { id:'lilian',     name:'Lilian',          contrat:'CDI', permis:'D', fimo:'2025-01-10', fco:'2027-01-10', heures_contrat:30, semaines:[], leaves:[], sick_periods:[], leaves_total:30 },
  { id:'pascal',     name:'Pascal',          contrat:'CDI', permis:'D', fimo:'2024-09-05', fco:'2026-09-05', heures_contrat:15, semaines:[], leaves:[], sick_periods:[], leaves_total:30 },
];
var vehicles = S.get('vehicles') || [
  { id:'v1', plate:'2A-111-AA', model:'Renault Master Van',     type:'van9',  km:45820,  ct_last:'2025-09-15', ct_period:12, extinguisher_last:'2026-01-10', extinguisher_period:12, speed_limiter_last:'2025-11-01', speed_limiter_period:12, tacho_last:'',         tacho_period:24, breathalyzer_last:'',         breathalyzer_period:12, available:true, unavail_from:'', unavail_to:'', maintenances:[], fuels:[], service_log:[] },
  { id:'v2', plate:'2A-222-BB', model:'Iveco Daily Van',        type:'van9',  km:38210,  ct_last:'2025-07-20', ct_period:12, extinguisher_last:'2025-12-01', extinguisher_period:12, speed_limiter_last:'2025-10-15', speed_limiter_period:12, tacho_last:'',         tacho_period:24, breathalyzer_last:'',         breathalyzer_period:12, available:true, unavail_from:'', unavail_to:'', maintenances:[], fuels:[], service_log:[] },
  { id:'v3', plate:'2A-333-CC', model:'Mercedes Sprinter Van',  type:'van9',  km:61500,  ct_last:'2025-11-10', ct_period:12, extinguisher_last:'2026-03-01', extinguisher_period:12, speed_limiter_last:'2026-01-20', speed_limiter_period:12, tacho_last:'',         tacho_period:24, breathalyzer_last:'',         breathalyzer_period:12, available:true, unavail_from:'', unavail_to:'', maintenances:[], fuels:[], service_log:[] },
  { id:'v4', plate:'2A-444-DD', model:'Setra S415 – Car 22pl',  type:'car22', km:198400, ct_last:'2026-04-01', ct_period:6,  extinguisher_last:'2026-02-15', extinguisher_period:12, speed_limiter_last:'2025-08-01', speed_limiter_period:12, tacho_last:'2025-06-01', tacho_period:24, breathalyzer_last:'2025-09-01', breathalyzer_period:12, available:true, unavail_from:'', unavail_to:'', maintenances:[], fuels:[], service_log:[] },
];
var appConfig = S.get('appConfig') || { leaves_default:30, weekImports:{}, lists:{} };
var demandStops = S.get('demandStops') || [
  { id:'ds1', line:'L2', name:'Saint-François', active:false },
  { id:'ds2', line:'L3', name:'Occiglioni',     active:false },
  { id:'ds3', line:'L3', name:'Pigna',          active:false },
  { id:'ds4', line:'L4', name:'Pigna',          active:false },
  { id:'ds5', line:'L4', name:'Occiglioni',     active:false },
];
var rotationCounts  = S.get('rotCounts')       || {};
var vehicleSessions = S.get('vehSessions')     || [];
var agents = S.get('agents') || [
  { id:'christophe', name:'Christophe',      active:true },
  { id:'alex',       name:'Alex / Alexandre', active:true },
  { id:'dominique',  name:'Dominique',       active:true },
  { id:'lilian',     name:'Lilian',          active:true },
  { id:'pascal',     name:'Pascal',          active:true },
];
var driverAccounts = S.get('driverAccounts') || {
  christophe: { pwd:'driver', active:true },
  alex:       { pwd:'driver', active:true },
  dominique:  { pwd:'driver', active:true },
  lilian:     { pwd:'driver', active:true },
  pascal:     { pwd:'driver', active:true },
};
var STOP_ALIASES = {};

// ── UTILITAIRES DATE (complément de date-utils.js) ────────────────
function localISOFromDate(d) {
  return d.getFullYear() + '-'
    + String(d.getMonth() + 1).padStart(2, '0') + '-'
    + String(d.getDate()).padStart(2, '0');
}

function fmtDateFull(d) {
  return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear();
}

function fmtISO(iso) {
  if (!iso) return '—';
  var p = iso.split('-');
  return p[2] + '/' + p[1] + '/' + p[0];
}

function getDateForDay(day, wo) {
  var base = getWeekBase(wo || 0);
  var idx  = DAYS.indexOf(day);
  if (idx < 0) return null;
  var d = new Date(base); d.setDate(d.getDate() + idx);
  return d.toLocaleDateString('fr-FR', { weekday:'long', day:'numeric', month:'long', year:'numeric' });
}

function getWeekKeyFromBase(base) {
  var w = isoWeekNumber(base);
  var y = isoWeekYear(base);
  return 'W' + w + '_' + y;
}

// ── UTILITAIRES ROTATION ──────────────────────────────────────────
function getTadLine(rot, day) {
  if (rot.tadLine) return rot.tadLine;
  if (rot.tadLine_by_day) return rot.tadLine_by_day[day] || null;
  return null;
}

function getLn(rot, day) {
  if (rot.ln) return rot.ln;
  if (rot.ln_by_day) return rot.ln_by_day[day] || '—';
  return '—';
}

function getArr(rot, day) {
  if (rot.arr && rot.arr !== 'voir case') return rot.arr;
  if (rot.arr_by_day) return rot.arr_by_day[day] || '—';
  return '—';
}

// ── UTILITAIRES CHAUFFEURS ────────────────────────────────────────
function sortDriversAlpha(arr) {
  return arr.slice().sort(function(a, b) {
    var na = (a.name || a.id || '').split('/')[0].trim().toLowerCase();
    var nb = (b.name || b.id || '').split('/')[0].trim().toLowerCase();
    return na.localeCompare(nb, 'fr');
  });
}

function countWorkDays(from, to) {
  var count = 0;
  var cur   = new Date(from);
  var end   = new Date(to);
  while (cur <= end) {
    var dow = cur.getDay();
    var iso = cur.toISOString().slice(0, 10);
    if (dow !== 0 && !JOURS_FERIES_2026.includes(iso)) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

function countDays(from, to) {
  var f = new Date(from), t = new Date(to);
  return Math.max(0, Math.ceil((t - f) / (1000 * 60 * 60 * 24)) + 1);
}

function driverLeavesUsed(dp) {
  return (dp.leaves || []).reduce(function(s, l) { return s + countWorkDays(l.from, l.to); }, 0);
}

function driverLeavesRemaining(dp) {
  return Math.max(0, (dp.leaves_total || appConfig.leaves_default) - driverLeavesUsed(dp));
}

function driverAvg12(dp) {
  var sem = (dp.semaines || []).slice(-12);
  if (!sem.length) return 0;
  return (sem.reduce(function(s, x) { return s + x.h; }, 0) / sem.length).toFixed(1);
}

function ctNextDate(lastStr, periodMonths) {
  if (!lastStr) return null;
  var d = new Date(lastStr);
  d.setMonth(d.getMonth() + periodMonths);
  return localISOFromDate(d);
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr) - new Date()) / (1000 * 60 * 60 * 24));
}

function daysUntilColor(days) {
  if (days === null) return 'var(--text3)';
  if (days < 0)   return 'var(--red)';
  if (days < 60)  return 'var(--orange)';
  return 'var(--green)';
}

function daysUntilTag(days) {
  if (days === null) return '<span class="tag grey">Non renseigné</span>';
  if (days < 0)      return '<span class="tag err">EXPIRÉ (' + Math.abs(days) + 'j)</span>';
  if (days < 60)     return '<span class="tag warn">' + days + 'j</span>';
  return '<span class="tag ok">' + days + 'j</span>';
}

function purgeOldUsers() {
  var oneYear = 365 * 24 * 60 * 60 * 1000;
  var before  = users.length;
  users = users.filter(function(u) { return !u.created || (Date.now() - u.created) < oneYear; });
  if (users.length < before) { save(); toast((before - users.length) + ' fiche(s) usager supprimée(s) (RGPD 1 an)', 'info'); }
}

function recordRotationCount(drvId, day, time, isoDate, count) {
  var k = drvId + '_' + day + '_' + time + '_' + isoDate;
  rotationCounts[k] = count;
  S.set('rotCounts', rotationCounts);
  sbSaveRotCount(k, count);
}

function syncVehicleKm() {
  vehicleSessions.forEach(function(session) {
    var v = vehicles.find(function(x) { return x.id === session.vehicleId; });
    if (v && session.km_end && session.km_end > v.km) v.km = session.km_end;
  });
}

// ── CHARGEMENT SUPABASE ───────────────────────────────────────────
async function loadAllFromSupabase() {
  try {
    toast('Chargement des données...', 'info');

    var [
      resaRows, userRows, drvRows, vehRows, agentRows,
      suiviRows, rcRows, dsRows, accRows, docsRows,
      cfgSaison, cfgApp, cfgImported,
      cfgTad, cfgLines, cfgPlanning, cfgServicesHS,
      cfgL1, cfgL2, cfgL3, cfgL4, cfgL5, cfgL6, cfgL7,
      cfgL8, cfgL9, cfgL10, cfgL11, cfgL12, cfgL14
    ] = await Promise.all([
      SB.select('reservations'),
      SB.select('usagers'),
      SB.select('driver_profiles'),
      SB.select('vehicles'),
      SB.select('agents'),
      SB.select('suivi_services'),
      SB.select('rotation_counts'),
      SB.select('demand_stops'),
      SB.select('driver_accounts'),
      SB.select('user_docs'),
      SB.getConfig('saisonConfig'),
      SB.getConfig('appConfig'),
      SB.getConfig('importedServices'),
      SB.getConfig('app_tad'),
      SB.getConfig('app_lines'),
      SB.getConfig('app_planning'),
      SB.getConfig('app_services_hs'),
      SB.getConfig('app_line_L1'),
      SB.getConfig('app_line_L2'),
      SB.getConfig('app_line_L3'),
      SB.getConfig('app_line_L4'),
      SB.getConfig('app_line_L5'),
      SB.getConfig('app_line_L6'),
      SB.getConfig('app_line_L7'),
      SB.getConfig('app_line_L8'),
      SB.getConfig('app_line_L9'),
      SB.getConfig('app_line_L10'),
      SB.getConfig('app_line_L11'),
      SB.getConfig('app_line_L12'),
      SB.getConfig('app_line_L14'),
      SB.getConfig('app_stop_aliases')
    ]);

    reservations = resaRows.map(function(r) {
      return {
        id:r.id, key:r.key, drvId:r.drv_id, day:r.day, time:r.time,
        tadLine:r.tad_line, tadId:r.tad_id, weekOffset:r.week_offset,
        prenom:r.prenom, pax:r.pax, montee:r.montee, descente:r.descente,
        tel:r.tel, date:r.iso_date, isoDate:r.iso_date, depTime:r.dep_time,
        stopTime:r.stop_time, ar:r.ar, type:r.type, ts:r.ts
      };
    });

    users = userRows.map(function(u) {
      return {
        id:u.user_id || u.id, prenom:u.prenom, tel:u.tel,
        lines:u.lines || [], montee:u.montee, descente:u.descente,
        notes:u.notes, created:new Date(u.created_at).getTime()
      };
    });

    driverProfiles = drvRows.map(function(d) {
      return {
        id:d.drv_id, name:d.name, contrat:d.contrat, permis:d.permis,
        fimo:d.fimo, fco:d.fco, heures_contrat:d.heures_contrat,
        leaves_total:d.leaves_total, note:d.note,
        leaves:d.leaves || [], sick_periods:d.sick_periods || [],
        semaines:d.semaines || [], _sbId:d.id
      };
    });

    vehicles = vehRows.map(function(v) {
      return {
        id:v.veh_id || v.id, plate:v.plate, model:v.model, type:v.type,
        km:v.km, ct_last:v.ct_last, ct_period:v.ct_period,
        extinguisher_last:v.extinguisher_last, extinguisher_period:v.extinguisher_period,
        speed_limiter_last:v.speed_limiter_last, speed_limiter_period:v.speed_limiter_period,
        tacho_last:v.tacho_last, tacho_period:v.tacho_period,
        breathalyzer_last:v.breathalyzer_last, breathalyzer_period:v.breathalyzer_period,
        available:v.available, unavail_from:v.unavail_from, unavail_to:v.unavail_to,
        maintenances:v.maintenances || [], fuels:v.fuels || [], service_log:v.service_log || []
      };
    });

    agents = agentRows.map(function(a) { return { id:a.drv_id, name:a.name, active:a.active }; });

    suiviServices = suiviRows.map(function(s) {
      return {
        drvId:s.drv_id, weekKey:s.week_key, weekLabel:s.week_label,
        service:s.service, heures_tot:s.heures_tot, days:s.days || {}
      };
    });

    rotationCounts = {};
    rcRows.forEach(function(r) { rotationCounts[r.rc_key] = r.count; });

    demandStops = dsRows.map(function(d) {
      return { id:d.stop_id, line:d.line, name:d.name, active:d.active };
    });

    driverAccounts = {};
    accRows.forEach(function(a) { driverAccounts[a.drv_id] = { pwd:a.pwd, active:a.active }; });

    userDocs = docsRows.map(function(d) {
      return { id:d.doc_id || d.id, title:d.title, category:d.category, content:d.content, tags:d.tags || [] };
    });

    if (cfgSaison) SAISON_CONFIG = cfgSaison;
    if (cfgApp) {
      appConfig = cfgApp;
      if (!appConfig.lists) appConfig.lists = {};
      var defaultLists = {
        contrats:  ['CDI', 'CDD', 'Interim', 'Saisonnier'],
        permis:    ['B', 'C', 'D', 'DE', 'EC'],
        doc_cats:  ['CCN', 'OSP', 'Réglementation', 'RH', 'Véhicules', 'Formation', 'Autre'],
        services:  ['A', 'B', 'C', 'D', 'E', 'A1', 'A2', 'A3', 'A*', 'B*', 'C*', 'D*', 'conge', 'maladie'],
        veh_types: ['van9', 'bus23', 'car22']
      };
      Object.keys(defaultLists).forEach(function(k) {
        if (!appConfig.lists[k]) appConfig.lists[k] = defaultLists[k];
      });
    }

    var LINE_DETAILS_MAP = {
      L1:cfgL1, L2:cfgL2, L3:cfgL3, L4:cfgL4, L5:cfgL5,
      L6:cfgL6, L7:cfgL7, L8:cfgL8, L9:cfgL9, L10:cfgL10,
      L11:cfgL11, L12:cfgL12, L14:cfgL14
    };
    Object.keys(LINE_DETAILS_MAP).forEach(function(lid) {
      var d = LINE_DETAILS_MAP[lid];
      if (d && d.sections) LINE_DETAILS[lid] = d;
    });

    var aliasData = await SB.getConfig('app_stop_aliases');
    if (aliasData) STOP_ALIASES = aliasData;

    if (cfgTad && Object.keys(cfgTad).length)       Object.assign(TAD, cfgTad);
    if (cfgLines && Object.keys(cfgLines).length)   Object.assign(REGULAR_LINES, cfgLines);
    if (cfgServicesHS && Object.keys(cfgServicesHS).length) Object.assign(SERVICES_HS, cfgServicesHS);

    if (cfgPlanning && cfgPlanning.length) {
      PLANNING.length = 0;
      cfgPlanning.forEach(function(p) { PLANNING.push(p); });
      populateDrvSel();
    }

    driverProfiles.forEach(function(dp) {
      var planEntry = PLANNING.find(function(p) { return p.id === dp.id; });
      if (planEntry && dp.name) planEntry.name = dp.name;
      var agentEntry = agents.find(function(a) { return a.id === dp.id; });
      if (agentEntry && dp.name) agentEntry.name = dp.name;
    });

    await loadServiceVersions();

    var svRows = await SB.select('service_versions');
    if (svRows && svRows.length) {
      svRows.forEach(function(sv) {
        if (sv.service_id && sv.rots) {
          SERVICES_HS[sv.service_id] = {
            label:sv.label || ('Service ' + sv.service_id),
            saison:sv.saison || 'haute', heuresHebdo:sv.heures_hebdo || '',
            days:sv.days || [], prise:sv.prise || {}, fin:sv.fin || {}, rots:sv.rots || []
          };
        }
      });
    }

    toast('Données chargées ✓', 'success');
    console.log('[SB] Données chargées:', {
      reservations:reservations.length, users:users.length,
      driverProfiles:driverProfiles.length, vehicles:vehicles.length
    });

  } catch (err) {
    console.error('[SB] Erreur chargement:', err);
    toast('⚠️ Supabase : ' + String((err && err.message) || err).slice(0, 80), 'error');
    loadFromLocalStorage();
  }
}

function loadFromLocalStorage() {
  var store = {
    get: function(k) { try { var r = localStorage.getItem('ab9_' + k); if (r) return JSON.parse(r); } catch(e) {} return null; }
  };
  reservations   = store.get('resa')           || [];
  users          = store.get('users')          || [];
  driverProfiles = store.get('drvProfiles')    || [];
  vehicles       = store.get('vehicles')       || [];
  agents         = store.get('agents')         || [];
  driverAccounts = store.get('driverAccounts') || {};
  suiviServices  = store.get('suiviServices')  || [];
  appConfig      = store.get('appConfig')      || { leaves_default:30, weekImports:{} };
  demandStops    = store.get('demandStops')    || [];
  userDocs       = store.get('userDocs')       || [];
  var rc = store.get('rotCounts') || {};
  rotationCounts = (typeof rc === 'object' && !Array.isArray(rc)) ? rc : {};
}

// ── SAUVEGARDE SUPABASE ───────────────────────────────────────────
async function saveAll() {
  try {
    for (var ri = 0; ri < reservations.length; ri++) {
      var resa = reservations[ri];
      if (!resa._saved) {
        await SB.upsert('reservations', {
          id:resa.id || undefined, key:resa.key, drv_id:resa.drvId, day:resa.day, time:resa.time,
          tad_line:resa.tadLine, tad_id:resa.tadId, week_offset:resa.weekOffset,
          prenom:resa.prenom, pax:resa.pax, montee:resa.montee, descente:resa.descente,
          tel:resa.tel, iso_date:resa.isoDate || resa.date, dep_time:resa.depTime,
          stop_time:resa.stopTime, ar:resa.ar, type:resa.type, ts:resa.ts
        }, 'key');
        resa._saved = true;
      }
    }
    for (var ui = 0; ui < users.length; ui++) {
      var u = users[ui];
      await SB.upsert('usagers', { user_id:u.id, prenom:u.prenom, tel:u.tel, lines:u.lines || [], montee:u.montee, descente:u.descente, notes:u.notes }, 'user_id');
    }
    for (var di = 0; di < driverProfiles.length; di++) {
      var dp = driverProfiles[di];
      await SB.upsert('driver_profiles', {
        drv_id:dp.id, name:dp.name, contrat:dp.contrat, permis:dp.permis,
        fimo:dp.fimo, fco:dp.fco, heures_contrat:dp.heures_contrat,
        leaves_total:dp.leaves_total, note:dp.note,
        leaves:dp.leaves || [], sick_periods:dp.sick_periods || [], semaines:dp.semaines || [],
        updated_at:new Date().toISOString()
      }, 'drv_id');
    }
    for (var vi = 0; vi < vehicles.length; vi++) {
      await sbSaveVehicle(vehicles[vi]);
    }
    await SB.setConfig('saisonConfig', SAISON_CONFIG);
    await SB.setConfig('appConfig',    appConfig);
    console.log('[SB] saveAll OK');
  } catch (err) {
    console.warn('[saveAll] erreur:', err);
  }
}

var save = saveAll;

// ── HELPERS SUPABASE (writes ciblés) ─────────────────────────────
async function sbAddResa(resa) {
  var row = await SB.upsert('reservations', {
    key:resa.key, drv_id:resa.drvId, day:resa.day, time:resa.time,
    tad_line:resa.tadLine, tad_id:resa.tadId, week_offset:resa.weekOffset,
    prenom:resa.prenom, pax:resa.pax, montee:resa.montee, descente:resa.descente,
    tel:resa.tel, iso_date:resa.isoDate || resa.date, dep_time:resa.depTime,
    stop_time:resa.stopTime, ar:resa.ar, type:resa.type, ts:resa.ts
  }, 'key');
  if (row) { resa.id = row.id; resa._saved = true; }
  return row;
}

async function sbDelResa(key) { return SB.delete('reservations', 'key', key); }

async function sbSaveRotCount(rcKey, count) {
  return SB.upsert('rotation_counts', { rc_key:rcKey, count:count, updated_at:new Date().toISOString() }, 'rc_key');
}

async function sbSaveVehicle(v) {
  return SB.upsert('vehicles', {
    veh_id:v.id, plate:v.plate, model:v.model, type:v.type, km:v.km,
    ct_last:v.ct_last, ct_period:v.ct_period,
    extinguisher_last:v.extinguisher_last, extinguisher_period:v.extinguisher_period,
    speed_limiter_last:v.speed_limiter_last, speed_limiter_period:v.speed_limiter_period,
    tacho_last:v.tacho_last, tacho_period:v.tacho_period,
    breathalyzer_last:v.breathalyzer_last, breathalyzer_period:v.breathalyzer_period,
    available:v.available, unavail_from:v.unavail_from, unavail_to:v.unavail_to,
    maintenances:v.maintenances || [], fuels:v.fuels || [], service_log:v.service_log || [],
    updated_at:new Date().toISOString()
  }, 'veh_id');
}

async function sbDeleteVehicle(vehId) { return SB.delete('vehicles', 'veh_id', vehId); }

async function sbSaveUser(u) {
  return SB.upsert('usagers', { user_id:u.id, prenom:u.prenom, tel:u.tel, lines:u.lines || [], montee:u.montee, descente:u.descente, notes:u.notes }, 'user_id');
}

async function sbDeleteUser(userId) { return SB.delete('usagers', 'user_id', userId); }

async function sbSaveConfig() {
  await SB.setConfig('saisonConfig', SAISON_CONFIG);
  await SB.setConfig('appConfig',    appConfig);
}

async function sbSaveDemandStop(ds) {
  return SB.upsert('demand_stops', { stop_id:ds.id, line:ds.line, name:ds.name, active:ds.active }, 'stop_id');
}

async function sbDeleteDemandStop(stopId) { return SB.delete('demand_stops', 'stop_id', stopId); }

async function sbSaveDriverAccount(drvId, acc) {
  return SB.upsert('driver_accounts', { drv_id:drvId, pwd:acc.pwd, active:acc.active }, 'drv_id');
}

async function sbSaveDrvProfile(dp) {
  return SB.upsert('driver_profiles', {
    drv_id:dp.id, name:dp.name, contrat:dp.contrat, permis:dp.permis,
    fimo:dp.fimo, fco:dp.fco, heures_contrat:dp.heures_contrat,
    leaves_total:dp.leaves_total, note:dp.note,
    leaves:dp.leaves || [], sick_periods:dp.sick_periods || [], semaines:dp.semaines || [],
    updated_at:new Date().toISOString()
  }, 'drv_id');
}

async function sbSaveSuivi(entry) {
  return SB.upsert('suivi_services', {
    drv_id:entry.drvId, week_key:entry.weekKey, week_label:entry.weekLabel,
    service:entry.service, heures_tot:entry.heures_tot, days:entry.days || {}
  }, 'drv_id,week_key');
}

// ── STATS ─────────────────────────────────────────────────────────
function updateStats() {
  var total = reservations.length;
  var pax   = reservations.reduce(function(s, r) { return s + parseInt(r.pax || 1); }, 0);
  if (document.getElementById('s-resa')) document.getElementById('s-resa').textContent = total;
  if (document.getElementById('s-pax'))  document.getElementById('s-pax').textContent  = pax;
}

// ── LÉGENDE PLANNING ──────────────────────────────────────────────
function renderPlanningLegend() {
  var el = document.getElementById('planning-legend'); if (!el) return;
  var reg = ['L1', 'L2', 'L3', 'L4', 'L11', 'LIR'];
  var tad = ['L5', 'L6', 'L7', 'L8', 'L9', 'L10', 'L12', 'L14'];
  var html = '<span style="font-size:10px;font-weight:800;color:var(--text2);text-transform:uppercase;letter-spacing:.5px;margin-right:4px">Régulières :</span>';
  reg.forEach(function(l) {
    html += '<span style="display:inline-flex;align-items:center;gap:4px;font-size:10px;font-weight:700;color:var(--text2);margin-right:6px"><span style="width:16px;height:16px;border-radius:3px;background:' + lineColor(l) + ';display:inline-block;flex-shrink:0"></span>' + l + '</span>';
  });
  html += '<span style="width:1px;height:16px;background:var(--border);margin:0 6px;flex-shrink:0"></span>';
  html += '<span style="font-size:10px;font-weight:800;color:var(--orange);margin-right:4px">TAD :</span>';
  tad.forEach(function(l) {
    html += '<span style="display:inline-flex;align-items:center;gap:4px;font-size:10px;font-weight:700;color:var(--text2);margin-right:6px"><span style="width:16px;height:16px;border-radius:3px;background:' + lineColor(l) + ';display:inline-block;flex-shrink:0"></span>' + l + '</span>';
  });
  el.innerHTML = html;
}

// ── USAGERS ───────────────────────────────────────────────────────
function renderUsers() {
  var q  = ((document.getElementById('user-search') || {}).value || '').toLowerCase();
  var el = document.getElementById('users-list'); if (!el) return;
  var filtered = users.filter(function(u) { return (u.prenom + ' ' + (u.tel || '')).toLowerCase().includes(q); });
  if (!filtered.length) {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">👥</div><b>Aucun usager</b></div>';
    return;
  }
  el.innerHTML = filtered.map(function(u) {
    return '<div class="user-item" onclick="openUserModal(\'' + u.id + '\')">'
      + '<div class="user-av">' + u.prenom[0] + '</div>'
      + '<div style="flex:1">'
      + '<div style="font-weight:800;font-size:13px">' + u.prenom + '</div>'
      + '<div style="font-size:11px;color:var(--text2);font-weight:600">' + ((u.lines || []).join(', ') || '—') + ' · ' + (u.tel || '—') + '</div>'
      + '<div style="font-size:10px;color:var(--text3)">' + (u.montee || '?') + ' → ' + (u.descente || '?') + (u.notes ? ' · ' + u.notes : '') + '</div>'
      + '</div>'
      + '<div style="font-size:10px;color:var(--text3)">' + (u.created ? new Date(u.created).toLocaleDateString('fr-FR') : '') + '</div>'
      + '<button class="btn-sm red" onclick="event.stopPropagation();delUser(\'' + u.id + '\')">✕</button>'
      + '</div>';
  }).join('');
}

function fillStopDropdowns(mId, dId, line, isAM) {
  if (isAM === undefined) isAM = true;
  var tl = TAD[line]; if (!tl) return;
  var stops = tl.stops.filter(function(s) { var t = isAM ? s.dep_am : s.dep_pm; return t && t !== 'ND'; });
  [mId, dId].forEach(function(id) {
    var el = document.getElementById(id); if (!el) return;
    el.innerHTML = '<option value="">-- Arrêt --</option>'
      + stops.map(function(s) { return '<option value="' + s.name + '">' + s.name + ' (' + (isAM ? s.dep_am : s.dep_pm) + ')</option>'; }).join('');
  });
}

function populateDrvSel() {
  var sel = document.getElementById('drv-sel'); if (!sel) return;
  var active = sortDriversAlpha(driverProfiles.filter(function(dp) {
    var acc = driverAccounts[dp.id];
    return !acc || acc.active !== false;
  }));
  sel.innerHTML = '<option value="">-- Sélectionner --</option>'
    + active.map(function(dp) { return '<option value="' + dp.id + '">' + dp.name + '</option>'; }).join('');
}

function populateAllVehicleSels() {
  var avail = vehicles.filter(function(v) { return v.available; });
  var opts  = '<option value="">-- Choisir --</option>'
    + avail.map(function(v) { return '<option value="' + v.id + '">' + v.plate + ' – ' + v.model + ' (' + v.km.toLocaleString() + 'km)</option>'; }).join('');
  ['drv-vehicle-sel', 'drv-vehicle-sel2'].forEach(function(id) {
    var sel = document.getElementById(id); if (sel) sel.innerHTML = opts;
  });
}

// ── GESTION COMPTES CHAUFFEURS ────────────────────────────────────
function renderDriverAccounts() {
  var el = document.getElementById('driver-accounts-panel'); if (!el) return;
  var drvs = sortDriversAlpha(driverProfiles);
  el.innerHTML = '<div class="fsect" style="margin-top:14px">Gestion des comptes chauffeurs</div>'
    + '<table class="tbl"><thead><tr><th>Chauffeur</th><th>Mot de passe</th><th>Statut</th><th>Actions</th></tr></thead><tbody>'
    + drvs.map(function(dp) {
        var acc = driverAccounts[dp.id] || { pwd:'driver', active:true };
        return '<tr><td><b>' + dp.name + '</b></td>'
          + '<td><div style="display:flex;align-items:center;gap:6px">'
          + '<input type="text" id="pwd-' + dp.id + '" value="' + acc.pwd + '" style="width:110px;padding:4px 8px;border:2px solid var(--border);border-radius:6px;font-family:DM Mono,monospace;font-size:12px">'
          + '<button class="btn-sm grn" onclick="saveDrvPwd(\'' + dp.id + '\')">💾</button>'
          + '</div></td>'
          + '<td><span class="tag ' + (acc.active ? 'ok' : 'err') + '">' + (acc.active ? 'Actif' : 'Désactivé') + '</span></td>'
          + '<td><button class="btn-sm ' + (acc.active ? 'red' : 'grn') + '" onclick="toggleDrvAccount(\'' + dp.id + '\')">' + (acc.active ? 'Désactiver' : 'Activer') + '</button></td>'
          + '</tr>';
      }).join('')
    + '</tbody></table>';
}

function saveDrvPwd(drvId) {
  var input = document.getElementById('pwd-' + drvId); if (!input) return;
  var pwd = input.value.trim();
  if (!pwd) { toast('Mot de passe vide', 'error'); return; }
  if (!driverAccounts[drvId]) driverAccounts[drvId] = { pwd:'driver', active:true };
  driverAccounts[drvId].pwd = pwd;
  sbSaveDriverAccount(drvId, driverAccounts[drvId]);
  toast('Mot de passe de ' + drvId + ' mis à jour ✓', 'success');
}

function toggleDrvAccount(drvId) {
  if (!driverAccounts[drvId]) driverAccounts[drvId] = { pwd:'driver', active:true };
  driverAccounts[drvId].active = !driverAccounts[drvId].active;
  sbSaveDriverAccount(drvId, driverAccounts[drvId]);
  renderDriverAccounts();
  toast('Compte ' + (driverAccounts[drvId].active ? 'activé' : 'désactivé'), 'success');
}

// ── MODALS USAGERS ────────────────────────────────────────────────
function openUserModal(uid) {
  uid = uid || null;
  editUserId = uid;
  var u = users.find(function(x) { return x.id === uid; }) || {};
  document.getElementById('um-title').textContent = uid ? 'Modifier usager' : 'Nouvel usager';
  document.getElementById('um-prenom').value   = u.prenom   || '';
  document.getElementById('um-tel').value      = u.tel      || '';
  document.getElementById('um-montee').value   = u.montee   || '';
  document.getElementById('um-descente').value = u.descente || '';
  document.getElementById('um-notes').value    = u.notes    || '';
  var ls = document.getElementById('um-line');
  for (var i = 0; i < ls.options.length; i++) ls.options[i].selected = (u.lines || []).includes(ls.options[i].value);
  openModal('user-modal');
}

function saveUser() {
  var prenom = document.getElementById('um-prenom').value.trim();
  if (!prenom) { toast('Prénom requis', 'error'); return; }
  var lines = Array.from(document.getElementById('um-line').selectedOptions).map(function(o) { return o.value; });
  var obj = {
    id:editUserId || 'u' + Date.now(), prenom:prenom,
    tel:document.getElementById('um-tel').value.trim(),
    montee:document.getElementById('um-montee').value.trim(),
    descente:document.getElementById('um-descente').value.trim(),
    notes:document.getElementById('um-notes').value.trim(),
    lines:lines,
    created:editUserId ? ((users.find(function(u) { return u.id === editUserId; }) || {}).created || Date.now()) : Date.now()
  };
  if (editUserId) { var i = users.findIndex(function(u) { return u.id === editUserId; }); if (i >= 0) users[i] = obj; }
  else users.push(obj);
  sbSaveUser(obj);
  renderUsers();
  closeModal('user-modal');
  toast(obj.prenom + ' enregistré', 'success');
}

function delUser(uid) {
  users = users.filter(function(u) { return u.id !== uid; });
  sbDeleteUser(uid);
  renderUsers();
  toast('Usager supprimé', 'success');
}

function searchUserForResa() {
  var q  = document.getElementById('rm-search').value.toLowerCase();
  var el = document.getElementById('rm-user-results');
  if (!q || q.length < 2) { el.innerHTML = ''; return; }
  var found = users.filter(function(u) { return u.prenom.toLowerCase().includes(q); }).slice(0, 6);
  if (!found.length) { el.innerHTML = ''; return; }
  el.innerHTML = '<div class="user-suggest">'
    + found.map(function(u) {
        return '<div class="user-suggest-item" onclick="fillResaUser(\'' + u.id + '\')"><b>' + u.prenom + '</b> · ' + (u.tel || '') + ' · ' + ((u.lines || []).join(',')) + '</div>';
      }).join('')
    + '</div>';
}

function fillResaUser(uid) {
  var u = users.find(function(x) { return x.id === uid; }); if (!u) return;
  document.getElementById('rm-prenom').value = u.prenom;
  document.getElementById('rm-tel').value    = u.tel || '';
  var isAM = modalCtx.tadId === 'am' || modalCtx.tadId === 'l10am';
  var sm = document.getElementById('rm-montee'), sd = document.getElementById('rm-descente');
  if (u.montee)   { for (var i = 0; i < sm.options.length; i++) { if (sm.options[i].value === u.montee)   { sm.value = u.montee;   break; } } }
  if (u.descente) { for (var j = 0; j < sd.options.length; j++) { if (sd.options[j].value === u.descente) { sd.value = u.descente; break; } } }
  document.getElementById('rm-user-results').innerHTML = '';
  document.getElementById('rm-search').value = '';
  toast(u.prenom + ' chargé', 'success');
}

// ── MODALS CHAUFFEURS ─────────────────────────────────────────────
function openDrvModal(did) {
  editDrvId = did;
  var dp    = driverProfiles.find(function(x) { return x.id === did; }) || {};
  var fcoD  = dp.fco ? daysUntil(dp.fco) : null;
  document.getElementById('dm-title').textContent = 'Modifier : ' + dp.name;
  document.getElementById('dm-sub').textContent   = 'Contrat ' + dp.heures_contrat + 'h/sem';
  document.getElementById('drv-modal-body').innerHTML =
    '<button class="btn-back" onclick="openDrvFiche(\'' + did + '\')">← Retour à la consultation</button>'
    + '<div class="form-row">'
    + '<div class="fg"><label>Nom/Prénom</label><input id="dm-name" value="' + (dp.name || '') + '"></div>'
    + '<div class="fg"><label>Contrat</label><select id="dm-contrat">'
    + ((appConfig.lists || {}).contrats || ['CDI', 'CDD', 'Interim']).map(function(c) { return '<option' + (dp.contrat === c ? ' selected' : '') + '>' + c + '</option>'; }).join('')
    + '</select></div></div>'
    + '<div class="form-row">'
    + '<div class="fg"><label>Heures contractuelles/sem</label><input type="number" id="dm-hc" value="' + (dp.heures_contrat || 35) + '"></div>'
    + '<div class="fg"><label>Type de permis</label><select id="dm-permis">'
    + ((appConfig.lists || {}).permis || ['B', 'C', 'D', 'DE', 'EC']).map(function(p) { return '<option' + (dp.permis === p ? ' selected' : '') + '>' + p + '</option>'; }).join('')
    + '</select></div></div>'
    + '<div class="form-row">'
    + '<div class="fg"><label>Date FIMO</label><input type="date" id="dm-fimo" value="' + (dp.fimo || '') + '"></div>'
    + '<div class="fg"><label>Expiration FCO ' + (fcoD !== null ? daysUntilTag(fcoD) : '') + '</label><input type="date" id="dm-fco" value="' + (dp.fco || '') + '"></div>'
    + '</div>';
  openModal('drv-modal');
}

function saveDrvModal() {
  var dp = driverProfiles.find(function(x) { return x.id === editDrvId; }); if (!dp) return;
  dp.name           = (document.getElementById('dm-name')    || {}).value || dp.name;
  dp.contrat        = (document.getElementById('dm-contrat') || {}).value || dp.contrat;
  dp.permis         = (document.getElementById('dm-permis')  || {}).value || dp.permis;
  dp.fimo           = (document.getElementById('dm-fimo')    || {}).value || dp.fimo;
  dp.fco            = (document.getElementById('dm-fco')     || {}).value || dp.fco;
  dp.heures_contrat = parseFloat((document.getElementById('dm-hc') || {}).value) || dp.heures_contrat;
  var planEntry  = PLANNING.find(function(p) { return p.id === editDrvId; });
  if (planEntry)  planEntry.name = dp.name;
  var agentEntry = agents.find(function(a) { return a.id === editDrvId; });
  if (agentEntry) agentEntry.name = dp.name;
  sbSaveDrvProfile(dp).then(function(r) { if (!r) toast('Erreur sauvegarde Supabase', 'error'); });
  renderDrivers();
  renderPlanning();
  closeModal('drv-modal');
  toast('Fiche enregistrée ✓', 'success');
}

function addLeave(did) {
  var dp   = driverProfiles.find(function(x) { return x.id === did; });
  var from = (document.getElementById('dm-lf') || {}).value;
  var to   = (document.getElementById('dm-lt') || {}).value;
  if (!from || !to) { toast('Dates requises', 'error'); return; }
  var d   = countWorkDays(from, to);
  var rem = driverLeavesRemaining(dp);
  if (d > rem) { toast('Solde insuffisant (' + rem + 'j restants, ' + d + 'j demandés)', 'error'); return; }
  dp.leaves = dp.leaves || [];
  dp.leaves.push({ from:from, to:to });
  sbSaveDrvProfile(dp);
  openDrvFiche(did);
}

function removeLeave(did, idx) {
  var dp = driverProfiles.find(function(x) { return x.id === did; });
  dp.leaves.splice(idx, 1);
  sbSaveDrvProfile(dp);
  openDrvFiche(did);
}

function addSick(did) {
  var dp   = driverProfiles.find(function(x) { return x.id === did; });
  var from = (document.getElementById('dm-sf') || {}).value;
  var to   = (document.getElementById('dm-st') || {}).value;
  if (!from || !to) { toast('Dates requises', 'error'); return; }
  dp.sick_periods = dp.sick_periods || [];
  dp.sick_periods.push({ from:from, to:to });
  sbSaveDrvProfile(dp);
  openDrvFiche(did);
}

function removeSick(did, idx) {
  var dp = driverProfiles.find(function(x) { return x.id === did; });
  dp.sick_periods.splice(idx, 1);
  sbSaveDrvProfile(dp);
  openDrvFiche(did);
}

function addWeekHours(did) {
  var dp   = driverProfiles.find(function(x) { return x.id === did; });
  var week = (document.getElementById('dm-hw') || {}).value;
  var h    = parseFloat((document.getElementById('dm-hh') || {}).value);
  if (!week || isNaN(h)) { toast('Semaine et heures requises', 'error'); return; }
  dp.semaines = dp.semaines || [];
  var ex = dp.semaines.findIndex(function(s) { return s.week === week; });
  if (ex >= 0) dp.semaines[ex].h = h; else dp.semaines.push({ week:week, h:h });
  sbSaveDrvProfile(dp);
  openDrvFiche(did);
}

function removeHours(did, idx) {
  var dp = driverProfiles.find(function(x) { return x.id === did; });
  dp.semaines.splice(idx, 1);
  sbSaveDrvProfile(dp);
  openDrvFiche(did);
}

function purgeHours(did) {
  var dp     = driverProfiles.find(function(x) { return x.id === did; });
  var cutoff = new Date(); cutoff.setFullYear(cutoff.getFullYear() - 3);
  var cutStr = cutoff.toISOString().slice(0, 7).replace('-', 'W');
  dp.semaines = (dp.semaines || []).filter(function(s) { return s.week > cutStr; });
  sbSaveDrvProfile(dp);
  openDrvFiche(did);
  toast('Historique > 3 ans supprimé', 'info');
}

function renderLeaves(dp) {
  return (dp.leaves || []).slice().reverse().map(function(l, ri) {
    var i = dp.leaves.length - 1 - ri;
    var d = countWorkDays(l.from, l.to);
    return '<div class="hist-item"><div class="hi-dates">' + l.from + ' → ' + l.to + '</div><div class="hi-days">' + d + 'j ouvrés</div><button class="btn-sm red" onclick="removeLeave(\'' + dp.id + '\',' + i + ')">✕</button></div>';
  }).join('') || '<div style="font-size:12px;color:var(--text3)">Aucun congé</div>';
}

function renderSick(dp) {
  return (dp.sick_periods || []).slice().reverse().map(function(s, ri) {
    var i = dp.sick_periods.length - 1 - ri;
    return '<div class="hist-item"><div class="hi-dates">' + s.from + ' → ' + s.to + '</div><button class="btn-sm red" onclick="removeSick(\'' + dp.id + '\',' + i + ')">✕</button></div>';
  }).join('') || '<div style="font-size:12px;color:var(--text3)">Aucun arrêt maladie</div>';
}

function renderHours(dp) {
  var sem = (dp.semaines || []).slice().reverse();
  if (!sem.length) return '<div style="font-size:12px;color:var(--text3)">Aucune semaine renseignée</div>';
  return '<table class="tbl"><thead><tr><th>Semaine</th><th>Heures</th><th>Écart contrat</th><th></th></tr></thead><tbody>'
    + sem.map(function(s, ri) {
        var i    = dp.semaines.length - 1 - ri;
        var diff = s.h - dp.heures_contrat;
        return '<tr><td style="font-family:\'DM Mono\',monospace">' + s.week + '</td>'
          + '<td style="color:var(--green);font-weight:800">' + s.h + 'h</td>'
          + '<td style="' + (diff < 0 ? 'color:var(--red)' : 'color:var(--green)') + ';font-weight:700">' + (diff >= 0 ? '+' : '') + diff.toFixed(1) + 'h</td>'
          + '<td><button class="btn-sm red" onclick="removeHours(\'' + dp.id + '\',' + i + ')">✕</button></td></tr>';
      }).join('')
    + '</tbody></table>';
}

// ── MODALS VÉHICULES ──────────────────────────────────────────────
function openVehModal(vid) {
  editVehId = vid;
  var v = vehicles.find(function(x) { return x.id === vid; }) || {};
  document.getElementById('vm-title').textContent = 'Modifier : ' + v.plate;
  document.getElementById('vm-sub').textContent   = v.model;
  document.getElementById('veh-modal-body').innerHTML =
    '<button class="btn-back" onclick="openVehFiche(\'' + vid + '\')">← Retour à la consultation</button>'
    + '<div class="form-row"><div class="fg"><label>Immatriculation</label><input id="vm-plate" value="' + (v.plate || '') + '"></div><div class="fg"><label>Modèle</label><input id="vm-model" value="' + (v.model || '') + '"></div></div>'
    + '<div class="form-row c3">'
    + '<div class="fg"><label>Type</label><select id="vm-type"><option value="van9"' + (v.type === 'van9' ? ' selected' : '') + '>🚐 Van 9 places</option><option value="bus23"' + (v.type === 'bus23' ? ' selected' : '') + '>🚌 Bus 23 places</option><option value="car22"' + (v.type === 'car22' ? ' selected' : '') + '>🚌 Car 22 places</option></select></div>'
    + '<div class="fg"><label>Km actuel</label><input type="number" id="vm-km" value="' + (v.km || 0) + '"></div>'
    + '<div class="fg"><label>Disponible</label><br><label class="toggle-sw"><input type="checkbox" id="vm-avail"' + (v.available ? ' checked' : '') + '><span class="toggle-sl"></span></label></div>'
    + '</div>'
    + '<div class="form-row"><div class="fg"><label>Indisponible du</label><input type="date" id="vm-uf" value="' + (v.unavail_from || '') + '"></div><div class="fg"><label>Au</label><input type="date" id="vm-ut" value="' + (v.unavail_to || '') + '"></div></div>'
    + '<hr class="divider"><div class="fsect">Contrôles (date dernière réalisation)</div>'
    + '<div class="form-row"><div class="fg"><label>CT (' + (v.ct_period || 12) + 'mois)</label><input type="date" id="vm-ct" value="' + (v.ct_last || '') + '"></div><div class="fg"><label>Extincteur (12m)</label><input type="date" id="vm-ext" value="' + (v.extinguisher_last || '') + '"></div></div>'
    + '<div class="form-row"><div class="fg"><label>Limiteur vitesse (12m)</label><input type="date" id="vm-sl" value="' + (v.speed_limiter_last || '') + '"></div><div class="fg"><label>Chronotachygraphe (24m)</label><input type="date" id="vm-tc" value="' + (v.tacho_last || '') + '"></div></div>'
    + '<div class="fg"><label>Éthylotest (12m)</label><input type="date" id="vm-ba" value="' + (v.breathalyzer_last || '') + '" style="max-width:280px"></div>';
  openModal('veh-modal');
}

function saveVehModal() {
  var v = vehicles.find(function(x) { return x.id === editVehId; }); if (!v) return;
  v.plate              = (document.getElementById('vm-plate') || {}).value || v.plate;
  v.model              = (document.getElementById('vm-model') || {}).value || v.model;
  v.type               = (document.getElementById('vm-type')  || {}).value || v.type;
  v.km                 = parseInt((document.getElementById('vm-km') || {}).value) || v.km;
  v.available          = (document.getElementById('vm-avail') || {}).checked;
  v.unavail_from       = (document.getElementById('vm-uf')    || {}).value || '';
  v.unavail_to         = (document.getElementById('vm-ut')    || {}).value || '';
  v.ct_last            = (document.getElementById('vm-ct')    || {}).value || '';
  v.extinguisher_last  = (document.getElementById('vm-ext')   || {}).value || '';
  v.speed_limiter_last = (document.getElementById('vm-sl')    || {}).value || '';
  v.tacho_last         = (document.getElementById('vm-tc')    || {}).value || '';
  v.breathalyzer_last  = (document.getElementById('vm-ba')    || {}).value || '';
  v.ct_period          = v.type === 'car22' ? 6 : 12;
  sbSaveVehicle(v).then(function(r) { if (!r) toast('Erreur sauvegarde Supabase', 'error'); });
  renderVehicles();
  closeModal('veh-modal');
  toast('Véhicule enregistré ✓', 'success');
}

function addNewVehicle() {
  var plate = prompt('Immatriculation (ex: 2A-555-EE)'); if (!plate) return;
  var model = prompt('Modèle', 'Renault Master') || 'Renault Master';
  var v = { id:'v' + Date.now(), plate:plate, model:model, type:'van9', km:0, ct_last:'', ct_period:12, extinguisher_last:'', extinguisher_period:12, speed_limiter_last:'', speed_limiter_period:12, tacho_last:'', tacho_period:24, breathalyzer_last:'', breathalyzer_period:12, available:true, unavail_from:'', unavail_to:'', maintenances:[], fuels:[], service_log:[] };
  vehicles.push(v);
  sbSaveVehicle(v);
  renderVehicles();
  toast('Véhicule ajouté', 'success');
}

// ── AUTH & NAVIGATION ─────────────────────────────────────────────
function setRole(r) {
  _role = r;
  var td = document.getElementById('tab-dir');
  var tt = document.getElementById('tab-drv');
  var dg = document.getElementById('drv-grp');
  if (td) { td.style.background = r === 'dir' ? '#1A6B3C' : 'transparent'; td.style.color = r === 'dir' ? '#fff' : '#4A6652'; }
  if (tt) { tt.style.background = r === 'drv' ? '#1A6B3C' : 'transparent'; tt.style.color = r === 'drv' ? '#fff' : '#4A6652'; }
  if (dg) dg.style.display = r === 'drv' ? 'block' : 'none';
}

function doLogin() {
  var pwd = document.getElementById('pwd').value;
  var err = document.getElementById('login-err');
  if (err) err.style.display = 'none';
  if (_role === 'dir' && pwd === 'admin') {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('dir-app').style.display = 'flex';
    initDir();
    return;
  }
  if (_role === 'drv') {
    var ds  = document.getElementById('drv-sel').value;
    if (!ds) { if (err) { err.textContent = 'Sélectionnez un chauffeur'; err.style.display = 'block'; } return; }
    var acc = driverAccounts[ds];
    if (!acc)              { if (err) { err.textContent = 'Compte introuvable';     err.style.display = 'block'; } return; }
    if (acc.active === false) { if (err) { err.textContent = 'Compte désactivé';    err.style.display = 'block'; } return; }
    if (acc.pwd !== pwd)   { if (err) { err.textContent = 'Mot de passe incorrect'; err.style.display = 'block'; } return; }
    currentDriver = null;
    for (var i = 0; i < PLANNING.length; i++) { if (PLANNING[i].id === ds) { currentDriver = PLANNING[i]; break; } }
    if (!currentDriver) { if (err) { err.textContent = 'Chauffeur introuvable'; err.style.display = 'block'; } return; }
    document.getElementById('login-screen').style.display = 'none';
    var dda = document.getElementById('drv-app');
    dda.style.display = 'flex'; dda.style.flexDirection = 'column';
    initDrv();
    return;
  }
  if (err) { err.textContent = 'Identifiants incorrects'; err.style.display = 'block'; }
}

function login()  { doLogin(); }
function logout() { location.reload(); }
function changeWeek(dir) { weekOffset += dir; renderPlanning(); }

function initDir() {
  loadAllFromSupabase().then(function() {
    renderDashboard();
    renderPlanning();
    renderDriverAccounts();
    renderUsers();
    renderDrivers();
    renderVehicles();
    renderConfig();
    updateStats();
  });
  renderDashboard();
  if (_dashInterval) clearInterval(_dashInterval);
  _dashInterval = setInterval(function() {
    var dash = document.getElementById('pg-dashboard');
    if (dash && dash.classList.contains('active')) renderDashboard();
  }, 60000);
}

function showPg(id, el) {
  document.querySelectorAll('.pg').forEach(function(p)  { p.classList.remove('active'); });
  document.querySelectorAll('.ni').forEach(function(n) { n.classList.remove('active'); });
  var pg = document.getElementById('pg-' + id);
  if (pg) pg.classList.add('active');
  if (el) el.classList.add('active');
  if (id === 'dashboard')    renderDashboard();
  if (id === 'stats')        renderStats();
  if (id === 'reservations') renderResaOverview();
  if (id === 'usagers')      renderUsers();
  if (id === 'chauffeurs')   renderDrivers();
  if (id === 'vehicules')    renderVehicles();
  if (id === 'horaires-dir') renderHorairesDir();
  if (id === 'config')       renderConfig();
  if (id === 'suivi')        renderSuivi();
  if (id === 'docs')         renderDocs();
}

function openModal(id)  { var m = document.getElementById(id); if (m) m.classList.add('open'); }
function closeModal(id) { var m = document.getElementById(id); if (m) m.classList.remove('open'); }

function toast(msg, type) {
  type = type || 'success';
  var t = document.createElement('div');
  t.className   = 'toast ' + type;
  t.textContent = msg;
  var container = document.getElementById('toasts');
  if (container) container.appendChild(t);
  setTimeout(function() { if (t.parentNode) t.parentNode.removeChild(t); }, 3500);
}

// ── VERSIONS DE SERVICES ──────────────────────────────────────────
async function loadServiceVersions() {
  try {
    var rows     = await SB.select('service_versions', 'order=valid_from.asc');
    serviceVersions = rows;
    console.log('[SB] service_versions chargées:', rows.length);
  } catch (e) {
    console.warn('[SB] service_versions non disponibles');
    serviceVersions = [];
  }
}

function resolveServiceVersion(serviceId, saison, isoDate) {
  if (!serviceVersions.length) return null;
  var dateRef = new Date(isoDate); dateRef.setHours(0, 0, 0, 0);
  var candidates = serviceVersions.filter(function(v) {
    if (v.service_id !== serviceId) return false;
    if (v.saison !== saison && v.saison !== 'both') return false;
    var from = new Date(v.valid_from); from.setHours(0, 0, 0, 0);
    if (from > dateRef) return false;
    if (v.valid_to) { var to = new Date(v.valid_to); to.setHours(23, 59, 59, 999); if (to < dateRef) return false; }
    return true;
  });
  if (!candidates.length) return null;
  candidates.sort(function(a, b) { return new Date(b.valid_from) - new Date(a.valid_from); });
  return candidates[0];
}

function getDriverRots(drvId, day, wo) {
  var svcId = getDriverService(drvId, wo || 0);
  if (!svcId || svcId === 'congé' || svcId === 'maladie' || svcId === 'conge') return null;
  var isoDate = getISODateForDay(day, wo) || localISO();
  var hs      = isHauteSaison(isoDate);
  var saison  = hs ? 'haute' : 'basse';
  var version = resolveServiceVersion(svcId, saison, isoDate);
  if (version && version.rots) {
    var rots = Array.isArray(version.rots) ? version.rots : JSON.parse(version.rots);
    return rots.filter(function(r) { return (r.days || []).includes(day); });
  }
  var svc = null;
  if (hs && SERVICES_HS[svcId])              svc = SERVICES_HS[svcId];
  else if (!hs && SERVICES_BS[svcId])        svc = SERVICES_BS[svcId];
  else if (SERVICE_TEMPLATES[svcId])         svc = SERVICE_TEMPLATES[svcId];
  if (!svc) return null;
  return (svc.rots || []).filter(function(r) { return (r.days || []).includes(day); });
}

function getDriverPrise(drvId, day, wo) {
  var svcId   = getDriverService(drvId, wo || 0); if (!svcId) return null;
  var isoDate = getISODateForDay(day, wo) || localISO();
  var hs      = isHauteSaison(isoDate);
  var version = resolveServiceVersion(svcId, hs ? 'haute' : 'basse', isoDate);
  if (version && version.prise) {
    var prise = typeof version.prise === 'string' ? JSON.parse(version.prise) : version.prise;
    return prise[day] || null;
  }
  var svc = (hs ? SERVICES_HS[svcId] : SERVICES_BS[svcId]) || SERVICE_TEMPLATES[svcId];
  return svc ? (svc.prise || {})[day] || svc.prise || null : null;
}

function getDriverFin(drvId, day, wo) {
  var svcId   = getDriverService(drvId, wo || 0); if (!svcId) return null;
  var isoDate = getISODateForDay(day, wo) || localISO();
  var hs      = isHauteSaison(isoDate);
  var version = resolveServiceVersion(svcId, hs ? 'haute' : 'basse', isoDate);
  if (version && version.fin) {
    var fin = typeof version.fin === 'string' ? JSON.parse(version.fin) : version.fin;
    return fin[day] || null;
  }
  var svc = (hs ? SERVICES_HS[svcId] : SERVICES_BS[svcId]) || SERVICE_TEMPLATES[svcId];
  return svc ? (svc.fin || {})[day] || svc.fin || null : null;
}

// ── UTILITAIRES SERVICES ─────────────────────────────────────────
function getDriverService(drvId, wo) {
  var wk = getWeekKey(wo || 0);
  var s  = suiviServices.find(function(s) { return s.drvId === drvId && s.weekKey === wk; });
  return s ? s.service : null;
}

function getServiceHours(svcId, hs) {
  var svc = null;
  if (hs && SERVICES_HS[svcId])     svc = SERVICES_HS[svcId];
  else if (SERVICES_BS[svcId])      svc = SERVICES_BS[svcId];
  else if (SERVICE_TEMPLATES[svcId]) svc = SERVICE_TEMPLATES[svcId];
  if (!svc) return 0;
  var h = svc.heures_hebdo || '0';
  var parts = h.replace('h', ':').split(':');
  return parseFloat(parts[0] || 0) + parseFloat(parts[1] || 0) / 60;
}

function computeAvg12(drvId) {
  var weeks  = suiviServices.filter(function(s) { return s.drvId === drvId; });
  var sorted = weeks.slice().sort(function(a, b) { return b.weekKey.localeCompare(a.weekKey); });
  var worked = sorted.filter(function(s) {
    return s.service && s.service !== 'congé' && s.service !== 'maladie' && s.heures_tot && s.heures_tot !== '00:00';
  }).slice(0, 12);
  if (!worked.length) return 0;
  var totalMins = worked.reduce(function(sum, s) {
    var tot   = s.heures_tot || '0:00';
    var parts = tot.replace('h', ':').split(':');
    return sum + parseInt(parts[0] || 0) * 60 + parseInt(parts[1] || 0);
  }, 0);
  return (totalMins / worked.length / 60).toFixed(1);
}

// ── INIT AU CHARGEMENT ────────────────────────────────────────────
populateDrvSel();

document.querySelectorAll('.modal-ov').forEach(function(ov) {
  ov.addEventListener('click', function(e) { if (e.target === ov) closeModal(ov.id); });
});
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-ov.open').forEach(function(m) { m.classList.remove('open'); });
  }
});
