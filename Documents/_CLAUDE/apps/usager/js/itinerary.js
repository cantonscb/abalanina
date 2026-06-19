// ── apps/usager/js/itinerary.js ───────────────────────────────────
// Moteur de recherche d'itinéraire (graphe arrêts / correspondances)
// Dépend de : shared/constants.js (LINE_DETAILS, COLORS, STOP_NORMALIZE)
// ─────────────────────────────────────────────────────────────────

var GARE_ALIASES = [
  'Gare routière', 'Gare Routière', 'Ile-Rousse/Gare Routière',
  'Ile-Rousse/ Gare Routière', 'Gare Routière / Les allées', 'Gare routière / Les allées'
];

var _itinFrom = '';
var _itinTo   = '';
var _heroFromStop = '';

function isGare(name) {
  return name && GARE_ALIASES.some(function(a) { return a.toLowerCase() === name.toLowerCase(); });
}

function canonStop(name) {
  return isGare(name) ? 'Gare routière' : name;
}

function normStop(name) {
  if (!name) return '';
  return STOP_NORMALIZE[name] || name;
}

function sameStop(a, b) {
  return normStop(a).toLowerCase() === normStop(b).toLowerCase();
}

function normAndCanon(name) {
  return normStop(canonStop(name));
}

function buildStopIndex() {
  var idx = {};
  Object.keys(LINE_DETAILS).forEach(function(lid) {
    if (lid === 'SAM') return;
    var d = LINE_DETAILS[lid]; if (!d) return;
    var col = COLORS[lid] || '#009641';
    d.sections.forEach(function(sec) {
      var jours = sec.jours || [];
      (sec.rotations || []).forEach(function(rot, ri) {
        (rot.stops || []).forEach(function(stop, si) {
          if (!stop.name || !stop.t) return;
          var canon = normStop(canonStop(stop.name));
          if (!idx[canon]) idx[canon] = [];
          idx[canon].push({
            lid: lid, color: col, label: d.label || lid,
            jours: jours, dep: rot.dep, stop_t: stop.t,
            stop_idx: si, rot_id: rot.id || ('R' + (ri + 1)),
            stop_name: stop.name, sens: sec.sens || '',
            total_stops: (rot.stops || []).length
          });
        });
      });
    });
  });
  return idx;
}

function toMin(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return null;
  var p = hhmm.split(':');
  if (p.length !== 2) return null;
  return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
}

function fromMin(m) {
  return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2);
}

function joursMatch(jours, dayName) {
  if (!jours || !jours.length) return true;
  return jours.indexOf(dayName) >= 0;
}

function findDirectTrips(fromStop, toStop, fromMin_now, dayName, maxResults) {
  var stopIdx = buildStopIndex();
  maxResults  = maxResults || 3;
  var results = [];
  var fromCanon = normStop(canonStop(fromStop));
  var toCanon   = normStop(canonStop(toStop));
  var fromPassages = stopIdx[fromCanon] || [];
  var toPassages   = stopIdx[toCanon]   || [];

  var fromByRot = {};
  fromPassages.forEach(function(p) {
    if (!joursMatch(p.jours, dayName)) return;
    var k = p.lid + '|' + p.rot_id;
    if (!fromByRot[k] || p.stop_idx < fromByRot[k].stop_idx) fromByRot[k] = p;
  });

  var toByRot = {};
  toPassages.forEach(function(p) {
    if (!joursMatch(p.jours, dayName)) return;
    var k = p.lid + '|' + p.rot_id;
    if (!toByRot[k] || p.stop_idx > toByRot[k].stop_idx) toByRot[k] = p;
  });

  Object.keys(fromByRot).forEach(function(k) {
    if (!toByRot[k]) return;
    var fp = fromByRot[k], tp = toByRot[k];
    if (fp.stop_idx >= tp.stop_idx) return;
    var depMin = toMin(fp.stop_t);
    var arrMin = toMin(tp.stop_t);
    if (depMin === null || arrMin === null) return;
    if (depMin < fromMin_now) return;
    results.push({
      type: 'direct',
      lid: fp.lid, color: fp.color, label: fp.label,
      dep_stop: fp.stop_name, arr_stop: tp.stop_name,
      dep_t: fp.stop_t, arr_t: tp.stop_t,
      duree: arrMin - depMin,
      rot_id: fp.rot_id, jours: fp.jours
    });
  });

  results.sort(function(a, b) { return toMin(a.dep_t) - toMin(b.dep_t); });
  return results.slice(0, maxResults);
}

