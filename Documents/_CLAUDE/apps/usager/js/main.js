// ── apps/usager/js/main.js ────────────────────────────────────────
// Point d'entrée : init, navigation, UI utilities, chargement données
// Dépend de : tous les autres modules usager + modules partagés
// Chargé en dernier — tous les autres scripts sont déjà définis
// ─────────────────────────────────────────────────────────────────

// Note: LINE_DETAILS, STOP_NORMALIZE, COLORS, LABELS, REG, TAD_IDS
//       sont déclarés dans shared/constants.js (chargé avant ce fichier)
// Note: DEMAND_STOPS déclaré dans reservation.js
// Note: sbGet, sbGetCfg, sbPost viennent de shared/supabase.js

var _toastT;

// ─── Initialisation ──────────────────────────────────────────────

async function init() {
  setTimeout(function() {
    var sp = document.getElementById('splash');
    if (sp) sp.classList.add('hide');
  }, 800);

  try {
    var h = new Date().getHours();
    var greet = h < 12 ? 'Bonjour' : h < 18 ? 'Bonne après-midi' : 'Bonsoir';
    var greetEl = document.getElementById('hero-greeting');
    if (greetEl) greetEl.textContent = greet;
    renderDeparts();
    renderHorList();
    renderStops();
    initResa();
  } catch(err) {
    console.error('[init]', err);
  }

  tryAutoLogin();

  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      function(p) {
        findNearestStop(p.coords.latitude, p.coords.longitude);
        var gb = document.getElementById('geoloc-banner');
        if (gb) gb.style.display = 'none';
      },
      function() {
        var lbl = document.getElementById('hero-depart-label');
        if (lbl) lbl.textContent = 'Sélectionner un départ';
      },
      {timeout: 5000, maximumAge: 60000}
    );
  }

  sbLoadData();
}

async function sbLoadData() {
  try {
    var ds = await sbGet('demand_stops');
    if (ds) DEMAND_STOPS = ds;

    var keys = ['L1','L2','L3','L4','L5','L6','L7','L8','L9','L10','L11','L12','L14','SAM'];
    var results = await Promise.all([
      Promise.all(keys.map(function(lid) {
        return sbGetCfg('app_line_' + lid)
          .then(function(d) { if (d) LINE_DETAILS[lid] = d; })
          .catch(function() {});
      })),
      sbGetCfg('app_stop_aliases').catch(function() { return null; })
    ]);

    var aliasData = results[1];
    if (aliasData && typeof aliasData === 'object') {
      Object.assign(STOP_NORMALIZE, aliasData);
    }

    renderDeparts();
    renderHorList();
    renderStops();
  } catch(e) {
    console.warn('[Supabase]', e.message);
  }
}


// ─── Navigation ──────────────────────────────────────────────────

function navTo(scId, el) {
  document.querySelectorAll('.screen').forEach(function(s) { s.classList.remove('active'); });
  document.getElementById(scId).classList.add('active');
  document.querySelectorAll('.nav-item').forEach(function(n) { n.classList.remove('active'); });
  el.classList.add('active');
  document.getElementById('screen-wrap').scrollTo(0, 0);

  var T = {
    'sc-accueil':     ['A Balanina',     'Réseau de transport Balagne'],
    'sc-horaires':    ['Horaires',        'Lignes et arrêts'],
    'sc-reservation': ['Réservation',     'Transport à la demande'],
    'sc-carte':       ['Carte',           'Réseau A Balanina'],
    'sc-infos':       ['Informations',    'Actualités & contact'],
    'sc-compte':      ['Mon compte',      'Espace personnel']
  };
  if (T[scId]) {
    document.getElementById('topbar-title').textContent = T[scId][0];
    document.getElementById('topbar-sub').textContent   = T[scId][1];
  }
}


// ─── Overlays ────────────────────────────────────────────────────

function openOverlay(id) {
  document.getElementById(id).classList.add('open');
  if (id === 'overlay-recherche') {
    setTimeout(function() { document.getElementById('search-inp').focus(); }, 200);
  }
}

function closeOverlay(id) {
  document.getElementById(id).classList.remove('open');
}


// ─── Toast ───────────────────────────────────────────────────────

function showToast(msg) {
  var t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(_toastT);
  _toastT = setTimeout(function() { t.classList.remove('show'); }, 3000);
}


