// ── apps/directeur/js/reservations.js ────────────────────────────
// Réservations TAD et arrêts à la demande (vue directeur)
// Dépend de : main.js (globals, sbAddResa, fillStopDropdowns, etc.)
// ─────────────────────────────────────────────────────────────────

// ── MODAL RÉSERVATION TAD ─────────────────────────────────────────
function openResaModal(drvId, day, time, tadLine, tadId, wo, isoDate) {
  wo = parseInt(wo) || 0;
  if (!isoDate) isoDate = getISODateForDay(day, wo) || localISO();
  modalCtx = { drvId:drvId, day:day, time:time, tadLine:tadLine, tadId:tadId,
               weekOffset:wo, isoDate:isoDate,
               key: drvId + '_' + day + '_' + time + '_' + wo };
  var li   = TAD[tadLine] || {};
  var isAM = tadId === 'am' || tadId === 'l10am';
  document.getElementById('rm-title').textContent = 'Réservations – ' + (li.label || tadLine);
  document.getElementById('rm-sub').textContent   = isoDate + ' · Départ ' + time + ' · ' + (isAM ? 'Aller AM' : 'Retour PM');
  document.getElementById('rm-date').value = isoDate;
  fillStopDropdowns('rm-montee', 'rm-descente', tadLine, isAM);
  renderResaList();
  openModal('resa-modal');
}

function renderResaList() {
  var ctx   = modalCtx;
  var resas = reservations.filter(function(r) { return r.key === ctx.key && (r.date === ctx.isoDate || r.isoDate === ctx.isoDate); });
  var pax   = resas.reduce(function(s, r) { return s + parseInt(r.pax || 1); }, 0);
  var fc    = pax === 0 ? 'var(--text3)' : pax <= 8 ? 'var(--emerald)' : pax <= 22 ? 'var(--blue)' : 'var(--red)';
  var veh   = pax === 0 ? '🅿️ Garage' : pax <= 8 ? '🚐 Van 9pl' : pax <= 22 ? '🚌 Car 22pl' : '⛔ Complet';
  var capTxt = document.getElementById('cap-txt');
  var vb     = document.getElementById('veh-badge');
  var capFill = document.getElementById('cap-fill');
  if (capTxt)  capTxt.textContent = pax + ' / 22 passagers';
  if (vb)      { vb.textContent = veh; vb.style.color = fc; vb.style.background = fc + '18'; vb.style.border = '1px solid ' + fc + '33'; }
  if (capFill) { capFill.style.width = Math.min(100, (pax / 22) * 100) + '%'; capFill.style.background = fc; }
  var el = document.getElementById('resa-list');
  if (!el) return;
  if (!resas.length) {
    el.innerHTML = '<div class="empty-state" style="padding:14px"><div class="empty-icon" style="font-size:22px">📭</div><div style="font-size:12px;font-weight:600">Aucune réservation pour ce jour</div></div>';
    return;
  }
  el.innerHTML = resas.map(function(r, i) {
    return '<div class="res-item" id="res-item-' + i + '">'
      + '<div style="flex:1">'
      + '<div class="res-name">' + r.prenom + '</div>'
      + '<div class="res-route">' + (r.montee || '?') + ' → ' + (r.descente || '?') + (r.ar ? ' · <span style="color:var(--emerald)">A/R</span>' : '') + '</div>'
      + (r.tel ? '<div style="font-size:10px;color:var(--text3)">' + r.tel + '</div>' : '')
      + '</div>'
      + '<div class="res-pax">' + r.pax + 'pax</div>'
      + '<button class="btn-sm blu" style="font-size:10px;padding:3px 7px" onclick="editResaInline(' + i + ')">✏️</button>'
      + '<button class="res-del" onclick="delResa(\'' + r.key + '\',' + i + ')">🗑</button>'
      + '</div>';
  }).join('');
}

