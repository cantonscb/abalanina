// ── apps/usager/js/reservation.js ────────────────────────────────
// Formulaire de réservation TAD et historique
// Dépend de : shared/supabase.js (sbGet, sbPost)
//             shared/constants.js (LINE_DETAILS, LABELS, TAD_IDS, COLORS)
//             auth.js (CURRENT_USER)
// ─────────────────────────────────────────────────────────────────

var PAX          = 1;
var DEMAND_STOPS = [];

function initResa() {
  loadResaHistory();
  var t = new Date().toISOString().split('T')[0];
  document.getElementById('resa-date').value = t;
  document.getElementById('resa-date').min   = t;
}

function onResaType() {
  prefillResaFromUser();
  var type  = document.getElementById('resa-type').value;
  document.getElementById('resa-fields').style.display = type ? 'block' : 'none';
  if (!type) return;
  var ligEl = document.getElementById('resa-ligne');
  var ids   = type === 'tad' ? TAD_IDS : ['L2','L3','L4','L12','L14'];
  ligEl.innerHTML = '<option value="">--</option>' + ids.map(function(l) {
    return '<option value="' + l + '">' + l + ' – ' + (LABELS[l] || l) + '</option>';
  }).join('');
  ligEl.onchange = function() {
    var t2 = document.getElementById('resa-type').value;
    onResaLigne(t2);
  };
}

function onResaLigne(type) {
  var lid = document.getElementById('resa-ligne').value;
  if (!lid) return;
  var d = LINE_DETAILS[lid];

  var JOUR_MAP = {'Lundi':1,'Mardi':2,'Mercredi':3,'Jeudi':4,'Vendredi':5,'Samedi':6,'Dimanche':0};
  var allJours = [];
  if (d && d.sections) {
    d.sections.forEach(function(sec) {
      (sec.jours || []).forEach(function(j) {
        if (allJours.indexOf(j) < 0) allJours.push(j);
      });
    });
  }

  var rotsByDay = {};
  if (d && d.sections) {
    d.sections.forEach(function(sec) {
      (sec.jours || []).forEach(function(jour) {
        if (!rotsByDay[jour]) rotsByDay[jour] = [];
        (sec.rotations || []).forEach(function(r) {
          if (r.dep && r.dep !== '?') {
            if (rotsByDay[jour].indexOf(r.dep) < 0) rotsByDay[jour].push(r.dep);
          }
        });
      });
    });
  }

  var options = [];
  var now = new Date(); now.setHours(0, 0, 0, 0);
  for (var di = 1; di <= 14; di++) {
    var dt = new Date(now.getTime() + di * 86400000);
    var dayNum  = dt.getDay();
    var dayName = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'][dayNum];
    if (allJours.indexOf(dayName) < 0) continue;
    var rots = (rotsByDay[dayName] || []).slice().sort();
    if (!rots.length) continue;
    var dateStr     = dt.toISOString().split('T')[0];
    var dateDisplay = ('0' + dt.getDate()).slice(-2) + '/' + ('0' + (dt.getMonth() + 1)).slice(-2) + '/' + dt.getFullYear();
    rots.forEach(function(r) {
      options.push({value: dateStr + '|' + r, label: r + '  —  ' + dayName + ' ' + dateDisplay});
    });
    if (rots.length >= 2) {
      options.push({value: dateStr + '|' + rots.join('/'), label: rots.join(' / ') + '  —  ' + dayName + ' ' + dateDisplay});
    }
  }

  var depEl = document.getElementById('resa-dep');
  if (depEl) {
    depEl.innerHTML = '<option value="">-- Choisir date et heure --</option>'
      + options.map(function(o) { return '<option value="' + o.value + '">' + o.label + '</option>'; }).join('');
  }

  var dateEl = document.getElementById('resa-date');
  if (dateEl && dateEl.parentElement) dateEl.parentElement.style.display = 'none';

  var stops = [];
  if (d && d.sections) {
    d.sections.forEach(function(sec) {
      if (sec.rotations && sec.rotations[0]) {
        sec.rotations[0].stops.forEach(function(s) {
          if (s.name && stops.indexOf(s.name) < 0) stops.push(s.name);
        });
      }
    });
  }
  if (!stops.length) {
    stops = DEMAND_STOPS.filter(function(s) { return s.line === lid; }).map(function(s) { return s.name; });
  }
  stops = stops.filter(function(v, i) { return stops.indexOf(v) === i; });
  var sopts = '<option value="">-- Arrêt --</option>' + stops.map(function(s) { return '<option>' + s + '</option>'; }).join('');
  document.getElementById('resa-montee').innerHTML   = sopts;
  document.getElementById('resa-descente').innerHTML = sopts;
}