function findConnectedTrips(fromStop, toStop, fromMin_now, dayName, maxResults) {
  maxResults = maxResults || 3;
  var results = [];
  var HUBS = [
    'Gare routière', 'Fogata / Leclerc', 'Monticellu centre',
    'Lozari Zone Commerciale', 'Belgodère', 'Ville-di-Parasu',
    'Palasca', 'Corbara Centre'
  ];
  var fromCanon = normStop(canonStop(fromStop));
  var toCanon   = normStop(canonStop(toStop));

  HUBS.forEach(function(hub) {
    if (hub === fromCanon || hub === toCanon) return;
    var leg1 = findDirectTrips(fromStop, hub, fromMin_now, dayName, 2);
    if (!leg1.length) return;
    leg1.forEach(function(l1) {
      var connMin = toMin(l1.arr_t) + 5;
      var leg2 = findDirectTrips(hub, toStop, connMin, dayName, 2);
      if (!leg2.length) return;
      leg2.forEach(function(l2) {
        var totalDuree = toMin(l2.arr_t) - toMin(l1.dep_t);
        if (totalDuree > 300) return;
        results.push({
          type: 'correspondance',
          leg1: l1, leg2: l2, hub: hub,
          dep_t: l1.dep_t, arr_t: l2.arr_t,
          duree: totalDuree,
          attente: toMin(l2.dep_t) - toMin(l1.arr_t)
        });
      });
    });
  });

  results.sort(function(a, b) { return toMin(a.dep_t) - toMin(b.dep_t); });
  return results.slice(0, maxResults);
}

function searchItinerary(fromStop, toStop, timeNow, dayName) {
  var now = toMin(timeNow);
  if (now === null) { var dn = new Date(); now = dn.getHours() * 60 + dn.getMinutes(); }
  if (!dayName) {
    var days = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
    dayName = days[new Date().getDay()];
  }

  var direct    = findDirectTrips(fromStop, toStop, now, dayName, 4);
  var connected = findConnectedTrips(fromStop, toStop, now, dayName, 4);
  var all = direct.concat(connected);
  all.sort(function(a, b) { return toMin(a.dep_t) - toMin(b.dep_t); });

  if (!all.length) {
    var days2 = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
    var tomorrowIdx = (days2.indexOf(dayName) + 1) % 7;
    var tomorrow = days2[tomorrowIdx];
    var d2 = findDirectTrips(fromStop, toStop, 0, tomorrow, 3);
    var c2 = findConnectedTrips(fromStop, toStop, 0, tomorrow, 3);
    var all2 = d2.concat(c2);
    all2.sort(function(a, b) { return toMin(a.dep_t) - toMin(b.dep_t); });
    return {direct: d2, connected: c2, all: all2.slice(0, 4), dayName: tomorrow, isTomorrow: true, fromStop: fromStop, toStop: toStop};
  }

  return {direct: direct, connected: connected, all: all.slice(0, 6), dayName: dayName, isTomorrow: false, fromStop: fromStop, toStop: toStop};
}


// ─── Champ départ hero ───────────────────────────────────────────

function heroFromSearch(val) {
  _heroFromStop = '';
  var sug = document.getElementById('hero-from-suggestions');
  if (!sug) return;
  if (!val || val.length < 2) { sug.style.display = 'none'; sug.innerHTML = ''; return; }

  var allStops = {};
  Object.keys(LINE_DETAILS).forEach(function(lid) {
    var d = LINE_DETAILS[lid]; if (!d || lid === 'SAM') return;
    d.sections.forEach(function(sec) {
      if (sec.rotations && sec.rotations[0])
        sec.rotations[0].stops.forEach(function(s) {
          if (s.name && s.name.length > 2) allStops[s.name] = true;
        });
    });
  });

  var matches = Object.keys(allStops).filter(function(n) {
    return n.toLowerCase().indexOf(val.toLowerCase()) >= 0;
  }).sort(function(a, b) {
    var as = a.toLowerCase().indexOf(val.toLowerCase()) === 0 ? 0 : 1;
    var bs = b.toLowerCase().indexOf(val.toLowerCase()) === 0 ? 0 : 1;
    return as - bs || a.localeCompare(b);
  }).slice(0, 7);

  if (!matches.length) { sug.style.display = 'none'; return; }

  sug.innerHTML = matches.map(function(m) {
    var safe = m.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    return '<div style="padding:10px 14px;border-bottom:1px solid var(--border-l,#EDF2F7);cursor:pointer;display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700"'
      + ' data-stop="' + safe + '" onclick="heroFromSelect(this.dataset.stop)">'
      + '<span style="font-size:14px">&#128205;</span>' + m + '</div>';
  }).join('');
  sug.style.display = 'block';
}