function editResaInline(idx) {
  var ctx   = modalCtx;
  var resas = reservations.filter(function(r) { return r.key === ctx.key && (r.date === ctx.isoDate || r.isoDate === ctx.isoDate); });
  var r     = resas[idx];
  if (!r) return;
  var gi    = reservations.indexOf(r);
  var isAM  = ctx.tadId === 'am' || ctx.tadId === 'l10am';
  var stops = ((TAD[ctx.tadLine] || { stops:[] }).stops || []).filter(function(s) { var t = isAM ? s.dep_am : s.dep_pm; return t && t !== 'ND'; });
  var stopOpts = stops.map(function(s) { return '<option value="' + s.name + '">' + s.name + '</option>'; }).join('');

  var el = document.getElementById('res-item-' + idx);
  if (!el) return;
  el.outerHTML = '<div style="background:var(--green-light);border:2px solid var(--green);border-radius:var(--r2);padding:10px;margin-bottom:5px" id="res-edit-' + gi + '">'
    + '<div class="form-row" style="margin-bottom:8px">'
    + '<div class="fg" style="margin:0"><label>Prénom</label><input id="re-prenom-' + gi + '" value="' + r.prenom + '"></div>'
    + '<div class="fg" style="margin:0"><label>Pax</label><input type="number" id="re-pax-' + gi + '" value="' + r.pax + '" min="1" max="22"></div>'
    + '</div>'
    + '<div class="form-row" style="margin-bottom:8px">'
    + '<div class="fg" style="margin:0"><label>Montée</label><select id="re-montee-' + gi + '"><option value="">--</option>' + stopOpts + '</select></div>'
    + '<div class="fg" style="margin:0"><label>Descente</label><select id="re-descente-' + gi + '"><option value="">--</option>' + stopOpts + '</select></div>'
    + '</div>'
    + '<div class="fg" style="margin-bottom:8px"><label>Tél</label><input id="re-tel-' + gi + '" value="' + (r.tel || '') + '"></div>'
    + '<div class="chk-row" style="margin-bottom:8px"><input type="checkbox" id="re-ar-' + gi + '"' + (r.ar ? ' checked' : '') + '><label for="re-ar-' + gi + '">Aller-retour</label></div>'
    + '<div style="display:flex;gap:8px">'
    + '<button class="btn-primary" style="font-size:12px;padding:6px 14px" onclick="saveResaEdit(' + gi + ')">✅ Enregistrer</button>'
    + '<button class="btn-secondary" style="font-size:12px;padding:6px 14px" onclick="renderResaList()">Annuler</button>'
    + '</div></div>';

  setTimeout(function() {
    var sm = document.getElementById('re-montee-' + gi);
    var sd = document.getElementById('re-descente-' + gi);
    if (sm) { for (var i = 0; i < sm.options.length; i++) { if (sm.options[i].value === r.montee)   { sm.value = r.montee;   break; } } }
    if (sd) { for (var j = 0; j < sd.options.length; j++) { if (sd.options[j].value === r.descente) { sd.value = r.descente; break; } } }
  }, 50);
}

function saveResaEdit(gi) {
  var r = reservations[gi]; if (!r) return;
  r.prenom   = (document.getElementById('re-prenom-'   + gi) || {}).value.trim()   || r.prenom;
  r.pax      = parseInt((document.getElementById('re-pax-'     + gi) || {}).value) || r.pax;
  r.montee   = (document.getElementById('re-montee-'   + gi) || {}).value          || r.montee;
  r.descente = (document.getElementById('re-descente-' + gi) || {}).value          || r.descente;
  r.tel      = (document.getElementById('re-tel-'      + gi) || {}).value.trim()   || '';
  r.ar       = (document.getElementById('re-ar-'       + gi) || {}).checked        || false;
  saveAll();
  renderResaList();
  toast('Réservation modifiée', 'success');
}

function delResa(key, idx) {
  var ctx    = modalCtx;
  var resas  = reservations.filter(function(r) { return r.key === key && (r.date === ctx.isoDate || r.isoDate === ctx.isoDate); });
  var target = resas[idx];
  var gi     = reservations.indexOf(target);
  if (gi >= 0) { reservations.splice(gi, 1); sbDelResa(key); }
  renderResaList();
  renderResaOverview();
  toast('Réservation supprimée', 'success');
}

