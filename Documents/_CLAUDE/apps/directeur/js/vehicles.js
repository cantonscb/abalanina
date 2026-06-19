// ── apps/directeur/js/vehicles.js ────────────────────────────────
// Gestion des véhicules, maintenance, carburant, km
// Dépend de : main.js (globals, sbSaveVehicle, openVehModal, daysUntil, daysUntilTag, ctNextDate, etc.)
// ─────────────────────────────────────────────────────────────────

function renderVehicles() {
  var el = document.getElementById('vehicules-content'); if (!el) return;
  el.innerHTML = vehicles.map(function(v) {
    var ctNext  = ctNextDate(v.ct_last, v.ct_period);
    var ctD     = ctNext ? daysUntil(ctNext) : null;
    var extD    = v.extinguisher_last  ? daysUntil(ctNextDate(v.extinguisher_last,  v.extinguisher_period))  : null;
    var slD     = v.speed_limiter_last ? daysUntil(ctNextDate(v.speed_limiter_last, v.speed_limiter_period)) : null;
    var tcD     = v.tacho_last         ? daysUntil(ctNextDate(v.tacho_last,         v.tacho_period))         : null;
    var baD     = v.breathalyzer_last  ? daysUntil(ctNextDate(v.breathalyzer_last,  v.breathalyzer_period))  : null;
    var lastFuel = (v.fuels||[]).slice(-1)[0];
    var lastLog  = (v.service_log||[]).slice(-1)[0];

    function ctrl(label, days, last) {
      return '<div class="v-ctrl">'
        + '<div class="v-ctrl-lbl">' + label + '</div>'
        + '<div class="v-ctrl-val" style="color:' + daysUntilColor(days) + '">' + (days !== null ? (days < 0 ? 'EXPIRÉ' : days + 'j') : '—') + '</div>'
        + (last ? '<div style="font-size:9px;color:var(--text3);margin-top:2px">' + last + '</div>' : '')
        + '</div>';
    }

    return '<div class="v-card">'
      + '<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">'
      + '<div class="v-plate">' + v.plate + '</div>'
      + '<div style="flex:1">'
      + '<div style="font-weight:800;font-size:14px">' + v.model + '</div>'
      + '<div style="font-size:11px;color:var(--text2);font-weight:600">' + (v.type === 'car22' ? '🚌 Car 22 places' : v.type === 'bus23' ? '🚌 Bus 23 places' : '🚐 Van 9 places') + ' · <b>' + v.km.toLocaleString() + ' km</b></div>'
      + '</div>'
      + '<div style="display:flex;gap:5px;flex-wrap:wrap">'
      + '<span class="tag ' + (v.available ? 'ok' : 'err') + '">' + (v.available ? 'Disponible' : 'Indisponible') + '</span>'
      + (ctD !== null ? daysUntilTag(ctD) : '')
      + '</div></div>'
      + '<div class="v-ctrl-grid">'
      + ctrl('CT (' + v.ct_period + 'mois)', ctD, v.ct_last)
      + ctrl('Extincteur (12m)', extD, v.extinguisher_last)
      + ctrl('Limit. vitesse (12m)', slD, v.speed_limiter_last)
      + (v.type === 'car22' ? ctrl('Chronotachy (24m)', tcD, v.tacho_last) : '')
      + (v.type === 'car22' ? ctrl('Éthylotest (12m)', baD, v.breathalyzer_last) : '')
      + '</div>'
      + (lastFuel ? '<div style="font-size:11px;font-weight:600;background:var(--amber-bg);padding:5px 9px;border-radius:var(--r3);margin-bottom:6px">⛽ Dernier plein: <b>' + lastFuel.liters + 'L</b> le ' + fmtISO(lastFuel.date) + ' à ' + (lastFuel.km||0).toLocaleString() + 'km · Chauffeur: ' + (lastFuel.driver||'—') + '</div>' : '')
      + (lastLog ? '<div style="font-size:11px;color:var(--text2);font-weight:600;margin-bottom:6px">🚌 Dernier service: ' + lastLog.driver + ' · ' + lastLog.date + ' · ' + lastLog.km_start + '→' + (lastLog.km_end||'?') + 'km</div>' : '')
      + (v.maintenances||[]).slice(-2).map(function(m) { return '<div style="font-size:11px;color:var(--text2);font-weight:600">🔧 ' + m.type + ' – ' + m.date + (m.notes ? ' · ' + m.notes : '') + '</div>'; }).join('')
      + (!v.available && v.unavail_from ? '<div style="font-size:11px;color:var(--red);font-weight:700;margin-top:4px">⛔ Indisponible du ' + v.unavail_from + ' au ' + (v.unavail_to||'?') + '</div>' : '')
      + '<div style="display:flex;gap:6px;margin-top:12px;flex-wrap:wrap">'
      + '<button class="btn-sm grn" onclick="openVehFiche(\'' + v.id + '\')">📋 Consulter</button>'
      + '<button class="btn-sm blu" onclick="openVehModal(\'' + v.id + '\')">✏️ Modifier</button>'
      + '<button class="btn-sm orange" onclick="addVehMaint(\'' + v.id + '\')">🔧 Intervention</button>'
      + '</div></div>';
  }).join('') + '<button class="btn-primary" style="margin-top:8px" onclick="addNewVehicle()">+ Ajouter un véhicule</button>';
}

