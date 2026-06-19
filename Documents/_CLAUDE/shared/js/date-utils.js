// ── shared/js/date-utils.js ───────────────────────────────────────
// Utilitaires date partagés : semaines ISO, formatage, saisons
// ─────────────────────────────────────────────────────────────────

// ── Numéro de semaine ISO 8601 ────────────────────────────────────
function isoWeekNumber(date) {
  var d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  var dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

function isoWeekYear(date) {
  var d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  var dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  return d.getUTCFullYear();
}

// ── Lundi de la semaine courante (heure locale) ───────────────────
function getMondayOfCurrentWeek() {
  var now = new Date();
  var day = now.getDay();
  var diff = (day === 0) ? -6 : 1 - day;
  var mon = new Date(now);
  mon.setDate(now.getDate() + diff);
  mon.setHours(0, 0, 0, 0);
  return mon;
}

// weekOffset : 0 = semaine courante, 1 = suivante, -1 = précédente
function getWeekBase(wo) {
  var mon = getMondayOfCurrentWeek();
  mon.setDate(mon.getDate() + (wo || 0) * 7);
  return mon;
}

function getWeekDates(wo) {
  var base = getWeekBase(wo);
  var dates = [];
  for (var i = 0; i < 7; i++) {
    var d = new Date(base);
    d.setDate(base.getDate() + i);
    dates.push(d);
  }
  return dates;
}

function getWeekLabel(wo) {
  var dates = getWeekDates(wo);
  var mon = dates[0]; var sun = dates[6];
  var fmt = function(d) {
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
  };
  var wn = isoWeekNumber(mon);
  return 'S' + wn + ' (' + fmt(mon) + ' – ' + fmt(sun) + ')';
}

function getWeekKey(wo) {
  var base = getWeekBase(wo);
  var y = isoWeekYear(base);
  var w = isoWeekNumber(base);
  return y + '-W' + String(w).padStart(2, '0');
}

// Retourne le weekOffset correspondant à une date ISO (YYYY-MM-DD)
function getWeekOffsetForISO(isoDate) {
  var target = new Date(isoDate + 'T00:00:00');
  var day = target.getDay();
  var diff = (day === 0) ? -6 : 1 - day;
  var targetMon = new Date(target);
  targetMon.setDate(target.getDate() + diff);
  targetMon.setHours(0, 0, 0, 0);
  var curMon = getMondayOfCurrentWeek();
  var diffMs = targetMon - curMon;
  return Math.round(diffMs / (7 * 86400000));
}

// ── Formatage de date ─────────────────────────────────────────────
function localISO(date) {
  var d = date || new Date();
  return d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

function fmtDate(isoOrDate) {
  var d = (typeof isoOrDate === 'string')
    ? new Date(isoOrDate + 'T00:00:00')
    : isoOrDate;
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function fmtDateLong(isoOrDate) {
  var d = (typeof isoOrDate === 'string')
    ? new Date(isoOrDate + 'T00:00:00')
    : isoOrDate;
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function fmtTime(isoDatetime) {
  if (!isoDatetime) return '';
  var d = new Date(isoDatetime);
  return String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
}

// ── Date d'un jour de semaine donné (0=Lundi … 6=Dimanche) ──────
function getISODateForDay(dayIndex, weekOffset) {
  var base = getWeekBase(weekOffset || 0);
  base.setDate(base.getDate() + dayIndex);
  return localISO(base);
}

// ── Saison ───────────────────────────────────────────────────────
// isHauteSaison utilise SAISON_CONFIG si disponible, sinon dates fixes
function isHauteSaison(isoDate) {
  if (SAISON_CONFIG && Array.isArray(SAISON_CONFIG.periodes)) {
    return SAISON_CONFIG.periodes.some(function(p) {
      return isoDate >= p.debut && isoDate <= p.fin;
    });
  }
  // Fallback : juillet–août
  var m = parseInt(isoDate.slice(5, 7), 10);
  return m === 7 || m === 8;
}

function getSaisonLabel(isoDate) {
  return isHauteSaison(isoDate) ? 'Haute saison' : 'Basse saison';
}

// ── Comparaison d'heure (HH:MM) ──────────────────────────────────
function hhmm2min(hhmm) {
  if (!hhmm) return 0;
  var parts = hhmm.split(':');
  return parseInt(parts[0], 10) * 60 + parseInt(parts[1] || 0, 10);
}

function min2hhmm(min) {
  var h = Math.floor(min / 60);
  var m = min % 60;
  return String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0');
}