function addResa() {
  var prenom   = document.getElementById('rm-prenom').value.trim();
  var pax      = parseInt(document.getElementById('rm-pax').value) || 1;
  var montee   = document.getElementById('rm-montee').value;
  var descente = document.getElementById('rm-descente').value;
  var tel      = document.getElementById('rm-tel').value.trim();
  var date     = document.getElementById('rm-date').value;
  var ar       = document.getElementById('rm-ar').checked;
  if (!prenom || !montee || !descente) { toast('Prénom, montée et descente requis', 'error'); return; }
  var ctx      = modalCtx;
  var existPax = reservations.filter(function(r) { return r.key === ctx.key && r.date === date; }).reduce(function(s, r) { return s + parseInt(r.pax || 1); }, 0);
  if (existPax + pax > 22) { toast('Capacité max 22 places atteinte', 'error'); return; }
  var resaObj = {
    key:ctx.key, drvId:ctx.drvId, day:ctx.day, time:ctx.time,
    tadLine:ctx.tadLine, tadId:ctx.tadId, weekOffset:ctx.weekOffset,
    prenom:prenom, pax:pax, montee:montee, descente:descente, tel:tel,
    date:date, isoDate:ctx.isoDate || date,
    ar:ar, type:'tad', ts:Date.now()
  };
  reservations.push(resaObj);
  sbAddResa(resaObj);
  renderResaList();
  renderResaOverview();
  document.getElementById('rm-prenom').value = '';
  document.getElementById('rm-pax').value    = '1';
  document.getElementById('rm-tel').value    = '';
  document.getElementById('rm-ar').checked   = false;
  toast('Résa : ' + prenom + ' (' + pax + 'pax)', 'success');
}

// ── VUE GLOBALE RÉSERVATIONS ──────────────────────────────────────
function delResaOverview(gi) {
  if (gi >= 0) { reservations.splice(gi, 1); saveAll(); renderResaOverview(); toast('Supprimé', 'success'); }
}

function openEditResaOverview(key, gi) {
  var r = reservations[gi]; if (!r) return;
  modalCtx = { key:key, drvId:r.drvId, day:r.day, time:r.time, tadLine:r.tadLine,
               tadId:r.tadId, weekOffset:r.weekOffset || 0, isoDate:r.date };
  fillStopDropdowns('rm-montee', 'rm-descente', r.tadLine, r.tadId === 'am' || r.tadId === 'l10am');
  document.getElementById('rm-title').textContent = 'Modifier la réservation';
  document.getElementById('rm-sub').textContent   = r.date + ' · ' + r.prenom;
  document.getElementById('rm-date').value = r.date;
  renderResaList();
  openModal('resa-modal');
}

function delResaByIndex(gi) {
  if (gi >= 0 && gi < reservations.length) {
    reservations.splice(gi, 1);
    saveAll();
    renderResaOverview();
    toast('Réservation supprimée', 'success');
  }
}

function delDemandResa(key) {
  var idx = reservations.findIndex(function(r) { return r.key === key; });
  if (idx >= 0) { reservations.splice(idx, 1); saveAll(); renderResaOverview(); toast('Supprimé', 'success'); }
}