// ─── Toggle info ─────────────────────────────────────────────────

function toggleInfo(id, arrId) {
  var el  = document.getElementById(id);
  var arr = document.getElementById(arrId);
  if (!el) return;
  var open = el.style.display !== 'none';
  el.style.display = open ? 'none' : 'block';
  if (arr) arr.textContent = open ? '▾' : '▴';
}


// ─── Notifications ───────────────────────────────────────────────

function showNotifs() {
  openOverlay('overlay-notifs');
  document.getElementById('notif-badge').style.display = 'none';
}


// ─── Popup générique ─────────────────────────────────────────────

function showPopup(icon, title, msg, btnLabel, btnAction) {
  var id  = 'popup-msg-' + Date.now();
  var div = document.createElement('div');
  div.id  = id;
  div.style.cssText = 'position:fixed;inset:0;z-index:500;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:24px;backdrop-filter:blur(4px)';
  div.innerHTML = '<div style="background:#fff;border-radius:20px;padding:28px 24px;max-width:340px;width:100%;text-align:center;box-shadow:0 8px 40px rgba(0,0,0,.15)">'
    + '<div style="font-size:48px;margin-bottom:12px">' + icon + '</div>'
    + '<div style="font-size:18px;font-weight:900;color:var(--text,#1E272D);margin-bottom:8px">' + title + '</div>'
    + '<div style="font-size:14px;color:#4A5568;line-height:1.6;margin-bottom:20px">' + msg + '</div>'
    + '<button id="btn-' + id + '" style="background:var(--green,#009641);color:#fff;border:none;border-radius:12px;padding:13px 24px;font-size:14px;font-weight:800;cursor:pointer;width:100%">' + (btnLabel || 'OK') + '</button>'
    + '</div>';
  document.body.appendChild(div);
  document.getElementById('btn-' + id).onclick = function() {
    div.remove();
    if (btnAction) btnAction();
  };
}


// ─── Prochains départs ───────────────────────────────────────────

function renderDeparts() {
  var now   = new Date();
  var hhmm  = ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2);
  var days  = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
  var today = days[now.getDay()];
  var deps  = [];

  Object.keys(LINE_DETAILS).forEach(function(lid) {
    var d = LINE_DETAILS[lid]; if (!d) return;
    d.sections.forEach(function(sec) {
      if (!sec.jours || sec.jours.indexOf(today) < 0) return;
      sec.rotations.forEach(function(rot) {
        if (rot.dep && rot.dep > hhmm && rot.dep !== '?') {
          var mins = timeDiff(hhmm, rot.dep);
          var stop = rot.stops && rot.stops[0] ? rot.stops[0].name : 'Gare routière';
          deps.push({lid: lid, dep: rot.dep, mins: mins, stop: stop});
        }
      });
    });
  });

  deps.sort(function(a, b) { return a.dep.localeCompare(b.dep); });
  var el = document.getElementById('departs-list');
  if (!deps.length) {
    el.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text3);font-size:13px;font-weight:600">Plus de départs aujourd\'hui</div>';
    return;
  }
  el.innerHTML = deps.slice(0, 8).map(function(d) {
    var cls = d.mins <= 3 ? 'depart-time now' : d.mins <= 10 ? 'depart-time soon' : 'depart-time';
    var lbl = d.mins <= 1 ? 'Maintenant' : d.mins <= 10 ? 'Dans ' + d.mins + ' min' : d.dep;
    var col = COLORS[d.lid] || '#009641';
    return '<div class="depart-item" onclick="openDetail(\'' + d.lid + '\')">'
      + '<div class="line-badge" style="background:' + col + '">' + d.lid + '</div>'
      + '<div style="flex:1"><div class="depart-route">' + d.lid + ' – ' + (LABELS[d.lid] || d.lid) + '</div>'
      + '<div class="depart-stop">' + d.stop + '</div></div>'
      + '<div class="' + cls + '">' + lbl + '</div></div>';
  }).join('');
}

function timeDiff(a, b) {
  var ap = a.split(':'), bp = b.split(':');
  return (parseInt(bp[0], 10) * 60 + parseInt(bp[1], 10)) - (parseInt(ap[0], 10) * 60 + parseInt(ap[1], 10));
}


// ─── Liste des arrêts (onglet Carte) ────────────────────────────