function changePax(d) {
  PAX = Math.max(1, Math.min(8, PAX + d));
  document.getElementById('pax-val').textContent = PAX;
}

async function loadResaHistory() {
  var el = document.getElementById('resa-hist');
  if (!el) return;
  var hist = JSON.parse(localStorage.getItem('ab_resa_hist') || '[]');

  if (CURRENT_USER) {
    try {
      var prenom = (CURRENT_USER.user_metadata ? CURRENT_USER.user_metadata.prenom : '') || '';
      var sessRaw = localStorage.getItem('ab_session') || sessionStorage.getItem('ab_session') || '{}';
      var sessToken = (JSON.parse(sessRaw).token) || SUPABASE_ANON;
      var r = await fetch(SUPABASE_URL + '/rest/v1/reservations?prenom=eq.' + encodeURIComponent(prenom) + '&order=created_at.desc&limit=10', {
        headers: {'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + sessToken}
      });
      if (r.ok) {
        var sbResas = await r.json();
        sbResas.forEach(function(sr) {
          if (!hist.some(function(h) { return h.key === sr.key; })) {
            hist.push({
              key: sr.key, tad_line: sr.tad_line, day: sr.day,
              time: sr.time, iso_date: sr.iso_date, montee: sr.montee,
              descente: sr.descente, pax: sr.pax, nom: sr.prenom, tel: sr.tel,
              ts: new Date(sr.created_at).getTime()
            });
          }
        });
        hist.sort(function(a, b) { return (b.ts || 0) - (a.ts || 0); });
      }
    } catch(e) { console.warn('[Hist]', e.message); }
  }

  if (!hist.length) {
    el.innerHTML = '<div style="padding:24px;text-align:center;color:var(--text3);font-size:13px;font-weight:600">'
      + (CURRENT_USER ? 'Aucune réservation pour le moment.' : "Connectez-vous pour voir l'historique.")
      + '</div>';
    return;
  }

  el.innerHTML = hist.slice(0, 10).map(function(r, i) {
    var dateStr = r.iso_date ? r.iso_date.split('-').reverse().join('/') : r.day || '';
    var col     = COLORS[r.tad_line] || '#009641';
    return '<div style="padding:14px 16px;border-bottom:1px solid var(--border-l)">'
      + '<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">'
      + '<div style="width:28px;height:28px;border-radius:7px;background:' + col + ';color:#fff;font-size:10px;font-weight:900;display:flex;align-items:center;justify-content:center">' + r.tad_line + '</div>'
      + '<div style="flex:1">'
      + '<div style="font-size:13px;font-weight:800">' + r.day + ' ' + dateStr + ' · ' + r.time + '</div>'
      + '<div style="font-size:11px;color:var(--text3);margin-top:1px">' + r.montee + ' → ' + r.descente + (r.pax > 1 ? ' · ' + r.pax + ' passagers' : '') + '</div>'
      + '</div>'
      + '<button onclick="replayResa(' + i + ')" style="background:var(--green-l);color:var(--green-d);border:none;border-radius:8px;padding:6px 10px;font-size:11px;font-weight:800;cursor:pointer">↻ Refaire</button>'
      + '</div>'
      + '</div>';
  }).join('');

  window._resaHist = hist;
}

function replayResa(idx) {
  var r = (window._resaHist || [])[idx];
  if (!r) return;
  var typeEl = document.getElementById('resa-type');
  if (typeEl) { typeEl.value = 'tad'; onResaType(); }
  setTimeout(function() {
    var ligEl = document.getElementById('resa-ligne');
    if (ligEl && r.tad_line) { ligEl.value = r.tad_line; onResaLigne('tad'); }
    setTimeout(function() {
      var depEl = document.getElementById('resa-dep');
      if (depEl && r.time) {
        for (var i = 0; i < depEl.options.length; i++) {
          if (depEl.options[i].value && depEl.options[i].value.indexOf(r.time) >= 0) {
            depEl.selectedIndex = i; break;
          }
        }
      }
      var monEl = document.getElementById('resa-montee');
      var desEl = document.getElementById('resa-descente');
      if (monEl && r.montee) {
        for (var j = 0; j < monEl.options.length; j++) {
          if (monEl.options[j].value === r.montee || monEl.options[j].text === r.montee) { monEl.selectedIndex = j; break; }
        }
      }
      if (desEl && r.descente) {
        for (var k = 0; k < desEl.options.length; k++) {
          if (desEl.options[k].value === r.descente || desEl.options[k].text === r.descente) { desEl.selectedIndex = k; break; }
        }
      }
      if (r.pax) { PAX = r.pax; document.getElementById('pax-val').textContent = PAX; }
      showToast('Formulaire pré-rempli — vérifiez la date et confirmez !');
    }, 300);
  }, 200);
  document.getElementById('screen-wrap').scrollTo({top: 0, behavior: 'smooth'});
}

async function submitResa() {
  var ligne    = document.getElementById('resa-ligne').value;
  var depVal   = document.getElementById('resa-dep').value;
  var montee   = document.getElementById('resa-montee').value;
  var descente = document.getElementById('resa-descente').value;
  var nom      = document.getElementById('resa-nom').value.trim();
  var tel      = document.getElementById('resa-tel').value.trim();
  var email    = (document.getElementById('resa-email') || {value: ''}).value.trim();

  var missing = [];
  if (!ligne)    missing.push('une ligne de transport');
  if (!depVal)   missing.push('une date et un horaire');
  if (!montee)   missing.push('un arrêt de montée');
  if (!descente) missing.push('un arrêt de descente');
  if (!nom)      missing.push('votre nom');
  if (!tel)      missing.push('votre numéro de téléphone');

  if (missing.length) {
    showPopup('⚠️', 'Champs manquants',
      'Veuillez renseigner : <br>• ' + missing.join('<br>• '),
      'Compris');
    return;
  }

  var isoDate, depTime;
  if (depVal.indexOf('|') >= 0) {
    var parts = depVal.split('|');
    isoDate = parts[0];
    depTime = parts[1];
  } else {
    isoDate = new Date().toISOString().split('T')[0];
    depTime = depVal;
  }

  var dayNames = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
  var dayName  = isoDate ? dayNames[new Date(isoDate).getDay()] : '';
  var dateDisp = isoDate ? isoDate.split('-').reverse().join('/') : '';

  var obj = {
    key:         ligne + '_' + isoDate + '_' + depTime.replace(/\//g, '_') + '_' + Date.now(),
    tad_line:    ligne,
    day:         dayName,
    time:        depTime,
    iso_date:    isoDate,
    date:        isoDate,
    prenom:      nom,
    pax:         PAX,
    montee:      montee,
    descente:    descente,
    tel:         tel,
    type:        'tad',
    week_offset: 0,
    created_at:  new Date().toISOString()
  };
  if (email) obj.tad_id = 'email:' + email;

  var btn = document.querySelector('[onclick="submitResa()"]');
  if (btn) { btn.disabled = true; btn.textContent = 'Envoi...'; }

  try {
    var r = await sbPost('reservations', obj);
    if (btn) { btn.disabled = false; btn.textContent = 'Confirmer la réservation'; }

    if (r && (r.ok || r.status === 201)) {
      var hist = JSON.parse(localStorage.getItem('ab_resa_hist') || '[]');
      hist.unshift(Object.assign({}, obj, {nom: nom, email: email, ts: Date.now()}));
      localStorage.setItem('ab_resa_hist', JSON.stringify(hist.slice(0, 20)));

      showPopup('✅', 'Réservation confirmée !',
        'Votre réservation a bien été enregistrée :<br><br>'
        + '<strong>' + ligne + '</strong> · ' + dayName + ' ' + dateDisp + ' à ' + depTime + '<br>'
        + montee + ' → ' + descente
        + (PAX > 1 ? '<br>' + PAX + ' passagers' : ''),
        'Parfait !',
        function() {
          var typeEl   = document.getElementById('resa-type');
          var fieldsEl = document.getElementById('resa-fields');
          if (typeEl)   typeEl.value = '';
          if (fieldsEl) fieldsEl.style.display = 'none';
          PAX = 1;
          var paxEl = document.getElementById('pax-val');
          if (paxEl) paxEl.textContent = '1';
          loadResaHistory();
        }
      );
    } else {
      var errTxt = '';
      try {
        var errJson = await r.json();
        errTxt = errJson.message || errJson.error_description || ('Erreur ' + r.status);
      } catch(e2) { errTxt = 'Erreur ' + (r ? r.status : 'réseau'); }

      showPopup('❌', "Erreur d'enregistrement",
        "La réservation n'a pas pu être enregistrée.<br><br>"
        + '<em>' + errTxt + '</em><br><br>'
        + 'Vous pouvez nous appeler au <strong>04 95 61 39 37</strong>',
        'Fermer');
    }
  } catch(e) {
    if (btn) { btn.disabled = false; btn.textContent = 'Confirmer la réservation'; }
    showPopup('📵', 'Erreur réseau',
      'Impossible de contacter le serveur.<br><br>'
      + 'Vérifiez votre connexion ou appelez le <strong>04 95 61 39 37</strong>',
      'Fermer');
  }
}