function renderResaOverview() {
  var el = document.getElementById('resa-overview'); if (!el) return;
  var today = new Date(); today.setHours(0, 0, 0, 0);

  // Arrêts à la demande L2/L3/L4
  var demandResasAll = reservations.filter(function(r) { return r.type === 'demand'; });
  var demandLineIds  = ['L2', 'L3', 'L4'];
  demandStops.forEach(function(ds) { if (demandLineIds.indexOf(ds.line) < 0) demandLineIds.push(ds.line); });

  var demandHtml = '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-bottom:20px">';
  demandLineIds.forEach(function(lineId) {
    var rl    = REGULAR_LINES[lineId]; if (!rl) return;
    var resas  = demandResasAll.filter(function(r) { return r.tadLine === lineId; });
    var future = resas.filter(function(r) { return new Date(r.isoDate || r.date) >= today; });
    var past   = resas.filter(function(r) { return new Date(r.isoDate || r.date) < today; }).slice(-5);
    future.sort(function(a, b) { return (a.isoDate || a.date).localeCompare(b.isoDate || b.date); });

    demandHtml += '<div style="background:#fff;border:2px solid ' + rl.color + '33;border-radius:var(--r);overflow:hidden;box-shadow:var(--shadow)">';
    demandHtml += '<div style="background:' + rl.color + '18;padding:8px 12px;border-bottom:2px solid ' + rl.color + '33;display:flex;align-items:center;gap:8px">';
    demandHtml += '<span style="width:22px;height:22px;border-radius:5px;background:' + rl.color + ';display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:900;color:#fff">' + lineId + '</span>';
    demandHtml += '<span style="font-weight:800;font-size:12px;color:' + rl.color + ';flex:1">' + rl.label + '</span>';
    demandHtml += '<button class="btn-sm" style="background:' + rl.color + '18;color:' + rl.color + ';border-color:' + rl.color + '44;font-size:10px" onclick="openDemandResaModal(\'' + lineId + '\')">+ Arrêt</button>';
    demandHtml += '</div>';

    if (!future.length && !past.length) {
      demandHtml += '<div style="padding:12px;text-align:center;font-size:11px;color:var(--text3)">Aucune réservation</div>';
    } else {
      future.forEach(function(r) {
        demandHtml += '<div style="padding:7px 10px;border-bottom:1px solid var(--border);display:flex;gap:8px;align-items:center;font-size:11px">';
        demandHtml += '<div style="flex:1"><b>' + (r.prenom || 'Passager') + '</b> · ' + r.montee + '</div>';
        demandHtml += '<div style="color:' + rl.color + ';font-weight:700;font-family:DM Mono,monospace">' + (r.depTime || '') + '</div>';
        demandHtml += '<div style="color:var(--text2)">' + fmtISO(r.isoDate || r.date) + '</div>';
        demandHtml += '<span style="color:var(--blue);font-family:DM Mono,monospace">' + r.pax + 'px</span>';
        demandHtml += '<button class="res-del" onclick="delDemandResa(\'' + r.key + '\')">🗑</button>';
        demandHtml += '</div>';
      });
      if (past.length) {
        demandHtml += '<div style="padding:4px 10px;font-size:9px;font-weight:800;color:var(--text3);text-transform:uppercase;letter-spacing:1px;background:var(--bg3)">Passées</div>';
        past.forEach(function(r) {
          demandHtml += '<div style="padding:7px 10px;border-bottom:1px solid var(--border);display:flex;gap:8px;align-items:center;font-size:11px;opacity:.5"><div style="flex:1">' + (r.prenom || 'Passager') + ' · ' + r.montee + '</div><div style="font-family:DM Mono,monospace">' + fmtISO(r.isoDate || r.date) + '</div></div>';
        });
      }
    }
    demandHtml += '</div>';
  });
  demandHtml += '</div>';

  // Bouton action
  var actionHtml = '<div style="display:flex;gap:10px;margin-bottom:16px;flex-wrap:wrap">'
    + '<button class="btn-primary" onclick="openFreeResaModal()">+ Réservation TAD</button>'
    + '</div>';

  // Réservations TAD par ligne
  var tadResas = reservations.filter(function(r) { return r.type === 'tad'; });
  var byLine   = {};
  tadResas.forEach(function(r) { if (!byLine[r.tadLine]) byLine[r.tadLine] = []; byLine[r.tadLine].push(r); });
  var lineKeys = Object.keys(byLine).sort();
  var tadHtml  = '';

  if (lineKeys.length) {
    lineKeys.forEach(function(lineId) {
      var li    = TAD[lineId] || {};
      var lc    = li.color || lineColor(lineId);
      var resas = byLine[lineId];
      resas.sort(function(a, b) { return (b.date || '').localeCompare(a.date || ''); });
      var future = resas.filter(function(r) { return !r.date || new Date(r.date) >= today; });
      var past   = resas.filter(function(r) { return r.date && new Date(r.date) < today; });

      var byDate = {};
      future.forEach(function(r) {
        var k = (r.date || '?') + '_' + (r.time || '?');
        if (!byDate[k]) byDate[k] = { date:r.date, time:r.time, pax:0, retour:0 };
        byDate[k].pax += parseInt(r.pax || 1);
        if (r.ar) byDate[k].retour += parseInt(r.pax || 1);
      });

      tadHtml += '<div style="background:#fff;border:1px solid var(--border);border-radius:var(--r);margin-bottom:12px;overflow:hidden;box-shadow:var(--shadow)">';
      tadHtml += '<div style="padding:9px 14px;border-bottom:2px solid var(--border);display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:' + lc + '0D">';
      tadHtml += '<span style="width:24px;height:24px;border-radius:6px;background:' + lc + ';display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:900;color:#fff">' + lineId.substring(0, 3) + '</span>';
      tadHtml += '<div style="font-weight:800;flex:1;color:' + lc + '">' + (li.label || lineId) + '</div>';
      Object.values(byDate).forEach(function(rot) {
        var retourInfo = rot.retour > 0 ? ' · <b>' + rot.retour + '</b> A/R' : '';
        tadHtml += '<span style="font-size:11px;background:' + lc + '18;color:' + lc + ';padding:2px 8px;border-radius:10px;font-weight:700">' + fmtISO(rot.date) + ' · ' + rot.pax + ' pax' + retourInfo + '</span>';
      });
      tadHtml += '<button class="btn-sm" style="background:' + lc + '18;color:' + lc + ';border-color:' + lc + '44" onclick="openResaForLine(\'' + lineId + '\')">+ Résa</button>';
      tadHtml += '</div>';

      if (future.length) {
        tadHtml += '<table class="tbl"><thead><tr><th>Prénom</th><th>Pax</th><th>Montée</th><th>Descente</th><th>Type</th><th>Date</th><th>Tél</th><th></th></tr></thead><tbody>';
        future.forEach(function(r) {
          var gi = reservations.indexOf(r);
          tadHtml += '<tr><td><b>' + r.prenom + '</b></td>'
            + '<td style="font-family:DM Mono,monospace;color:var(--blue);font-weight:700">' + r.pax + '</td>'
            + '<td>' + r.montee + '</td><td>' + r.descente + '</td>'
            + '<td><span class="tag ' + (r.ar ? 'ok' : 'grey') + '">' + (r.ar ? 'A/R' : 'Aller') + '</span></td>'
            + '<td style="font-family:DM Mono,monospace;font-size:11px">' + (fmtISO(r.date) || '—') + '</td>'
            + '<td><a href="tel:' + r.tel + '" style="color:var(--green)">' + (r.tel || '—') + '</a></td>'
            + '<td><button class="btn-sm red" style="padding:2px 6px;font-size:10px" onclick="delResaByIndex(' + gi + ')">🗑</button></td></tr>';
        });
        tadHtml += '</tbody></table>';
      }
      if (past.length) {
        tadHtml += '<div style="padding:4px 12px;font-size:9px;font-weight:800;color:var(--text3);text-transform:uppercase;letter-spacing:1px;background:var(--bg3)">Passées</div>';
        tadHtml += '<table class="tbl"><tbody>';
        past.slice(-3).forEach(function(r) {
          tadHtml += '<tr style="opacity:.45"><td><span style="color:var(--text3)">' + r.prenom + '</span></td>'
            + '<td style="color:var(--text3)">' + r.pax + '</td><td style="color:var(--text3)">' + r.montee + '</td>'
            + '<td style="color:var(--text3)">' + r.descente + '</td>'
            + '<td colspan="4" style="color:var(--text3);font-size:11px">' + (fmtISO(r.date) || '—') + '</td></tr>';
        });
        tadHtml += '</tbody></table>';
      }
      tadHtml += '</div>';
    });
  } else {
    tadHtml = '<div class="empty-state" style="background:#fff;border:1px solid var(--border);border-radius:var(--r)"><div class="empty-icon">📭</div><b>Aucune réservation TAD</b></div>';
  }

  el.innerHTML = actionHtml + demandHtml + tadHtml;
}