function renderStops() {
  var all = {};
  Object.keys(LINE_DETAILS).forEach(function(lid) {
    var d = LINE_DETAILS[lid]; if (!d) return;
    d.sections.forEach(function(sec) {
      if (sec.rotations && sec.rotations[0]) {
        sec.rotations[0].stops.forEach(function(s) {
          if (!s.name) return;
          if (!all[s.name]) all[s.name] = [];
          if (all[s.name].indexOf(lid) < 0) all[s.name].push(lid);
        });
      }
    });
  });

  var names = Object.keys(all).filter(function(n) {
    return n.toLowerCase().indexOf('tad') < 0;
  }).sort();

  document.getElementById('stops-list').innerHTML = names.slice(0, 25).map(function(name) {
    var lids = all[name];
    var bdg  = lids.map(function(l) {
      var c = COLORS[l] || '#009641';
      return '<span style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:5px;background:' + c + ';color:#fff;font-size:9px;font-weight:900;margin-right:3px">' + l + '</span>';
    }).join('');
    return '<div class="depart-item" style="cursor:default"><span style="font-size:18px">📍</span>'
      + '<div style="flex:1"><div class="depart-route">' + name + '</div>'
      + '<div class="depart-stop" style="margin-top:4px">' + bdg + '</div></div></div>';
  }).join('');
}


// ─── Recherche globale ───────────────────────────────────────────

function doSearch(q) {
  var el = document.getElementById('search-results');
  q = q.toLowerCase().trim();
  if (!q) { el.innerHTML = ''; return; }
  var res = [];

  Object.keys(LABELS).forEach(function(lid) {
    if (lid.toLowerCase().indexOf(q) >= 0 || LABELS[lid].toLowerCase().indexOf(q) >= 0)
      res.push({type: 'line', lid: lid});
  });

  var seen = {};
  Object.keys(LINE_DETAILS).forEach(function(lid) {
    var d = LINE_DETAILS[lid]; if (!d) return;
    d.sections.forEach(function(sec) {
      if (sec.rotations && sec.rotations[0]) {
        sec.rotations[0].stops.forEach(function(s) {
          if (s.name && s.name.toLowerCase().indexOf(q) >= 0 && !seen[s.name]) {
            seen[s.name] = true;
            res.push({type: 'stop', name: s.name, lid: lid});
          }
        });
      }
    });
  });

  var col2 = function(lid) { return COLORS[lid] || '#009641'; };
  el.innerHTML = res.slice(0, 10).map(function(r) {
    if (r.type === 'line') {
      return '<div class="line-list-item" onclick="closeOverlay(\'overlay-recherche\');openDetail(\'' + r.lid + '\')">'
        + '<div class="line-badge" style="background:' + col2(r.lid) + '">' + r.lid + '</div>'
        + '<div style="flex:1"><div class="line-name">' + r.lid + ' – ' + (LABELS[r.lid] || r.lid) + '</div></div>'
        + '<span class="chevron">›</span></div>';
    }
    return '<div class="depart-item" onclick="closeOverlay(\'overlay-recherche\');openDetail(\'' + r.lid + '\')">'
      + '<span style="font-size:20px">📍</span>'
      + '<div style="flex:1"><div class="depart-route">' + r.name + '</div>'
      + '<div class="depart-stop">Ligne ' + r.lid + '</div></div>'
      + '<span class="chevron">›</span></div>';
  }).join('') || '<div style="padding:16px;text-align:center;color:var(--text3);font-size:13px">Aucun résultat</div>';
}


// ─── Signalement ─────────────────────────────────────────────────

async function submitSignal() {
  var type  = document.getElementById('sig-type').value;
  var ligne = document.getElementById('sig-ligne').value;
  var desc  = document.getElementById('sig-desc').value.trim();
  var email = document.getElementById('sig-email').value.trim();
  if (!desc) { showToast('Décrivez le problème'); return; }
  var obj = {
    type:        'signalement',
    signal_type: type,
    line:        ligne || null,
    description: desc,
    email:       email || null,
    created_at:  new Date().toISOString()
  };
  await sbPost('reservations', obj).catch(function() {});
  closeOverlay('overlay-signal');
  showToast('Signalement envoyé, merci !');
  document.getElementById('sig-desc').value = '';
}


// ─── Démarrage ───────────────────────────────────────────────────

window.onload = init;