function heroFromSelect(stopName) {
  _heroFromStop = stopName;
  var inp = document.getElementById('hero-from-input');
  if (inp) inp.value = stopName;
  var sug = document.getElementById('hero-from-suggestions');
  if (sug) { sug.style.display = 'none'; sug.innerHTML = ''; }
  var lbl = document.getElementById('hero-depart-label');
  if (lbl) lbl.textContent = stopName;
}

function heroFromKey(e) {
  var sug   = document.getElementById('hero-from-suggestions');
  var items = sug ? sug.querySelectorAll('[data-stop]') : [];
  if (!items.length) {
    if (e.key === 'Enter') { _heroFromStop = (document.getElementById('hero-from-input') || {value: ''}).value.trim(); }
    return;
  }
  var active = sug.querySelector('[data-stop].active-sug');
  var idx    = active ? parseInt(active.dataset.idx || '0', 10) : -1;
  if (e.key === 'ArrowDown') {
    e.preventDefault(); idx = Math.min(idx + 1, items.length - 1);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault(); idx = Math.max(idx - 1, 0);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (active) { heroFromSelect(active.dataset.stop); return; }
    heroFromSelect((document.getElementById('hero-from-input') || {value: ''}).value.trim());
    return;
  } else if (e.key === 'Escape') {
    sug.style.display = 'none'; return;
  } else { return; }
  items.forEach(function(it, i) {
    it.classList.toggle('active-sug', i === idx);
    it.style.background = (i === idx) ? 'var(--bg,#F5F6F8)' : '';
    it.dataset.idx = i;
  });
}


// ─── Champ destination hero ──────────────────────────────────────