// ── SÉLECTEUR LIGNE LIBRE ─────────────────────────────────────────
function openFreeResaModal() {
  var html = '<div style="padding:16px 20px"><div class="fsect">Choisir la ligne TAD</div>';
  Object.keys(TAD).forEach(function(id) {
    var li = TAD[id];
    html += '<div onclick="openResaForLine(\'' + id + '\')" style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--bg3);border:2px solid var(--border);border-radius:var(--r2);margin-bottom:6px;cursor:pointer">'
      + '<span style="width:28px;height:28px;border-radius:7px;background:' + li.color + ';display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:900;color:#fff">' + id.substring(0, 3) + '</span>'
      + '<div style="flex:1;font-weight:800">' + li.label + '</div>'
      + '<div style="font-size:11px;color:var(--text2);font-weight:600">' + li.day + ' · ' + li.depart_am + '</div>'
      + '</div>';
  });
  html += '</div>';
  document.getElementById('line-chooser-body').innerHTML = html;
  openModal('line-chooser-modal');
}

function openResaForLine(lineId) {
  closeModal('line-chooser-modal');
  var li  = TAD[lineId];
  if (!li) return;
  var iso = getISODateForDay(li.day, weekOffset) || localISO();
  openResaModal('lilian', li.day, li.depart_am, lineId, 'am', weekOffset, iso);
}

