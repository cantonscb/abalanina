// ── apps/directeur/js/planning.js ────────────────────────────────
// Grille de planning hebdomadaire + vue journée par chauffeur
// Dépend de : main.js (globals, getDriverRots, lineColor, etc.)
//             shared/date-utils.js (isHauteSaison, getWeekBase, etc.)
// ─────────────────────────────────────────────────────────────────

// ── DONNÉES SERVICES – BASSE SAISON (fallback statique) ──────────
// Haute saison : chargée depuis Supabase par loadAllFromSupabase()
// Si Supabase est vide, SERVICES_BS sert de fallback pour la BS.

SERVICES_BS['A'] = {
  id:'A', label:'Service A', saison:'basse', heures_hebdo:'30:00', color:'#22C97A',
  days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'],
  prise:{ Lundi:'07:20', Mardi:'07:20', Mercredi:'07:20', Jeudi:'07:20', Vendredi:'07:20' },
  fin:  { Lundi:'13:20', Mardi:'13:20', Mercredi:'13:20', Jeudi:'13:20', Vendredi:'13:20' },
  rots:[
    {t:'07:30',arr:'07:44',dep:'Gare routiere IR',dest:'ZI Corbara',        ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'07:45',arr:'08:14',dep:'ZI Corbara',       dest:'ZC Lozari',         ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'08:15',arr:'08:44',dep:'ZC Lozari',        dest:'ZI Corbara',         ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'08:45',arr:'09:14',dep:'ZI Corbara',       dest:'ZC Lozari',         ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'09:15',arr:'09:44',dep:'ZC Lozari',        dest:'ZI Corbara',         ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'09:45',arr:'09:59',dep:'ZI Corbara',       dest:'Gare routiere IR',  ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'---',  arr:'---',  dep:'PAUSE 30 min',     dest:'',                  ln:'',  type:'pause',  days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'10:30',arr:'10:44',dep:'Gare routiere IR',dest:'ZC Lozari',         ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'10:45',arr:'11:14',dep:'ZC Lozari',        dest:'ZI Corbara',         ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'11:15',arr:'11:44',dep:'ZI Corbara',       dest:'ZC Lozari',         ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'11:45',arr:'12:14',dep:'ZC Lozari',        dest:'ZI Corbara',         ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'12:15',arr:'12:44',dep:'ZI Corbara',       dest:'ZC Lozari',         ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'12:45',arr:'12:59',dep:'ZC Lozari',        dest:'Gare routiere IR',  ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
  ]
};

SERVICES_BS['B'] = {
  id:'B', label:'Service B + Samedi', saison:'basse', heures_hebdo:'35:20', color:'#3B8BEB',
  days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'],
  prise:{ Lundi:'13:35',Mardi:'13:35',Mercredi:'13:35',Jeudi:'13:35',Vendredi:'13:35',Samedi:'13:20' },
  fin:  { Lundi:'18:35',Mardi:'18:35',Mercredi:'18:35',Jeudi:'18:35',Vendredi:'18:35',Samedi:'18:30' },
  rots:[
    {t:'13:45',arr:'14:00',dep:'Gare routiere IR',dest:'ZI Corbara',       ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'14:01',arr:'14:30',dep:'ZI Corbara',      dest:'ZC Lozari',        ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'14:31',arr:'15:00',dep:'ZC Lozari',       dest:'ZI Corbara',       ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'15:01',arr:'15:30',dep:'ZI Corbara',      dest:'ZC Lozari',        ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'15:31',arr:'16:00',dep:'ZC Lozari',       dest:'ZI Corbara',       ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'16:01',arr:'16:15',dep:'ZI Corbara',      dest:'Gare routiere IR', ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'---',  arr:'---',  dep:'PAUSE 30 min',    dest:'',                 ln:'',  type:'pause',  days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'16:45',arr:'16:59',dep:'Gare routiere IR',dest:'ZC Lozari',        ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'17:00',arr:'17:29',dep:'ZC Lozari',       dest:'ZI Corbara',       ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'17:30',arr:'17:59',dep:'ZI Corbara',      dest:'ZC Lozari',        ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'18:00',arr:'18:15',dep:'ZC Lozari',       dest:'Gare routiere IR', ln:'L1',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    // Samedi
    {t:'13:30',arr:'13:55',dep:'Gare routiere IR',dest:'St-Reparata',     ln:'L3',type:'regular',days:['Samedi'],note:'Occiglioni TAD'},
    {t:'13:56',arr:'14:25',dep:'Gare routiere IR',dest:'Corbara',         ln:'L4',type:'regular',days:['Samedi'],note:'Pigna TAD'},
    {t:'14:26',arr:'14:45',dep:'Gare routiere IR',dest:'Monticello',      ln:'L2',type:'regular',days:['Samedi'],note:'Saint-Francois TAD'},
    {t:'14:46',arr:'15:01',dep:'Gare routiere IR',dest:'ZC Lozari',       ln:'L1',type:'regular',days:['Samedi']},
    {t:'15:02',arr:'15:31',dep:'ZC Lozari',       dest:'ZI Corbara',      ln:'L1',type:'regular',days:['Samedi'],note:'Passage par GR'},
    {t:'15:32',arr:'15:47',dep:'ZI Corbara',      dest:'Gare routiere IR',ln:'L1',type:'regular',days:['Samedi'],note:'Passage par GR'},
    {t:'---',  arr:'---',  dep:'PAUSE 30 min',    dest:'',                ln:'',  type:'pause',  days:['Samedi']},
    {t:'16:02',arr:'16:27',dep:'Gare routiere IR',dest:'St-Reparata',     ln:'L3',type:'regular',days:['Samedi'],note:'Occiglioni TAD'},
    {t:'16:28',arr:'16:57',dep:'Gare routiere IR',dest:'Corbara',         ln:'L4',type:'regular',days:['Samedi'],note:'Pigna TAD'},
    {t:'16:58',arr:'17:17',dep:'Gare routiere IR',dest:'Monticello',      ln:'L2',type:'regular',days:['Samedi'],note:'Saint-Francois TAD'},
    {t:'17:18',arr:'17:32',dep:'Gare routiere IR',dest:'ZC Lozari',       ln:'L1',type:'regular',days:['Samedi']},
    {t:'17:33',arr:'18:02',dep:'ZC Lozari',       dest:'ZI Corbara',      ln:'L1',type:'regular',days:['Samedi'],note:'Passage par GR'},
    {t:'18:03',arr:'18:18',dep:'ZI Corbara',      dest:'Gare routiere IR',ln:'L1',type:'regular',days:['Samedi'],note:'Passage par GR'},
  ]
};

SERVICES_BS['B_SAM'] = {
  id:'B_SAM', label:'Service B (Samedi)', saison:'basse', heures_hebdo:'05:10', color:'#3B8BEB',
  days:['Samedi'], prise:{ Samedi:'13:20' }, fin:{ Samedi:'18:30' },
  rots:[
    {t:'13:30',arr:'13:55',dep:'Gare routiere IR',dest:'St-Reparata',     ln:'L3',type:'regular',days:['Samedi'],note:'Occiglioni TAD'},
    {t:'13:56',arr:'14:25',dep:'Gare routiere IR',dest:'Corbara',         ln:'L4',type:'regular',days:['Samedi'],note:'Pigna TAD'},
    {t:'14:26',arr:'14:45',dep:'Gare routiere IR',dest:'Monticello',      ln:'L2',type:'regular',days:['Samedi'],note:'Saint-Francois TAD'},
    {t:'14:46',arr:'15:01',dep:'Gare routiere IR',dest:'ZC Lozari',       ln:'L1',type:'regular',days:['Samedi']},
    {t:'15:02',arr:'15:31',dep:'ZC Lozari',       dest:'ZI Corbara',      ln:'L1',type:'regular',days:['Samedi'],note:'Passage par GR'},
    {t:'15:32',arr:'15:47',dep:'ZI Corbara',      dest:'Gare routiere IR',ln:'L1',type:'regular',days:['Samedi'],note:'Passage par GR'},
    {t:'---',  arr:'---',  dep:'PAUSE 30 min',    dest:'',                ln:'',  type:'pause',  days:['Samedi']},
    {t:'16:02',arr:'16:27',dep:'Gare routiere IR',dest:'St-Reparata',     ln:'L3',type:'regular',days:['Samedi'],note:'Occiglioni TAD'},
    {t:'16:28',arr:'16:57',dep:'Gare routiere IR',dest:'Corbara',         ln:'L4',type:'regular',days:['Samedi'],note:'Pigna TAD'},
    {t:'16:58',arr:'17:17',dep:'Gare routiere IR',dest:'Monticello',      ln:'L2',type:'regular',days:['Samedi'],note:'Saint-Francois TAD'},
    {t:'17:18',arr:'17:32',dep:'Gare routiere IR',dest:'ZC Lozari',       ln:'L1',type:'regular',days:['Samedi']},
    {t:'17:33',arr:'18:02',dep:'ZC Lozari',       dest:'ZI Corbara',      ln:'L1',type:'regular',days:['Samedi'],note:'Passage par GR'},
    {t:'18:03',arr:'18:18',dep:'ZI Corbara',      dest:'Gare routiere IR',ln:'L1',type:'regular',days:['Samedi'],note:'Passage par GR'},
  ]
};

SERVICES_BS['C'] = {
  id:'C', label:'Service C', saison:'basse', heures_hebdo:'30:24', color:'#F59E0B',
  days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'],
  prise:{ Lundi:'07:18',Mardi:'07:18',Mercredi:'07:18',Jeudi:'07:18',Vendredi:'07:18' },
  fin:  { Lundi:'17:20',Mardi:'15:00',Mercredi:'15:00',Jeudi:'15:00',Vendredi:'15:00' },
  rots:[
    {t:'07:28',arr:'07:50',dep:'Gare routiere IR',dest:'St-Reparata',         ln:'L3', type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'],note:'Occiglioni TAD'},
    {t:'07:51',arr:'08:20',dep:'Gare routiere IR',dest:'Corbara',             ln:'L4', type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'],note:'Pigna TAD'},
    {t:'08:21',arr:'08:40',dep:'Gare routiere IR',dest:'Monticello',          ln:'L2', type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'],note:'Saint-Francois TAD'},
    {t:'08:41',arr:'09:03',dep:'Gare routiere IR',dest:'Tour IR SENS A',      ln:'LIR',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'09:05',arr:'09:32',dep:'Gare routiere IR',dest:'St-Reparata',         ln:'L3', type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'],note:'Occiglioni TAD'},
    {t:'09:33',arr:'09:49',dep:'Gare routiere IR',dest:'Monticello',          ln:'L2', type:'regular',days:['Mardi','Vendredi'],note:'Saint-Francois TAD'},
    {t:'09:50',arr:'10:55',dep:'Gare routiere IR',dest:'Lozari via Ville-di-Parasu',ln:'L14',type:'regular',days:['Mardi']},
    {t:'---',  arr:'---',  dep:'COUPURE',          dest:'',                   ln:'',   type:'pause',  days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'11:37',arr:'11:59',dep:'Gare routiere IR',dest:'Tour IR SENS B',      ln:'LIR',type:'regular',days:['Vendredi']},
    {t:'12:04',arr:'12:26',dep:'Gare routiere IR',dest:'St-Reparata',         ln:'L3', type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'],note:'Occiglioni TAD'},
    {t:'12:30',arr:'12:59',dep:'Gare routiere IR',dest:'Corbara',             ln:'L4', type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'],note:'Pigna TAD'},
    {t:'13:00',arr:'13:19',dep:'Gare routiere IR',dest:'Monticello',          ln:'L2', type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'],note:'Saint-Francois TAD'},
    {t:'---',  arr:'---',  dep:'PAUSE 25 min',     dest:'',                   ln:'',   type:'pause',  days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'13:44',arr:'14:06',dep:'Gare routiere IR',dest:'St-Reparata',         ln:'L3', type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'],note:'Occiglioni TAD'},
    {t:'14:07',arr:'14:41',dep:'Gare routiere IR',dest:'Corbara',             ln:'L4', type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'],note:'Pigna TAD'},
    {t:'15:05',arr:'15:24',dep:'Gare routiere IR',dest:'Monticello',          ln:'L2', type:'regular',days:['Lundi'],note:'Saint-Francois TAD'},
    {t:'15:30',arr:'15:52',dep:'Gare routiere IR',dest:'St-Reparata',         ln:'L3', type:'regular',days:['Lundi'],note:'Occiglioni TAD'},
    {t:'15:56',arr:'16:25',dep:'Gare routiere IR',dest:'Corbara',             ln:'L4', type:'regular',days:['Lundi'],note:'Pigna TAD'},
    {t:'---',  arr:'---',  dep:'PAUSE 18 min',     dest:'',                   ln:'',   type:'pause',  days:['Lundi']},
    {t:'16:43',arr:'17:02',dep:'Gare routiere IR',dest:'Monticello',          ln:'L2', type:'regular',days:['Lundi'],note:'Saint-Francois TAD'},
  ]
};

SERVICES_BS['D'] = {
  id:'D', label:'Service D (TAD)', saison:'basse', heures_hebdo:'30:13', color:'#A855F7',
  days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'],
  prise:{ Lundi:'07:47',Mardi:'07:47',Mercredi:'07:47',Jeudi:'07:47',Vendredi:'07:47' },
  fin:  { Lundi:'13:20',Mardi:'17:20',Mercredi:'17:20',Jeudi:'17:20',Vendredi:'15:00' },
  rots:[
    { t:'07:57',
      arr_by_day:{ Lundi:'09:10',Mardi:'09:10',Mercredi:'09:10',Jeudi:'09:21',Vendredi:'10:20' },
      dep:'Gare routiere IR', dest:'Villages TAD',
      ln_by_day:{ Lundi:'L6',Mardi:'L5',Mercredi:'L7',Jeudi:'L8',Vendredi:'L9' },
      tadLine_by_day:{ Lundi:'L6',Mardi:'L5',Mercredi:'L7',Jeudi:'L8',Vendredi:'L9' },
      type:'tad', days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'], tadId:'am' },
    {t:'09:20',arr:'10:26',dep:'Gare routiere IR',dest:'Novella',     ln:'L10',type:'tad',  days:['Mardi'],tadLine:'L10',tadId:'l10am'},
    {t:'09:33',arr:'09:49',dep:'Gare routiere IR',dest:'Monticello',  ln:'L2', type:'regular',days:['Lundi','Mercredi','Jeudi'],note:'Saint-Francois TAD'},
    {t:'09:50',arr:'10:55',dep:'Gare routiere IR',dest:'Lozari via Palasca',ln:'L12',type:'regular',days:['Mercredi','Jeudi']},
    {t:'---',  arr:'---',  dep:'COUPURE',          dest:'',           ln:'',   type:'pause', days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi']},
    {t:'11:37',arr:'11:59',dep:'Gare routiere IR',dest:'Tour IR SENS B',ln:'LIR',type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi']},
    { t:'12:00',
      arr_by_day:{ Lundi:'13:09',Mardi:'13:09',Mercredi:'13:09',Jeudi:'13:15',Vendredi:'14:48' },
      dep:'Gare routiere IR', dest:'Villages TAD retour',
      ln_by_day:{ Lundi:'L6',Mardi:'L5',Mercredi:'L7',Jeudi:'L8',Vendredi:'L9' },
      tadLine_by_day:{ Lundi:'L6',Mardi:'L5',Mercredi:'L7',Jeudi:'L8',Vendredi:'L9' },
      type:'tad', days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'], tadId:'pm' },
    {t:'13:10',arr:'14:06',dep:'Gare routiere IR',dest:'Novella retour',ln:'L10',type:'tad',days:['Mardi'],tadLine:'L10',tadId:'l10pm'},
    {t:'---',  arr:'---',  dep:'COUPURE',           dest:'',          ln:'',   type:'pause', days:['Mardi','Mercredi','Jeudi']},
    {t:'15:05',arr:'15:24',dep:'Gare routiere IR',dest:'Monticello',  ln:'L2', type:'regular',days:['Mardi','Mercredi','Jeudi'],note:'Saint-Francois TAD'},
    {t:'15:30',arr:'15:52',dep:'Gare routiere IR',dest:'St-Reparata', ln:'L3', type:'regular',days:['Mardi','Mercredi','Jeudi'],note:'Occiglioni TAD'},
    {t:'15:56',arr:'16:25',dep:'Gare routiere IR',dest:'Corbara',     ln:'L4', type:'regular',days:['Mardi','Mercredi','Jeudi'],note:'Pigna TAD'},
    {t:'---',  arr:'---',  dep:'PAUSE 18 min',      dest:'',          ln:'',   type:'pause', days:['Mardi','Mercredi','Jeudi']},
    {t:'16:43',arr:'17:02',dep:'Gare routiere IR',dest:'Monticello',  ln:'L2', type:'regular',days:['Mardi','Mercredi','Jeudi'],note:'Saint-Francois TAD'},
  ]
};

SERVICES_BS['E'] = {
  id:'E', label:'Service E', saison:'basse', heures_hebdo:'15:00', color:'#EF4444',
  days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'],
  prise:{ Lundi:'17:20',Mardi:'16:10',Mercredi:'16:10',Jeudi:'16:10',Vendredi:'15:00' },
  fin:  { Lundi:'19:10',Mardi:'19:10',Mercredi:'19:10',Jeudi:'19:10',Vendredi:'19:10' },
  rots:[
    {t:'15:05',arr:'15:24',dep:'Gare routiere IR',dest:'Monticello',  ln:'L2', type:'regular',days:['Vendredi'],note:'Saint-Francois TAD'},
    {t:'15:30',arr:'15:52',dep:'Gare routiere IR',dest:'St-Reparata', ln:'L3', type:'regular',days:['Vendredi'],note:'Occiglioni TAD'},
    {t:'15:56',arr:'16:25',dep:'Gare routiere IR',dest:'Corbara',     ln:'L4', type:'regular',days:['Vendredi'],note:'Pigna TAD'},
    {t:'---',  arr:'---',  dep:'PAUSE 18 min',     dest:'',           ln:'',   type:'pause',  days:['Vendredi']},
    {t:'16:43',arr:'17:02',dep:'Gare routiere IR',dest:'Monticello',  ln:'L2', type:'regular',days:['Vendredi'],note:'Saint-Francois TAD'},
    { t:'16:20',arr:'17:29',dep:'Gare routiere IR',dest:'Lozari via les villages',
      ln_by_day:{ Mardi:'L14',Mercredi:'L12',Jeudi:'L12' }, ln:'L12',
      type:'regular', days:['Mardi','Mercredi','Jeudi'] },
    {t:'17:30',arr:'17:59',dep:'Gare routiere IR',dest:'Corbara',     ln:'L4', type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'],note:'Pigna TAD'},
    {t:'18:05',arr:'18:24',dep:'Gare routiere IR',dest:'Monticello',  ln:'L2', type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'],note:'Saint-Francois TAD'},
    {t:'18:30',arr:'18:52',dep:'Gare routiere IR',dest:'St-Reparata', ln:'L3', type:'regular',days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'],note:'Occiglioni TAD'},
  ]
};

// ── HELPERS SAISON & SERVICE ──────────────────────────────────────
function getSaisonForWeek(wo) {
  var base = getWeekBase(wo || 0);
  return isHauteSaison(base.toISOString().slice(0, 10)) ? 'haute' : 'basse';
}

function getPlanningForDriver(drvId, isoDate) {
  var week = getWeekForISO(isoDate);
  var hs   = isHauteSaison(isoDate);
  var suivi = suiviServices.find(function(s) { return s.drvId === drvId && s.weekKey === week; });
  var svcId = suivi ? suivi.service : null;
  if (!svcId) return null;
  if (hs && SERVICES_HS[svcId]) return SERVICES_HS[svcId];
  if (SERVICES_BS[svcId])        return SERVICES_BS[svcId];
  if (SERVICE_TEMPLATES[svcId])  return SERVICE_TEMPLATES[svcId];
  return null;
}

function getSamediService(wo) {
  var hasA1 = suiviServices.some(function(s) {
    return s.weekKey === getWeekKey(wo || 0) && s.service === 'A1';
  });
  return hasA1 ? 'A1_SAM' : 'B_SAM';
}

function getSvcForDriver(drvId, day, wo) {
  var svcId = getDriverService(drvId, wo || 0);
  if (!svcId || svcId === 'conge' || svcId === 'maladie') return null;
  var hs = isHauteSaison(getISODateForDay(day, wo || 0) || '');
  if (day === 'Samedi') {
    if (svcId === 'B') return hs ? (SERVICES_HS['B'] || null) : (SERVICES_BS['B'] || null);
    var a1E = suiviServices.find(function(s) { return s.weekKey === getWeekKey(wo || 0) && s.service === 'A1'; });
    if (svcId === 'A1' && a1E && a1E.drvId === drvId) {
      return hs ? (SERVICES_HS['B_SAM'] || SERVICES_BS['B_SAM']) : SERVICES_BS['B_SAM'];
    }
    return null;
  }
  if (hs && SERVICES_HS[svcId]) return SERVICES_HS[svcId];
  if (SERVICES_BS[svcId])        return SERVICES_BS[svcId];
  return SERVICE_TEMPLATES[svcId] || null;
}

// ── COMPTAGE PASSAGERS ────────────────────────────────────────────
function getRotationCount(drvId, day, time, isoDate) {
  var key = drvId + '_' + day + '_' + time + '_' + isoDate;
  return (rotationCounts[key] || {}).count || rotationCounts[key] || 0;
}

function getRotationCountForWeek(drvId, day, wo) {
  var isoDate = getISODateForDay(day, wo);
  var keys = Object.keys(rotationCounts).filter(function(k) {
    return k.startsWith(drvId + '_' + day + '_') && k.endsWith('_' + isoDate);
  });
  return keys.reduce(function(s, k) { return s + ((rotationCounts[k] || {}).count || rotationCounts[k] || 0); }, 0);
}

function getAllRotationStats(period) {
  period = period || 'week';
  var now         = new Date();
  var startOfYear = new Date(now.getFullYear(), 0, 1);
  var startOfWeek = getWeekBase(0);
  return Object.keys(rotationCounts).filter(function(k) {
    var parts = k.split('_');
    var isoDate = parts[parts.length - 1];
    var d = new Date(isoDate);
    if (period === 'year') return d >= startOfYear;
    if (period === 'week') return isoDate >= startOfWeek.toISOString().slice(0, 10);
    return true;
  });
}

// ── ÉDITION FRÉQUENTATION ─────────────────────────────────────────
function openEditRotCount(drvId, day, time, isoDate) {
  var cur  = getRotationCount(drvId, day, time, isoDate);
  var drv  = PLANNING.find(function(d) { return d.id === drvId; }) || {};
  var body = document.getElementById('line-chooser-body');
  body.dataset.ercDrv  = drvId;
  body.dataset.ercDay  = day;
  body.dataset.ercTime = time;
  body.dataset.ercIso  = isoDate;
  body.innerHTML =
    '<div style="padding:18px 20px">'
    + '<div style="font-weight:900;font-size:15px;margin-bottom:4px">✏️ Modifier la fréquentation</div>'
    + '<div style="font-size:12px;color:var(--text2);margin-bottom:16px">' + (drv.name || drvId) + ' · ' + isoDate + ' · Départ ' + time + '</div>'
    + '<div class="fg"><label>Nombre de passagers</label>'
    + '<div style="display:flex;align-items:center;gap:12px;margin-top:8px">'
    + '<button class="btn-sm" style="font-size:22px;width:44px;height:44px;padding:0;flex-shrink:0" onclick="var i=document.getElementById(\'erc-val\');i.value=Math.max(0,parseInt(i.value||0)-1)">−</button>'
    + '<input type="number" id="erc-val" value="' + cur + '" min="0" max="99" style="font-size:26px;font-weight:900;text-align:center;width:90px;border:2px solid var(--border);border-radius:8px;padding:8px 4px">'
    + '<button class="btn-sm" style="font-size:22px;width:44px;height:44px;padding:0;flex-shrink:0" onclick="var i=document.getElementById(\'erc-val\');i.value=parseInt(i.value||0)+1">+</button>'
    + '</div>'
    + '<div style="font-size:11px;color:var(--text3);margin-top:6px">Valeur actuelle : <b>' + cur + '</b></div>'
    + '</div>'
    + '<button class="btn-primary" style="width:calc(100% - 32px);margin:0 16px 16px" onclick="saveEditRotCount()">Enregistrer</button>'
    + '</div>';
  openModal('line-chooser-modal');
}

function saveEditRotCount() {
  var body    = document.getElementById('line-chooser-body');
  var drvId   = body.dataset.ercDrv;
  var day     = body.dataset.ercDay;
  var time    = body.dataset.ercTime;
  var isoDate = body.dataset.ercIso;
  var val     = parseInt(document.getElementById('erc-val').value) || 0;
  recordRotationCount(drvId, day, time, isoDate, val);
  closeModal('line-chooser-modal');
  toast('Fréquentation mise à jour : ' + val + ' passager' + (val > 1 ? 's' : ''), 'success');
  showDayRotations(drvId, day);
}

// ── CHIP DE ROTATION V5 (avec compteurs passagers) ────────────────
function rotChipV5(r, day, drvId, isoDate) {
  var ln    = getLn(r, day);
  var lc    = lineColor(ln);
  var isTad = r.type === 'tad';
  var rotKey = drvId + '_' + day + '_' + r.t + '_' + weekOffset;

  var tadPax = reservations.filter(function(rx) {
    return rx.key === rotKey && (rx.isoDate === isoDate || rx.date === isoDate);
  }).reduce(function(s, rx) { return s + parseInt(rx.pax || 1); }, 0);

  var demandPax = 0;
  if (['L2', 'L3', 'L4'].indexOf(ln) >= 0) {
    demandPax = reservations.filter(function(rx) {
      return rx.type === 'demand' && rx.tadLine === ln
        && (rx.isoDate === isoDate || rx.date === isoDate)
        && (rx.key.indexOf(r.t) >= 0 || !rx.depTime);
    }).reduce(function(s, rx) { return s + parseInt(rx.pax || 1); }, 0);
  }

  var recPax    = getRotationCount(drvId, day, r.t, isoDate);
  var totalPax  = tadPax + demandPax + recPax;

  var paxBadge = totalPax > 0
    ? '<span style="background:' + lc + ';color:#fff;border-radius:8px;padding:1px 5px;font-size:9px;font-weight:900;margin-left:3px">' + totalPax + '</span>'
    : '';
  var tadBadge = isTad && tadPax > 0
    ? '<span style="background:var(--orange);color:#fff;border-radius:8px;padding:1px 4px;font-size:8px;font-weight:900;margin-left:2px">' + tadPax + '</span>'
    : '';

  return '<div class="rot-chip" style="background:' + lc + '18;border:1px solid ' + lc + '44;color:' + lc + '" onclick="event.stopPropagation();showDayRotations(\'' + drvId + '\',\'' + day + '\')">'
    + '<span class="rot-chip-badge" style="background:' + lc + '">' + ln.substring(0, 3) + '</span>'
    + '<span class="rot-chip-time">' + r.t + '</span>'
    + (isTad ? '<span style="color:var(--orange);font-size:9px;font-weight:900;margin-left:2px">TAD</span>' : '')
    + tadBadge + paxBadge
    + '</div>';
}

// ── VUE JOURNÉE PAR CHAUFFEUR ─────────────────────────────────────
function showDayRotations(drvId, day) {
  var drv     = PLANNING.find(function(d) { return d.id === drvId; }) || {};
  var dt      = getWeekBase(weekOffset);
  var dayIdx  = DAYS.indexOf(day);
  dt.setDate(dt.getDate() + dayIdx);
  var isoDate = localISOFromDate(dt);
  var dateStr = getDateForDay(day, weekOffset);
  var el      = document.getElementById('rotations-content');

  var allRots = getDriverRots(drvId, day, weekOffset) || [];
  var prise   = getDriverPrise(drvId, day, weekOffset) || drv.prise;
  var fin     = getDriverFin(drvId, day, weekOffset)   || drv.fin;

  var todayResas  = reservations.filter(function(r) { return r.drvId === drvId && r.isoDate === isoDate; });
  var pax         = todayResas.reduce(function(s, r) { return s + parseInt(r.pax || 1); }, 0);
  var veh         = pax === 0 ? '🅿️ Garage' : pax <= 8 ? '🚐 Van 9 places' : '🚌 Car 22 places';
  var vc          = pax === 0 ? 'var(--text3)' : pax <= 8 ? 'var(--emerald)' : 'var(--blue)';
  var drvColor    = drv.color || lineColor('L1');

  var html = '<button class="btn-back" onclick="showPg(\'planning\',document.querySelector(\'.ni:nth-child(2)\'));renderPlanning()">← Retour au planning</button>'
    + '<div style="display:flex;align-items:center;gap:14px;background:#fff;border:1px solid var(--border);border-radius:var(--r);padding:14px 18px;margin-bottom:16px;box-shadow:var(--shadow)">'
    + '<div style="width:42px;height:42px;border-radius:50%;background:' + drvColor + ';display:flex;align-items:center;justify-content:center;font-weight:900;font-size:17px;color:#fff">' + (drv.name || drvId)[0] + '</div>'
    + '<div>'
    + '<div style="font-weight:900;font-size:16px">' + (drv.name || drvId) + '</div>'
    + '<div style="font-size:12px;color:var(--text2);font-weight:600">' + dateStr + ' · ' + (prise || '?') + ' → ' + (fin || '?') + '</div>'
    + '</div>'
    + '<div style="margin-left:auto;padding:8px 16px;border-radius:20px;font-weight:800;font-size:13px;color:' + vc + ';background:' + vc + '18;border:1px solid ' + vc + '33">' + veh + '</div>'
    + '</div>'
    + '<div class="tl-wrap"><div class="tl-spine"></div>';

  if (!allRots.length) {
    html += '<div style="padding:24px;text-align:center;color:var(--text3);font-weight:700">😴 Pas de service ce jour</div>';
  }

  allRots.forEach(function(r) {
    var isTad   = r.type === 'tad';
    var isPause = r.type === 'pause';
    var tadLine = getTadLine(r, day);
    var ln      = getLn(r, day);
    var arr     = getArr(r, day);
    var lc      = lineColor(ln);
    var rotKey  = drvId + '_' + day + '_' + r.t + '_' + weekOffset;

    var rotResas = reservations.filter(function(rx) {
      return rx.key === rotKey && rx.isoDate === isoDate;
    });
    var rotPax = rotResas.reduce(function(s, rx) { return s + parseInt(rx.pax || 1); }, 0);
    var recPax = getRotationCount(drvId, day, r.t, isoDate);
    var tadData = tadLine ? TAD[tadLine] : null;

    html += '<div class="tl-item ' + (isTad ? 'tad-i' : '') + ' ' + (isPause ? 'pause-i' : '') + '">'
      + '<div class="tl-time">' + r.t + (arr && arr !== '—' ? '<span class="tl-arr">→' + arr + '</span>' : '') + '</div>'
      + '<div class="tl-dot" style="' + (isTad ? 'border-color:var(--orange)' : 'border-color:' + lc) + '"></div>'
      + '<div class="tl-header">'
      + '<span style="width:24px;height:24px;border-radius:6px;background:' + lc + ';display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:900;color:#fff;flex-shrink:0">' + ln.substring(0, 3) + '</span>'
      + '<div class="tl-route">' + (isTad ? ((tadData || {}).label || 'TAD') : (r.dep + ' → ' + r.dest)) + '</div>'
      + (isTad ? '<span class="tag org">TAD</span>' : '')
      + (r.note ? '<span class="tag warn" style="font-size:9px">⚡' + r.note + '</span>' : '')
      + '</div>';

    if (isTad && tadData) {
      var isAM = r.tadId === 'am' || r.tadId === 'l10am';
      html += '<div class="tl-stops">'
        + tadData.stops.filter(function(s) {
            var t = isAM ? s.dep_am : s.dep_pm;
            return t && t !== 'ND';
          }).map(function(s) {
            return '<span style="background:var(--bg3);border-radius:3px;padding:1px 5px;margin-right:3px;display:inline-block;margin-bottom:2px;font-size:10px">'
              + s.name.split(/[\s/]/)[0] + ': <b>' + (isAM ? s.dep_am : s.dep_pm) + '</b></span>';
          }).join('')
        + '</div>';
    }

    if (!isTad && !isPause) {
      html += '<div style="display:flex;align-items:center;gap:8px;margin-top:6px;flex-wrap:wrap">'
        + (recPax > 0
            ? '<span style="font-size:11px;font-weight:700;color:var(--green)">👥 ' + recPax + ' passager' + (recPax > 1 ? 's' : '') + ' enregistré' + (recPax > 1 ? 's' : '') + '</span>'
            : '<span style="font-size:11px;color:var(--text3)">Aucun passager enregistré</span>')
        + '<button class="btn-sm" style="font-size:10px;padding:3px 9px" onclick="openEditRotCount(&quot;' + drvId + '&quot;,&quot;' + day + '&quot;,&quot;' + r.t + '&quot;,&quot;' + isoDate + '&quot;)">✏️ Modifier</button>'
        + '</div>';
    }

    if (isTad) {
      html += '<div class="tl-actions">'
        + '<button class="btn-sm org" onclick="openResaModal(\'' + drvId + '\',\'' + day + '\',\'' + r.t + '\',' + (tadLine ? '\'' + tadLine + '\'' : '\'\'') + ',' + (r.tadId ? '\'' + r.tadId + '\'' : '\'\'') + ',' + weekOffset + ',\'' + isoDate + '\')">'
        + '📋 Réservations' + (rotPax > 0 ? ' <span style="background:var(--orange);color:#fff;border-radius:10px;padding:1px 6px;font-size:9px">' + rotPax + '</span>' : '')
        + '</button></div>';

      if (rotResas.length > 0) {
        html += '<div class="tl-pax-box">'
          + rotResas.map(function(rx) {
              return '<div class="tl-pax-row">'
                + '<div style="width:7px;height:7px;border-radius:50%;background:var(--orange);flex-shrink:0"></div>'
                + '<div style="font-weight:800;flex:1">' + (rx.prenom || rx.nom || '—') + '</div>'
                + '<div style="color:var(--text2);font-size:10px">' + ((rx.montee || '').split(' ')[0]) + ' → ' + ((rx.descente || '').split(' ')[0]) + '</div>'
                + '<div style="color:var(--blue);font-family:\'DM Mono\',monospace">' + rx.pax + 'px</div>'
                + (rx.ar ? '<span class="tag ok" style="font-size:9px">A/R</span>' : '')
                + (rx.tel ? '<a href="tel:' + rx.tel + '" style="color:var(--green)">📞</a>' : '')
                + '</div>';
            }).join('')
          + '</div>';
      }
    }

    if (!isTad && !isPause && ['L2', 'L3', 'L4'].indexOf(ln) >= 0) {
      var dStops = demandStops.filter(function(ds) { return ds.line === ln; });
      if (dStops.length) {
        html += '<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">';
        dStops.forEach(function(ds) {
          var stopResas = reservations.filter(function(rx) {
            return rx.type === 'demand' && rx.tadLine === ln
              && rx.montee === ds.name && rx.isoDate === isoDate
              && (rx.key === ('demand_' + ln + '_' + isoDate + '_' + r.t + '_' + (ds.name || '').replace(/\s/g, ''))
                  || rx.key === ('demand_' + ln + '_' + isoDate + '_' + r.t)
                  || (!rx.rotKey && !rx.key));
          });
          var stopPax = stopResas.reduce(function(s, rx) { return s + parseInt(rx.pax || 1); }, 0);
          var active  = stopPax > 0 || ds.active;
          var lcc     = lineColor(ln);
          html += '<span class="demand-stop-chip"'
            + ' style="background:' + (active ? lcc + '18' : 'var(--bg3)') + ';color:' + (active ? lcc : 'var(--text3)') + ';'
            + 'border-color:' + (active ? lcc + '44' : 'var(--border)') + ';padding:6px 12px;font-size:13px;font-weight:800;cursor:pointer"'
            + ' onclick="toggleDemandStop(\'' + ds.id + '\')">'
            + '⚡ <b style="font-size:14px">' + ds.name + '</b>' + (active ? ' ✓' : '')
            + (stopPax > 0 ? ' <span style="font-size:12px;font-weight:900;background:' + lcc + ';color:#fff;border-radius:10px;padding:2px 8px;margin-left:5px">' + stopPax + ' pax</span>' : '')
            + '</span>';
        });
        html += '</div>';
      }
    }

    html += '</div>';
  });

  html += '</div></div>';
  if (el) el.innerHTML = html;
}

function toggleDemandStop(id) {
  var ds = demandStops.find(function(x) { return x.id === id; });
  if (ds) { ds.active = !ds.active; sbSaveDemandStop(ds); }
}

// ── GRILLE DE PLANNING SEMAINE ────────────────────────────────────
function renderPlanning() {
  var dates      = getWeekDates(weekOffset);
  var saisonText = getSaisonForWeek(weekOffset) === 'haute' ? ' &#127774;' : ' &#10052;&#65039;';
  document.getElementById('wn-lbl').innerHTML = getWeekLabel(weekOffset) + '<span style="font-size:11px;margin-left:8px">' + saisonText + '</span>';
  var el    = document.getElementById('planning-tbl');
  if (!el)  return;
  var today = new Date();
  var hs    = getSaisonForWeek(weekOffset) === 'haute';

  var html = '<div class="plan-grid"><div class="plan-head">'
    + '<div class="plan-head-cell" style="text-align:left;padding-left:14px">Agent · Service</div>'
    + DAYS.map(function(d, i) {
        var dt      = new Date(getWeekBase(weekOffset)); dt.setDate(dt.getDate() + i);
        var isToday = dt.toDateString() === today.toDateString();
        var isPast  = dt < today && !isToday;
        return '<div class="plan-head-cell" style="' + (isToday ? 'background:rgba(255,255,255,.15)' : isPast ? 'opacity:.75' : '') + '">'
          + d + '<br>'
          + '<span style="font-size:9px;font-weight:600;opacity:.75">' + dates[i] + '</span>'
          + (isToday ? '<br><span style="font-size:8px;background:var(--orange);border-radius:3px;padding:1px 4px">Aujourd\'hui</span>' : '')
          + '</div>';
      }).join('')
    + '</div><div class="plan-body">';

  var activeDrvs = sortDriversAlpha(PLANNING.filter(function(drv) {
    var ag = agents.find(function(a) { return a.id === drv.id; });
    return !ag || ag.active !== false;
  }));

  activeDrvs.forEach(function(drv) {
    var svcId    = getDriverService(drv.id, weekOffset);
    var isConge  = svcId === 'congé' || svcId === 'maladie';
    var svcLabel = svcId ? svcId : '—';
    var svcColor = isConge ? 'var(--red)' : hs ? 'var(--orange)' : 'var(--green)';
    var drvColor = drv.color || lineColor('L1');

    html += '<div class="plan-row"><div class="plan-driver-cell">'
      + '<div style="display:flex;align-items:center;gap:7px">'
      + '<div style="width:30px;height:30px;border-radius:50%;background:' + drvColor + ';display:flex;align-items:center;justify-content:center;font-weight:900;font-size:12px;color:#fff;flex-shrink:0">' + drv.name[0] + '</div>'
      + '<div>'
      + '<div style="font-weight:900;font-size:11px;color:' + drvColor + '">' + drv.name.split('/')[0].trim() + '</div>'
      + '<div style="font-size:10px;font-weight:700;color:' + svcColor + '">Svc ' + svcLabel + '</div>'
      + (hs ? '<div style="font-size:9px;color:var(--orange)">🌞 Haute saison</div>' : '')
      + '</div></div></div>';

    DAYS.forEach(function(day, di) {
      var dt      = new Date(getWeekBase(weekOffset)); dt.setDate(dt.getDate() + di);
      var isToday = dt.toDateString() === today.toDateString();
      var isPast  = dt < today && !isToday;
      var isoDate = localISOFromDate(dt);

      var dayConge = false;
      if (isConge) dayConge = true;
      var dp = driverProfiles.find(function(d) { return d.id === drv.id; });
      if (dp) {
        if ((dp.leaves || []).some(function(l) { return isoDate >= l.from && isoDate <= l.to; })) dayConge = true;
        if ((dp.sick_periods || []).some(function(s) { return isoDate >= s.from && isoDate <= s.to; })) dayConge = true;
      }

      if (dayConge) {
        html += '<div class="plan-day-cell" style="background:#fff0f0;' + (isPast ? 'opacity:.5;' : '') + 'justify-content:center;align-items:center;display:flex;min-height:72px">'
          + '<div style="text-align:center"><div style="font-size:18px">🏖️</div><div style="font-size:9px;font-weight:800;color:var(--red)">' + (svcId === 'maladie' ? 'MALADIE' : 'CONGÉ') + '</div></div>'
          + '</div>';
        return;
      }

      var rots = getDriverRots(drv.id, day, weekOffset);
      if (!rots || !rots.length) {
        var svc = hs && SERVICES_HS[svcId] ? SERVICES_HS[svcId] : SERVICES_BS[svcId];
        if (!svc || !svc.days || svc.days.indexOf(day) < 0) {
          html += '<div class="plan-day-cell inactive" style="background:#f5f5f3;' + (isPast ? 'opacity:.5' : '') + '"></div>';
          return;
        }
      }

      var dayResas = reservations.filter(function(r) {
        return r.drvId === drv.id && r.day === day && r.type === 'tad' && (r.isoDate === isoDate || r.date === isoDate);
      });
      var dayPax = dayResas.reduce(function(s, r) { return s + parseInt(r.pax || 1); }, 0);
      var recPax = Object.keys(rotationCounts).filter(function(k) {
        return k.startsWith(drv.id + '_' + day + '_') && k.endsWith('_' + isoDate);
      }).reduce(function(s, k) { return s + ((rotationCounts[k] || {}).count || rotationCounts[k] || 0); }, 0);
      var totalPax = dayPax + recPax;

      var prise = getDriverPrise(drv.id, day, weekOffset);
      var fin   = getDriverFin(drv.id, day, weekOffset);

      html += '<div class="plan-day-cell' + (isPast ? ' past' : '') + '"'
        + (isToday ? ' style="background:#f0fdf4;border-left:3px solid var(--green)"' : '')
        + ' onclick="showDayRotations(\'' + drv.id + '\',\'' + day + '\')">';
      if (prise && typeof prise === 'string') {
        html += '<div style="font-size:8px;color:var(--text3);font-family:DM Mono,monospace;margin-bottom:2px">' + prise + '→' + fin + '</div>';
      }
      (rots || []).slice(0, 5).forEach(function(r) { html += rotChipV5(r, day, drv.id, isoDate); });
      if ((rots || []).length > 5) {
        html += '<div style="font-size:8px;color:var(--text3);font-weight:700">+' + ((rots || []).length - 5) + '</div>';
      }
      if (totalPax > 0) {
        html += '<div style="margin-top:2px;font-size:9px;font-weight:800;color:var(--green);background:var(--green-light);border-radius:3px;padding:1px 5px;display:inline-block">👥 ' + totalPax + ' pax</div>';
      }
      html += '</div>';
    });
    html += '</div>';
  });

  html += '</div></div>';
  el.innerHTML = html;
  renderPlanningLegend();
}

function planCellClick() {
  showDayRotations(this.dataset.drv, this.dataset.day);
}