function openVehFiche(vid) {
  var v = vehicles.find(function(x) { return x.id === vid; }); if (!v) return;
  document.getElementById('vm-title').textContent = 'Fiche consultation : ' + v.plate;
  document.getElementById('vm-sub').textContent   = v.model;
  var ctNext = ctNextDate(v.ct_last, v.ct_period);
  var ctD    = ctNext ? daysUntil(ctNext) : null;

  document.getElementById('veh-modal-body').innerHTML =
    '<button class="fiche-edit-btn" onclick="closeModal(\'veh-modal\');openVehModal(\'' + vid + '\')">✏️ Modifier le véhicule</button>'

    + '<div class="fiche-view">'
    + '<div class="fiche-field"><div class="fiche-label">Immatriculation</div><div class="fiche-value" style="font-family:\'DM Mono\',monospace;font-size:16px;font-weight:700;letter-spacing:2px">' + v.plate + '</div></div>'
    + '<div class="fiche-field"><div class="fiche-label">Modèle</div><div class="fiche-value">' + v.model + '</div></div>'
    + '<div class="fiche-field"><div class="fiche-label">Type</div><div class="fiche-value">' + (v.type === 'car22' ? '🚌 Car 22 places' : v.type === 'bus23' ? '🚌 Bus 23 places' : '🚐 Van 9 places') + '</div></div>'
    + '<div class="fiche-field"><div class="fiche-label">Kilométrage actuel</div><div class="fiche-value" style="font-weight:900;color:var(--green)">' + v.km.toLocaleString() + ' km</div></div>'
    + '<div class="fiche-field"><div class="fiche-label">Disponibilité</div><div class="fiche-value"><span class="tag ' + (v.available ? 'ok' : 'err') + '">' + (v.available ? 'Disponible' : 'Indisponible') + '</span>' + (!v.available && v.unavail_from ? ' du ' + v.unavail_from + ' au ' + (v.unavail_to||'?') : '') + '</div></div>'
    + '<div class="fiche-field"><div class="fiche-label">Prochain CT</div><div class="fiche-value">' + (ctNext||'—') + ' ' + daysUntilTag(ctD) + '</div></div>'
    + '<div class="fiche-field"><div class="fiche-label">Extincteur</div><div class="fiche-value">' + (v.extinguisher_last||'—') + ' ' + (v.extinguisher_last ? daysUntilTag(daysUntil(ctNextDate(v.extinguisher_last, v.extinguisher_period))) : '') + '</div></div>'
    + '<div class="fiche-field"><div class="fiche-label">Limiteur vitesse</div><div class="fiche-value">' + (v.speed_limiter_last||'—') + ' ' + (v.speed_limiter_last ? daysUntilTag(daysUntil(ctNextDate(v.speed_limiter_last, v.speed_limiter_period))) : '') + '</div></div>'
    + (v.type === 'car22' ?
        '<div class="fiche-field"><div class="fiche-label">Chronotachygraphe</div><div class="fiche-value">' + (v.tacho_last||'—') + ' ' + (v.tacho_last ? daysUntilTag(daysUntil(ctNextDate(v.tacho_last, v.tacho_period))) : '') + '</div></div>'
      + '<div class="fiche-field"><div class="fiche-label">Chrono carte entreprise<br><span style="font-size:9px;color:var(--text3)">Vidange ≤90j</span></div>'
      + '<div class="fiche-value">'
      + '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'
      + '<span>Dernière : ' + (v.tacho_company_dump ? fmtISO(v.tacho_company_dump) : '—') + '</span>'
      + (v.tacho_company_dump ? daysUntilTag(daysUntil(tachoDumpNext(v.tacho_company_dump))) : '<span class="tag warn">À renseigner</span>')
      + '</div>'
      + '<div style="display:flex;gap:6px;margin-top:6px">'
      + '<input type="date" id="tacho-dump-' + v.id + '" value="' + (v.tacho_company_dump||'') + '" style="padding:4px 8px;border:2px solid var(--border);border-radius:6px;font-size:12px">'
      + '<button class="btn-sm grn" onclick="saveTachoDump(\'' + v.id + '\')">💾</button>'
      + '</div></div></div>'
      + '<div class="fiche-field"><div class="fiche-label">Éthylotest</div><div class="fiche-value">' + (v.breathalyzer_last||'—') + ' ' + (v.breathalyzer_last ? daysUntilTag(daysUntil(ctNextDate(v.breathalyzer_last, v.breathalyzer_period))) : '') + '</div></div>'
      : '')
    + '</div>'

    + '<hr class="divider">'
    + '<div class="fsect">Ajouter une intervention</div>'
    + '<div class="form-row" style="margin-bottom:8px">'
    + '<div class="fg"><label>Type</label><select id="maint-type-' + vid + '">'
    + '<option value="Révision">Révision</option><option value="Pneus">Pneus</option>'
    + '<option value="Plaquettes">Plaquettes de frein</option><option value="Parallélisme">Parallélisme</option>'
    + '<option value="Courroie">Courroie de distribution</option><option value="Autre">Autre</option>'
    + '</select></div>'
    + '<div class="fg"><label>Date</label><input type="date" id="maint-date-' + vid + '" value="' + localISO() + '"></div>'
    + '</div>'
    + '<div class="fg" style="margin-bottom:8px"><label>Notes</label><input type="text" id="maint-notes-' + vid + '" placeholder="Kilométrage, pièces..."></div>'
    + '<button class="btn-sm grn" onclick="addMaintFromFiche(\'' + vid + '\')">🔧 Enregistrer l\'intervention</button>'

    + '<hr class="divider">'
    + '<div class="fsect">Historique des interventions</div>'
    + '<div id="maint-list-' + vid + '">'
    + ((v.maintenances||[]).slice().reverse().map(function(m, ri) {
        var i = v.maintenances.length - 1 - ri;
        return '<div class="hist-item"><div class="hi-dates">' + m.type + ' – ' + m.date + '</div><div style="color:var(--text2);font-size:11px;flex:1">' + (m.notes||'') + '</div><button class="btn-sm red" onclick="removeMaintFiche(\'' + vid + '\',' + i + ')">✕</button></div>';
      }).join('') || '<div style="font-size:12px;color:var(--text3)">Aucune intervention</div>')
    + '</div>'

    + '<hr class="divider">'
    + '<div class="fsect">Historique carburant (' + (v.fuels||[]).length + ' pleins)</div>'
    + ((v.fuels||[]).slice().reverse().slice(0, 5).map(function(f) {
        return '<div class="fuel-hist">⛽ ' + f.liters + 'L · ' + (f.km||0).toLocaleString() + 'km · ' + f.date + ' · ' + (f.driver||'—') + '</div>';
      }).join('') || '<div style="font-size:12px;color:var(--text3)">Aucun plein</div>');

  openModal('veh-modal');
}