function heroDestSearch(val) {
  var clearBtn = document.getElementById('hero-dest-clear');
  if (clearBtn) clearBtn.style.display = val ? 'block' : 'none';
  var sug = document.getElementById('hero-dest-suggestions');
  if (!sug) return;
  if (!val || val.length < 2) { sug.style.display = 'none'; sug.innerHTML = ''; return; }

  var allStops = {};
  Object.keys(LINE_DETAILS).forEach(function(lid) {
    var d = LINE_DETAILS[lid]; if (!d || lid === 'SAM') return;
    d.sections.forEach(function(sec) {
      if (sec.rotations && sec.rotations[0])
        sec.rotations[0].stops.forEach(function(s) {
          if (s.name && s.name.length > 2) allStops[s.name] = true;
        });
    });
  });

  var matches = Object.keys(allStops).filter(function(n) {
    return n.toLowerCase().indexOf(val.toLowerCase()) >= 0;
  }).sort(function(a, b) {
    var as = a.toLowerCase().indexOf(val.toLowerCase()) === 0 ? 0 : 1;
    var bs = b.toLowerCase().indexOf(val.toLowerCase()) === 0 ? 0 : 1;
    return as - bs || a.localeCompare(b);
  }).slice(0, 7);

  if (!matches.length) { sug.style.display = 'none'; sug.innerHTML = ''; return; }

  sug.innerHTML = matches.map(function(m, i) {
    return '<div class="hero-sug-item" data-stop="' + m.replace(/"/g, '&quot;') + '" data-idx="' + i + '"'
      + ' style="padding:10px 14px;border-bottom:1px solid var(--border-l);cursor:pointer;display:flex;align-items:center;gap:8px"'
      + ' onclick="heroDestSelect(this.dataset.stop)">'
      + '<span style="font-size:14px">📍</span>'
      + '<span style="font-size:13px;font-weight:700;color:var(--text)">' + m + '</span>'
      + '</div>';
  }).join('');
  sug.style.display = 'block';
}

function heroDestSelect(stopName) {
  var inp = document.getElementById('hero-dest-input');
  if (inp) inp.value = stopName;
  var sug = document.getElementById('hero-dest-suggestions');
  if (sug) { sug.style.display = 'none'; sug.innerHTML = ''; }
  var clearBtn = document.getElementById('hero-dest-clear');
  if (clearBtn) clearBtn.style.display = 'block';
  launchHeroItin(stopName);
}

function heroDestKey(e) {
  var sug   = document.getElementById('hero-dest-suggestions');
  var items = sug ? sug.querySelectorAll('.hero-sug-item') : [];
  if (!items.length) {
    if (e.key === 'Enter') launchHeroItin(document.getElementById('hero-dest-input').value.trim());
    return;
  }
  var active = sug.querySelector('.hero-sug-item.active');
  var idx    = active ? parseInt(active.getAttribute('data-idx'), 10) : -1;
  if (e.key === 'ArrowDown') {
    e.preventDefault(); idx = Math.min(idx + 1, items.length - 1);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault(); idx = Math.max(idx - 1, 0);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (active) { heroDestSelect(active.getAttribute('data-stop')); return; }
    launchHeroItin(document.getElementById('hero-dest-input').value.trim());
    return;
  } else if (e.key === 'Escape') {
    sug.style.display = 'none'; return;
  } else { return; }
  items.forEach(function(it) { it.classList.remove('active'); it.style.background = ''; });
  items[idx].classList.add('active');
  items[idx].style.background = 'var(--bg)';
}

function clearHeroDest() {
  var inp = document.getElementById('hero-dest-input');
  if (inp) { inp.value = ''; inp.focus(); }
  var sug = document.getElementById('hero-dest-suggestions');
  if (sug) { sug.style.display = 'none'; sug.innerHTML = ''; }
  var cb = document.getElementById('hero-dest-clear');
  if (cb) cb.style.display = 'none';
}

function launchHeroItin(toStop) {
  var fromStop = _heroFromStop;
  if (!fromStop) {
    var lbl = document.getElementById('hero-depart-label');
    fromStop = lbl ? lbl.textContent.replace(/\s*\(~\d+m\)/, '').trim() : '';
    if (fromStop === 'Localisation en cours...' || fromStop === 'Sélectionner un départ') fromStop = '';
  }
  openItinScreen(fromStop, toStop);
}


// ─── Overlay itinéraire ──────────────────────────────────────────

function openItinScreen(fromStop, toStop) {
  var screen = document.getElementById('itin-screen');
  if (!screen) return;
  screen.style.display = 'flex';
  var inpFrom = document.getElementById('itin-from');
  var inpTo   = document.getElementById('itin-to');
  if (inpFrom) inpFrom.value = fromStop || '';
  if (inpTo)   inpTo.value   = toStop   || '';
  updateItinRouteLabel();
  if (fromStop && toStop) {
    setTimeout(doSearchItin, 150);
  } else {
    setTimeout(function() {
      var el = !fromStop ? document.getElementById('itin-from') : document.getElementById('itin-to');
      if (el) el.focus();
    }, 200);
  }
}

function closeItinScreen() {
  var screen = document.getElementById('itin-screen');
  if (screen) screen.style.display = 'none';
  var hd = document.getElementById('hero-dest-input');
  if (hd) hd.value = '';
  var cb = document.getElementById('hero-dest-clear');
  if (cb) cb.style.display = 'none';
}

function updateItinRouteLabel() {
  var from = (document.getElementById('itin-from') || {value: ''}).value;
  var to   = (document.getElementById('itin-to')   || {value: ''}).value;
  var lbl  = document.getElementById('itin-route-label');
  if (lbl) lbl.textContent = from && to ? from + ' → ' + to : from || to || '';
}

function swapItinFields() {
  var f = document.getElementById('itin-from');
  var t = document.getElementById('itin-to');
  if (!f || !t) return;
  var tmp = f.value; f.value = t.value; t.value = tmp;
  updateItinRouteLabel();
  if (f.value && t.value) doSearchItin();
}

function itinFieldSearch(val, field) {
  document.getElementById('itin-field-active').value = field;
  updateItinRouteLabel();
  var sug = document.getElementById('itin-inline-sug');
  if (!sug) return;
  if (!val || val.length < 2) { sug.style.display = 'none'; sug.innerHTML = ''; return; }

  var allStops = {};
  Object.keys(LINE_DETAILS).forEach(function(lid) {
    var d = LINE_DETAILS[lid]; if (!d || lid === 'SAM') return;
    d.sections.forEach(function(sec) {
      if (sec.rotations && sec.rotations[0])
        sec.rotations[0].stops.forEach(function(s) {
          if (s.name && s.name.length > 2) allStops[s.name] = true;
        });
    });
  });

  var matches = Object.keys(allStops).filter(function(n) {
    return n.toLowerCase().indexOf(val.toLowerCase()) >= 0;
  }).sort(function(a, b) {
    var as = a.toLowerCase().indexOf(val.toLowerCase()) === 0 ? 0 : 1;
    var bs = b.toLowerCase().indexOf(val.toLowerCase()) === 0 ? 0 : 1;
    return as - bs || a.localeCompare(b);
  }).slice(0, 7);

  if (!matches.length) { sug.style.display = 'none'; return; }

  sug.innerHTML = matches.map(function(m) {
    var safe = m.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    return '<div style="padding:10px 14px;border-bottom:1px solid var(--border-l);cursor:pointer;display:flex;align-items:center;gap:8px"'
      + ' data-stop="' + safe + '"'
      + ' onclick="itinSelectStop(this.dataset.stop)">'
      + '<span style="font-size:14px">&#128205;</span>' + m + '</div>';
  }).join('');
  sug.style.display = 'block';
}

function itinSelectStop(stopName) {
  var field = (document.getElementById('itin-field-active') || {value: 'to'}).value;
  var inp   = document.getElementById('itin-' + field);
  if (inp) inp.value = stopName;
  var sug = document.getElementById('itin-inline-sug');
  if (sug) { sug.style.display = 'none'; sug.innerHTML = ''; }
  updateItinRouteLabel();
  var from = (document.getElementById('itin-from') || {value: ''}).value;
  var to   = (document.getElementById('itin-to')   || {value: ''}).value;
  if (from && to) setTimeout(doSearchItin, 100);
}

function doSearchItin() {
  var from = (document.getElementById('itin-from') || {value: ''}).value.trim();
  var to   = (document.getElementById('itin-to')   || {value: ''}).value.trim();
  if (!from) { showToast('Entrez un arrêt de départ'); return; }
  if (!to)   { showToast('Entrez un arrêt de destination'); return; }
  _itinFrom = from; _itinTo = to;
  updateItinRouteLabel();

  var now     = new Date();
  var timeNow = ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2);
  var days    = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
  var dayName = days[now.getDay()];

  var resEl = document.getElementById('itin-results');
  if (resEl) resEl.innerHTML = '<div style="padding:32px;text-align:center;color:var(--text3,#9AA5B1);font-size:13px;font-weight:700">Recherche en cours...</div>';

  var sug = document.getElementById('itin-inline-sug');
  if (sug) { sug.style.display = 'none'; sug.innerHTML = ''; }

  var result = searchItinerary(from, to, timeNow, dayName);
  renderItinResults(result, from, to);
}