// ── ARRÊTS À LA DEMANDE (L2/L3/L4) ────────────────────────────────
function openDemandResaModal(lineId) {
  var rl = REGULAR_LINES[lineId]; if (!rl) return;
  document.getElementById('line-chooser-body').innerHTML = buildDemandForm(lineId);
  openModal('line-chooser-modal');
}

function buildDemandForm(lineId) {
  var rl          = REGULAR_LINES[lineId] || {};
  var staticStops = rl.demand_stops || [];
  var dynStops    = demandStops.filter(function(ds) { return ds.line === lineId; }).map(function(ds) { return ds.name; });
  var allStops    = staticStops.slice();
  dynStops.forEach(function(name) { if (allStops.indexOf(name) < 0) allStops.push(name); });
  var stopOpts    = allStops.map(function(s) { return '<option value="' + s + '">' + s + '</option>'; }).join('');

  return '<div style="padding:16px 20px">'
    + '<div style="display:flex;align-items:center;gap:8px;margin-bottom:16px">'
    + '<span style="width:28px;height:28px;border-radius:7px;background:' + (rl.color || lineColor(lineId)) + ';display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:900;color:#fff">' + lineId + '</span>'
    + '<b style="font-size:15px">' + (rl.label || lineId) + '</b></div>'
    + '<div class="fg"><label>Arrêt à la demande</label>'
    + '<select id="ds-stop-sel" onchange="updateDemandRotations(\'' + lineId + '\')">'
    + '<option value="">-- Choisir l\'arrêt --</option>' + stopOpts
    + '</select></div>'
    + '<div class="fg"><label>Rotation (date · heure départ · passage)</label>'
    + '<select id="ds-rot-sel"><option value="">-- Choisir d\'abord un arrêt --</option></select></div>'
    + '<div class="fg"><label>Nb passagers</label><input type="number" id="ds-pax" value="1" min="1" max="22"></div>'
    + '<div class="fg"><label>Prénom <span style="color:var(--text3);font-weight:400">(facultatif)</span></label><input type="text" id="ds-prenom" placeholder="Jean"></div>'
    + '<div class="fg"><label>Téléphone <span style="color:var(--text3);font-weight:400">(facultatif)</span></label><input type="tel" id="ds-tel" placeholder="06..."></div>'
    + '<button class="btn-primary" style="width:100%;margin-top:8px" onclick="saveDemandResaV5(\'' + lineId + '\')">Enregistrer</button>'
    + '</div>';
}

function updateDemandRotations(lineId) {
  var stop = document.getElementById('ds-stop-sel').value;
  var sel  = document.getElementById('ds-rot-sel');
  if (!stop) { sel.innerHTML = '<option>-- Choisir d\'abord un arrêt --</option>'; return; }
  var rots = getNextRotations(lineId, stop, 10);
  sel.innerHTML = rots.length
    ? '<option value="">-- Choisir --</option>' + rots.map(function(r) { return '<option value="' + r.value + '">' + r.label + '</option>'; }).join('')
    : '<option>Aucune rotation disponible</option>';
}

function saveDemandResaV5(lineId) {
  var stop   = document.getElementById('ds-stop-sel').value;
  var rotVal = document.getElementById('ds-rot-sel').value;
  var pax    = parseInt(document.getElementById('ds-pax').value) || 1;
  var prenom = document.getElementById('ds-prenom').value.trim();
  var tel    = document.getElementById('ds-tel').value.trim();
  if (!stop || !rotVal) { toast('Arrêt et rotation requis', 'error'); return; }
  var parts    = rotVal.split('_');
  var isoDate  = parts[0];
  var depTime  = parts[1];
  var stopTime = parts[2];
  var key      = 'demand_' + lineId + '_' + isoDate + '_' + depTime + '_' + stop.replace(/\s/g, '');
  var resaObj  = {
    key:key, type:'demand', tadLine:lineId,
    prenom:prenom || 'Passager', pax:pax, tel:tel,
    montee:stop, descente:'Gare Routière',
    isoDate:isoDate, date:isoDate, depTime:depTime, stopTime:stopTime,
    ar:false, ts:Date.now()
  };
  reservations.push(resaObj);
  sbAddResa(resaObj);
  renderResaOverview();
  closeModal('line-chooser-modal');
  toast('Arrêt ' + stop + ' réservé le ' + isoDate + ' à ' + depTime, 'success');
}