function addVehMaint(vid) {
  openVehFiche(vid);
}

function addMaintFromFiche(vid) {
  var type  = (document.getElementById('maint-type-'  + vid) || {}).value;
  var date  = (document.getElementById('maint-date-'  + vid) || {}).value;
  var notes = (document.getElementById('maint-notes-' + vid) || {}).value || '';
  if (!type || !date) { toast('Type et date requis', 'error'); return; }
  var v = vehicles.find(function(x) { return x.id === vid; });
  v.maintenances = (v.maintenances || []);
  v.maintenances.push({ type:type, date:date, notes:notes });
  sbSaveVehicle(v); openVehFiche(vid);
  toast('Intervention "' + type + '" enregistrée', 'success');
}

function removeMaintFiche(vid, idx) {
  var v = vehicles.find(function(x) { return x.id === vid; });
  v.maintenances.splice(idx, 1);
  sbSaveVehicle(v); openVehFiche(vid);
}

function saveTachoDump(vehId) {
  var v = vehicles.find(function(x) { return x.id === vehId; }); if (!v) return;
  var val = (document.getElementById('tacho-dump-' + vehId) || {}).value;
  if (!val) { toast('Date requise', 'error'); return; }
  v.tacho_company_dump = val; sbSaveVehicle(v); openVehFiche(vehId);
  toast('Vidange chrono carte entreprise enregistrée ✓', 'success');
}