function doSearchItinStop(stopName) {
  var activeField = document.getElementById('itin-active-field');
  var field = activeField ? activeField.value : 'to';
  var inp   = document.getElementById('itin-' + (field === 'from' ? 'from' : 'to'));
  if (inp) inp.value = stopName;
  document.getElementById('itin-suggestions').innerHTML = '';
  if (field === 'from') _itinFrom = stopName;
  else _itinTo = stopName;
  var from = document.getElementById('itin-from').value.trim();
  var to   = document.getElementById('itin-to').value.trim();
  if (from && to) doSearchItin();
}


// ─── Rendu des résultats ─────────────────────────────────────────

function renderItinResults(result, from, to) {
  var el = document.getElementById('itin-results');
  if (!el) return;
  var lbl = document.getElementById('itin-route-label');
  if (lbl) lbl.textContent = from + ' → ' + to;

  if (!result.all || !result.all.length) {
    var fromNorm = normStop(canonStop(from));
    var toNorm   = normStop(canonStop(to));
    var idx2     = buildStopIndex();
    var fromLinesAll = (idx2[fromNorm] || []).map(function(e) { return e.lid; });
    var toLineAll    = (idx2[toNorm]   || []).map(function(e) { return e.lid; });
    var fromLines = fromLinesAll.filter(function(v, i) { return fromLinesAll.indexOf(v) === i; });
    var toLines   = toLineAll.filter(function(v, i) { return toLineAll.indexOf(v) === i; });

    el.innerHTML = '<div style="padding:24px 16px;text-align:center">'
      + '<div style="font-size:36px;margin-bottom:10px">&#128652;</div>'
      + '<div style="font-size:15px;font-weight:900;color:var(--text,#1E272D);margin-bottom:8px">Aucun trajet trouvé</div>'
      + '<div style="font-size:13px;color:var(--text3,#9AA5B1);line-height:1.6;margin-bottom:16px">'
      + 'Pas de correspondance disponible ' + result.dayName + ' depuis maintenant.'
      + '</div>'
      + (fromLines.length ? '<div style="background:var(--bg,#F5F6F8);border-radius:10px;padding:12px 14px;margin-bottom:8px;text-align:left">'
        + '<div style="font-size:11px;font-weight:900;color:var(--text3);text-transform:uppercase;letter-spacing:.8px;margin-bottom:6px">Lignes depuis "' + from + '"</div>'
        + '<div style="display:flex;gap:6px;flex-wrap:wrap">'
        + fromLines.map(function(lid) {
            var col = COLORS[lid] || '#009641';
            return '<span style="display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:7px;background:' + col + ';color:#fff;font-size:10px;font-weight:900">' + lid + '</span>';
          }).join('')
        + '</div></div>' : '')
      + (toLines.length ? '<div style="background:var(--bg,#F5F6F8);border-radius:10px;padding:12px 14px;text-align:left">'
        + '<div style="font-size:11px;font-weight:900;color:var(--text3);text-transform:uppercase;letter-spacing:.8px;margin-bottom:6px">Lignes vers "' + to + '"</div>'
        + '<div style="display:flex;gap:6px;flex-wrap:wrap">'
        + toLines.map(function(lid) {
            var col = COLORS[lid] || '#009641';
            return '<span style="display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:7px;background:' + col + ';color:#fff;font-size:10px;font-weight:900">' + lid + '</span>';
          }).join('')
        + '</div></div>' : '')
      + '<div style="margin-top:12px;font-size:12px;color:var(--text3)">'
      + 'Note : les noms des arrêts varient selon les lignes. Essayez des variantes ou appelez le 04 95 61 39 37.'
      + '</div>'
      + '</div>';
    return;
  }

  var dayLabel   = (result.isTomorrow ? 'Demain · ' : "Aujourd'hui · ") + result.dayName;
  var countLabel = result.all.length + ' itinéraire' + (result.all.length > 1 ? 's' : '');

  var html = '<div style="padding:8px 14px 4px;font-size:11px;font-weight:900;color:var(--text3);text-transform:uppercase;letter-spacing:1px">'
    + countLabel + ' · ' + dayLabel + '</div>';

  result.all.forEach(function(trip, i) {
    html += trip.type === 'direct' ? renderDirectCard(trip, i === 0) : renderConnectedCard(trip, i === 0);
  });
  el.innerHTML = html;
}