// (Ancienne version simplifiée — conservée pour compatibilité)
function openDemandStopResaModal() {
  var html = '<div style="padding:16px 20px">'
    + '<div class="fsect">Lignes régulières avec arrêts à la demande</div>'
    + '<div class="fg"><label>Ligne</label>'
    + '<select id="ds-line" onchange="updateDemandStopList()">'
    + '<option value="">-- Choisir --</option>'
    + '<option value="L2">L2</option><option value="L3">L3</option><option value="L4">L4</option>'
    + '</select></div>'
    + '<div id="ds-stop-list"></div>'
    + '<div class="form-row" style="margin-top:10px">'
    + '<div class="fg"><label>Arrêt</label><select id="ds-stop"><option value="">-- Arrêt --</option></select></div>'
    + '<div class="fg"><label>Nb passagers</label><input type="number" id="ds-pax" value="1" min="1" max="22"></div>'
    + '</div>'
    + '<div class="fg"><label>Date</label><input type="date" id="ds-date" value="' + localISO() + '"></div>'
    + '<div class="fg"><label>Heure de passage</label><input type="time" id="ds-time"></div>'
    + '<div class="fg"><label>Prénom</label><input type="text" id="ds-prenom" placeholder="Jean"></div>'
    + '<div class="fg"><label>Téléphone</label><input type="tel" id="ds-tel" placeholder="06..."></div>'
    + '<button class="btn-primary" style="width:100%;margin-top:8px" onclick="saveDemandStopResa()">Enregistrer</button>'
    + '</div>';
  document.getElementById('line-chooser-body').innerHTML = html;
  openModal('line-chooser-modal');
}

function updateDemandStopList() {
  var line  = document.getElementById('ds-line').value;
  var stops = demandStops.filter(function(ds) { return ds.line === line; });
  var sel   = document.getElementById('ds-stop');
  sel.innerHTML = '<option value="">-- Arrêt --</option>' + stops.map(function(s) { return '<option value="' + s.name + '">' + s.name + '</option>'; }).join('');
}

function saveDemandStopResa() {
  var line   = document.getElementById('ds-line').value;
  var stop   = document.getElementById('ds-stop').value;
  var pax    = parseInt(document.getElementById('ds-pax').value) || 1;
  var date   = document.getElementById('ds-date').value;
  var time   = document.getElementById('ds-time').value;
  var prenom = document.getElementById('ds-prenom').value.trim();
  var tel    = document.getElementById('ds-tel').value.trim();
  if (!line || !stop || !prenom) { toast('Ligne, arrêt et prénom requis', 'error'); return; }
  reservations.push({
    key:'demand_' + line + '_' + date + '_' + time, drvId:'demand', day:'', time:time,
    tadLine:line, type:'demand', prenom:prenom, pax:pax,
    montee:stop, descente:'Gare Routière',
    tel:tel, date:date, isoDate:date, ar:false, ts:Date.now()
  });
  saveAll();
  renderResaOverview();
  closeModal('line-chooser-modal');
  toast('Arrêt à la demande : ' + stop + ' · ' + prenom, 'success');
}

// ── HELPERS ────────────────────────────────────────────────────────
function getDemandResasForRot(lineId, isoDate, depTime, stopName) {
  return reservations.filter(function(r) {
    return r.type === 'demand' && r.tadLine === lineId
      && (r.isoDate === isoDate || r.date === isoDate)
      && (r.depTime === depTime || r.time === depTime)
      && (stopName ? r.montee === stopName : true);
  });
}

function getDemandPaxForRot(lineId, isoDate, depTime) {
  return getDemandResasForRot(lineId, isoDate, depTime).reduce(function(s, r) { return s + parseInt(r.pax || 1); }, 0);
}