function renderDirectCard(trip, isBest) {
  var col = trip.color || '#009641';
  return '<div style="margin:0 12px 10px;border-radius:14px;border:1.5px solid ' + (isBest ? col : 'var(--border)') + ';overflow:hidden;box-shadow:' + (isBest ? '0 2px 12px ' + col + '33' : 'var(--shadow-sm)') + '">'
    + '<div style="background:' + (isBest ? col : 'var(--bg)') + ';padding:10px 14px;display:flex;align-items:center;gap:8px">'
    + '<div style="width:28px;height:28px;border-radius:7px;background:' + (isBest ? 'rgba(255,255,255,.2)' : col) + ';color:#fff;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:900">' + trip.lid + '</div>'
    + '<div style="flex:1;color:' + (isBest ? '#fff' : col) + ';font-size:12px;font-weight:800">' + (trip.label || trip.lid).split('–').slice(1).join('–').trim() + '</div>'
    + (isBest ? '<div style="background:rgba(255,255,255,.2);color:#fff;border-radius:20px;padding:2px 8px;font-size:10px;font-weight:900">⭐ Meilleur</div>' : '')
    + '</div>'
    + '<div style="background:#fff;padding:12px 14px">'
    + '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">'
    + '<div style="font-family:DM Mono,monospace;font-size:18px;font-weight:700;color:' + col + '">' + trip.dep_t + '</div>'
    + '<div style="flex:1;height:2px;background:linear-gradient(90deg,' + col + ',var(--border))"></div>'
    + '<div style="font-family:DM Mono,monospace;font-size:18px;font-weight:700;color:var(--text)">' + trip.arr_t + '</div>'
    + '</div>'
    + '<div style="display:flex;gap:16px;font-size:11px;color:var(--text3);font-weight:700">'
    + '<span>📍 ' + trip.dep_stop + '</span>'
    + '<span style="color:var(--text3)">→</span>'
    + '<span>📍 ' + trip.arr_stop + '</span>'
    + '</div>'
    + '<div style="margin-top:6px;font-size:11px;color:var(--text3);font-weight:700">⏱ ' + trip.duree + ' min · Trajet direct</div>'
    + '</div>'
    + '</div>';
}

function renderConnectedCard(trip, isBest) {
  var l1 = trip.leg1, l2 = trip.leg2;
  var col1 = l1.color || '#009641', col2 = l2.color || '#0891B2';
  var attente = trip.attente || 0;
  return '<div style="margin:0 12px 10px;border-radius:14px;border:1.5px solid var(--border);overflow:hidden;box-shadow:var(--shadow-sm)">'
    + '<div style="background:var(--bg);padding:8px 14px;display:flex;align-items:center;gap:6px">'
    + '<div style="width:24px;height:24px;border-radius:6px;background:' + col1 + ';color:#fff;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:900">' + l1.lid + '</div>'
    + '<span style="font-size:11px;color:var(--text3);font-weight:700">→</span>'
    + '<div style="width:24px;height:24px;border-radius:6px;background:' + col2 + ';color:#fff;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:900">' + l2.lid + '</div>'
    + '<div style="flex:1;font-size:11px;font-weight:800;color:var(--text)">Avec correspondance</div>'
    + '<div style="font-size:10px;color:var(--text3);font-weight:700">' + trip.duree + ' min</div>'
    + '</div>'
    + '<div style="background:#fff;padding:10px 14px">'
    + '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">'
    + '<div style="font-family:DM Mono,monospace;font-weight:700;font-size:14px;color:' + col1 + ';min-width:44px">' + l1.dep_t + '</div>'
    + '<div style="width:20px;height:20px;border-radius:5px;background:' + col1 + ';color:#fff;display:flex;align-items:center;justify-content:center;font-size:8px;font-weight:900;flex-shrink:0">' + l1.lid + '</div>'
    + '<div style="font-size:12px;color:var(--text);font-weight:700;flex:1">' + l1.dep_stop + ' → ' + l1.arr_stop + '</div>'
    + '</div>'
    + '<div style="display:flex;align-items:center;gap:8px;margin:6px 0 6px 44px">'
    + '<div style="width:20px;height:20px;border-radius:50%;border:2px dashed var(--border);display:flex;align-items:center;justify-content:center;font-size:9px;flex-shrink:0">🔄</div>'
    + '<div style="font-size:11px;color:var(--text3);font-weight:700">Correspondance à <strong>' + trip.hub + '</strong> · attente ' + attente + ' min</div>'
    + '</div>'
    + '<div style="display:flex;align-items:center;gap:8px">'
    + '<div style="font-family:DM Mono,monospace;font-weight:700;font-size:14px;color:' + col2 + ';min-width:44px">' + l2.dep_t + '</div>'
    + '<div style="width:20px;height:20px;border-radius:5px;background:' + col2 + ';color:#fff;display:flex;align-items:center;justify-content:center;font-size:8px;font-weight:900;flex-shrink:0">' + l2.lid + '</div>'
    + '<div style="font-size:12px;color:var(--text);font-weight:700;flex:1">' + l2.dep_stop + ' → ' + l2.arr_stop + '</div>'
    + '</div>'
    + '<div style="margin-top:4px;text-align:right;font-family:DM Mono,monospace;font-size:14px;font-weight:700;color:var(--text)">Arrivée ' + l2.arr_t + '</div>'
    + '</div></div>';
}
