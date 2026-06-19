// ── apps/directeur/js/dashboard.js ───────────────────────────────
// Tableau de bord : alertes, agents du jour, TAD du jour
// Dépend de : main.js (globals, daysUntil, ctNextDate, etc.)
// ─────────────────────────────────────────────────────────────────

function cardDumpNext(lastDate) {
  if (!lastDate) return null;
  var d = new Date(lastDate); d.setDate(d.getDate() + 28);
  return localISOFromDate(d);
}

function tachoDumpNext(lastDate) {
  if (!lastDate) return null;
  var d = new Date(lastDate); d.setDate(d.getDate() + 90);
  return localISOFromDate(d);
}

function getCardDumpAlerts() {
  var alerts = [];
  driverProfiles.forEach(function(dp) {
    if (dp.permis !== 'D') return;
    var last = dp.card_last_dump;
    if (!last) {
      alerts.push({ type:'warn', msg: dp.name + ' – Carte conducteur : aucune vidange enregistrée' });
      return;
    }
    var next = cardDumpNext(last);
    var d    = daysUntil(next);
    if (d <= 7) alerts.push({ type: d < 0 ? 'err' : 'warn',
      msg: dp.name + ' – Carte conducteur : ' + (d < 0 ? 'DÉPASSÉE (' + Math.abs(d) + 'j)' : 'dans ' + d + 'j') + ' · Prochaine le ' + fmtISO(next) });
  });
  vehicles.forEach(function(v) {
    if (v.type !== 'car22') return;
    var last = v.tacho_company_dump;
    if (!last) {
      alerts.push({ type:'warn', msg: v.plate + ' – Chrono carte entreprise : aucune vidange enregistrée' });
      return;
    }
    var next = tachoDumpNext(last);
    var d    = daysUntil(next);
    if (d <= 14) alerts.push({ type: d < 0 ? 'err' : 'warn',
      msg: v.plate + ' – Chrono carte entreprise : ' + (d < 0 ? 'DÉPASSÉE (' + Math.abs(d) + 'j)' : 'dans ' + d + 'j') + ' · Prochaine le ' + fmtISO(next) });
  });
  return alerts;
}

function renderDashboard() {
  var now      = new Date();
  var days     = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
  var todayName = days[now.getDay()];
  var todayISO  = localISOFromDate(now);
  var todayFR   = fmtDateFull(now);
  var hs        = isHauteSaison(todayISO);
  var saisonStr = hs ? '🌞 Haute saison' : '❄️ Basse saison';

  var sub = document.getElementById('dash-date-sub');
  if (sub) sub.textContent = todayName + ' ' + todayFR + ' · ' + saisonStr;

  // Alertes véhicules + FCO + cartes conducteur
  var alerts = [];
  vehicles.forEach(function(v) {
    var ctNext = ctNextDate(v.ct_last, v.ct_period);
    var ctD    = ctNext ? daysUntil(ctNext) : null;
    if (ctD !== null && ctD < 60) alerts.push({ type: ctD < 0 ? 'err' : 'warn', msg: v.plate + ' – CT ' + (ctD < 0 ? 'EXPIRÉ' : 'dans ' + ctD + 'j') });
    var extD = v.extinguisher_last ? daysUntil(ctNextDate(v.extinguisher_last, 12)) : null;
    if (extD !== null && extD < 60) alerts.push({ type: extD < 0 ? 'err' : 'warn', msg: v.plate + ' – Extincteur ' + (extD < 0 ? 'EXPIRÉ' : 'dans ' + extD + 'j') });
  });
  driverProfiles.forEach(function(dp) {
    var fcoD = dp.fco ? daysUntil(dp.fco) : null;
    if (fcoD !== null && fcoD < 60) alerts.push({ type: fcoD < 0 ? 'err' : 'warn', msg: dp.name + ' – FCO ' + (fcoD < 0 ? 'EXPIRÉ' : 'dans ' + fcoD + 'j') });
  });
  var dumpAlerts = getCardDumpAlerts();
  dumpAlerts.forEach(function(a) { alerts.push(a); });

  // Agents actifs aujourd'hui
  var todayDrivers = sortDriversAlpha(PLANNING.filter(function(drv) {
    var ag = agents.find(function(a) { return a.id === drv.id; });
    if (ag && ag.active === false) return false;
    var svcId = getDriverService(drv.id, 0);
    if (!svcId || svcId === 'congé' || svcId === 'maladie') return false;
    var dp = driverProfiles.find(function(d) { return d.id === drv.id; });
    if (dp) {
      if ((dp.leaves || []).some(function(l) { return todayISO >= l.from && todayISO <= l.to; })) return false;
      if ((dp.sick_periods || []).some(function(s) { return todayISO >= s.from && todayISO <= s.to; })) return false;
    }
    var svc = hs && SERVICES_HS[svcId] ? SERVICES_HS[svcId] : SERVICES_BS[svcId];
    return svc && svc.days && svc.days.indexOf(todayName) >= 0;
  }));

  var todayResas    = reservations.filter(function(r) { return (r.date || r.isoDate) === todayISO && r.type === 'tad'; });
  var todayDemand   = reservations.filter(function(r) { return (r.date || r.isoDate) === todayISO && r.type === 'demand'; });
  var totalPaxToday = todayResas.reduce(function(s, r) { return s + parseInt(r.pax || 1); }, 0)
                    + todayDemand.reduce(function(s, r) { return s + parseInt(r.pax || 1); }, 0);
  var todayTADLine  = { Lundi:'L6', Mardi:'L5', Mercredi:'L7', Jeudi:'L8', Vendredi:'L9' }[todayName];
  var nowMin        = now.getHours() * 60 + now.getMinutes();

  var html = '';

  // Bloc alertes
  if (alerts.length) {
    html += '<div style="background:#fff;border:2px solid var(--red);border-radius:var(--r);padding:13px 15px;margin-bottom:14px;box-shadow:var(--shadow)">';
    html += '<div style="font-weight:800;font-size:12px;color:var(--red);margin-bottom:7px">⚠️ Alertes (' + alerts.length + ')</div>';
    alerts.forEach(function(a) {
      html += '<div style="display:flex;align-items:center;gap:7px;padding:3px 0;border-bottom:1px solid var(--border);font-size:11px">';
      html += '<span class="tag ' + a.type + '" style="flex-shrink:0">' + (a.type === 'err' ? 'URGENT' : 'Bientôt') + '</span><span>' + a.msg + '</span></div>';
    });
    html += '</div>';
  }

  // Compteurs résumé
  html += '<div class="stats-row" style="margin-bottom:14px">';
  html += '<div class="sc"><div class="sv green">' + todayDrivers.length + '</div><div class="sl">Agents en service</div></div>';
  html += '<div class="sc"><div class="sv orange">' + (todayTADLine || '—') + '</div><div class="sl">Ligne TAD du jour</div></div>';
  html += '<div class="sc"><div class="sv blue">'  + (todayResas.length + todayDemand.length) + '</div><div class="sl">Réservations</div></div>';
  html += '<div class="sc"><div class="sv purple">' + totalPaxToday + '</div><div class="sl">Passagers</div></div>';
  html += '</div>';

  // Planning du jour en colonnes
  html += '<div style="background:#fff;border:1px solid var(--border);border-radius:var(--r);overflow:hidden;box-shadow:var(--shadow);margin-bottom:14px">';
  html += '<div style="padding:10px 14px;border-bottom:2px solid var(--border);background:var(--green-light);font-weight:800;font-size:13px;color:var(--green)">🚌 Planning du jour · ' + todayName + '</div>';

  if (!todayDrivers.length) {
    html += '<div style="padding:20px;text-align:center;color:var(--text3)">Aucun agent en service aujourd\'hui</div>';
  } else {
    var cols = todayDrivers.length;
    html += '<div style="display:grid;grid-template-columns:repeat(' + cols + ',1fr)">';

    // En-têtes colonnes
    todayDrivers.forEach(function(drv) {
      var svcId    = getDriverService(drv.id, 0) || '—';
      var drvResas = todayResas.filter(function(r) { return r.drvId === drv.id; });
      var pax      = drvResas.reduce(function(s, r) { return s + parseInt(r.pax || 1); }, 0);
      var vehIcon  = pax === 0 ? '🅿️' : pax <= 8 ? '🚐' : '🚌';
      var drvColor = drv.color || lineColor('L1');
      html += '<div style="padding:9px 6px;border-right:1px solid var(--border);border-bottom:2px solid ' + drvColor + ';background:' + drvColor + '0F;text-align:center">';
      html += '<div style="width:36px;height:36px;border-radius:50%;background:' + drvColor + ';display:flex;align-items:center;justify-content:center;font-weight:900;font-size:14px;color:#fff;margin:0 auto 4px">' + drv.name[0] + '</div>';
      html += '<div style="font-weight:900;font-size:11px;color:' + drvColor + '">' + drv.name.split('/')[0].trim() + '</div>';
      html += '<div style="font-size:9px;color:var(--text3)">Svc <b>' + svcId + '</b></div>';
      html += '<div style="margin-top:4px"><span class="tag ' + (pax === 0 ? 'grey' : pax <= 8 ? 'ok' : 'info') + '" style="font-size:9px">' + vehIcon + (pax > 0 ? ' ' + pax + ' pax' : ' Garage') + '</span></div>';
      html += '</div>';
    });

    // Rotations par chauffeur
    todayDrivers.forEach(function(drv) {
      var svcId = getDriverService(drv.id, 0);
      var svc   = hs && SERVICES_HS[svcId] ? SERVICES_HS[svcId] : SERVICES_BS[svcId];
      var rots  = svc ? (svc.rots || []).filter(function(r) { return (r.days || []).indexOf(todayName) >= 0; }) : [];

      html += '<div style="border-right:1px solid var(--border);padding:4px">';
      rots.forEach(function(r) {
        var isPause = r.type === 'pause';
        var isTad   = r.type === 'tad';
        var ln      = getLn(r, todayName);
        var lc      = lineColor(ln);
        var rotMin  = (r.t && r.t !== '—' && r.t !== '---') ? (function() { var p = r.t.split(':').map(Number); return p[0] * 60 + p[1]; })() : -1;
        var isPast  = rotMin >= 0 && rotMin + 45 <= nowMin;
        var isCur   = rotMin >= 0 && rotMin <= nowMin && rotMin + 45 > nowMin;

        html += '<div style="display:flex;align-items:center;gap:4px;padding:3px 4px;margin-bottom:2px;border-radius:4px;'
          + (isPause ? 'background:var(--bg3);opacity:.6' : 'background:' + (isCur ? lc + '18' : 'transparent'))
          + (isPast ? ';opacity:.35' : '') + '">';
        if (!isPause) {
          html += '<span style="width:18px;height:18px;border-radius:3px;background:' + (isCur ? lc : lc + 'AA') + ';display:inline-flex;align-items:center;justify-content:center;font-size:7px;font-weight:900;color:#fff;flex-shrink:0">' + ln.substring(0, 3) + '</span>';
          html += '<div style="min-width:0;flex:1">';
          html += '<div style="font-size:9px;font-weight:800;color:' + (isCur ? 'var(--green)' : 'var(--text)') + ';font-family:DM Mono,monospace;line-height:1.2">' + r.t + (isCur ? ' ▶' : '') + '</div>';
          html += '<div style="font-size:8px;color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:85px">' + (isTad ? 'TAD' : r.dest || '') + '</div>';
          html += '</div>';
        } else {
          html += '<div style="font-size:8px;color:var(--text3);font-style:italic;text-align:center;width:100%">' + (r.dep || '').substring(0, 10) + '</div>';
        }
        html += '</div>';
      });
      html += '</div>';
    });
    html += '</div>';
  }
  html += '</div>';

  // TAD du jour
  if (todayTADLine) {
    var li     = TAD[todayTADLine] || {};
    var lc     = (li.color || 'var(--accent)');
    var amPax  = todayResas.filter(function(r) { return r.tadId === 'am'; }).reduce(function(s, r) { return s + parseInt(r.pax || 1); }, 0);
    var pmPax  = todayResas.filter(function(r) { return r.ar; }).reduce(function(s, r) { return s + parseInt(r.pax || 1); }, 0);
    html += '<div style="background:#fff;border:1px solid ' + lc + ';border-radius:var(--r);padding:13px 15px;margin-bottom:14px;box-shadow:var(--shadow)">';
    html += '<div style="font-weight:800;font-size:13px;color:' + lc + ';margin-bottom:9px">' + todayTADLine + ' – ' + (li.label || 'Ligne TAD') + '</div>';
    html += '<div style="display:flex;gap:10px">';
    html += '<div style="flex:1;background:' + lc + '18;border-radius:var(--r2);padding:10px;text-align:center">'
      + '<div style="font-size:10px;font-weight:800;color:var(--text2);text-transform:uppercase">Aller AM · ' + (li.depart_am || '') + '</div>'
      + '<div style="font-size:26px;font-weight:900;color:' + lc + ';margin:3px 0">' + amPax + '</div>'
      + '<span class="tag ' + (amPax === 0 ? 'grey' : amPax <= 8 ? 'ok' : 'info') + '">' + (amPax === 0 ? 'Garage' : amPax <= 8 ? '🚐 Van' : '🚌 Car') + '</span></div>';
    html += '<div style="flex:1;background:' + lc + '0D;border-radius:var(--r2);padding:10px;text-align:center">'
      + '<div style="font-size:10px;font-weight:800;color:var(--text2);text-transform:uppercase">Retour PM · ' + (li.retour_pm || '') + '</div>'
      + '<div style="font-size:26px;font-weight:900;color:' + lc + ';margin:3px 0">' + pmPax + '</div>'
      + '<span class="tag ' + (pmPax === 0 ? 'grey' : pmPax <= 8 ? 'ok' : 'info') + '">' + (pmPax === 0 ? 'Garage' : pmPax <= 8 ? '🚐 Van' : '🚌 Car') + '</span></div>';
    html += '</div>';
    if (todayResas.length) {
      html += '<table class="tbl" style="margin-top:10px"><thead><tr><th>Prénom</th><th>Pax</th><th>Montée</th><th>Descente</th><th>Type</th><th>Tél</th></tr></thead><tbody>';
      todayResas.forEach(function(r) {
        html += '<tr><td><b>' + r.prenom + '</b></td><td style="color:var(--blue);font-weight:700">' + r.pax + '</td><td>' + r.montee + '</td><td>' + r.descente + '</td>'
          + '<td><span class="tag ' + (r.ar ? 'ok' : 'grey') + '">' + (r.ar ? 'A/R' : 'Aller') + '</span></td>'
          + '<td><a href="tel:' + r.tel + '" style="color:var(--green)">' + (r.tel || '—') + '</a></td></tr>';
      });
      html += '</tbody></table>';
    }
    html += '</div>';
  }

  html += '<div style="display:flex;gap:10px;flex-wrap:wrap">';
  html += '<button class="btn-primary" onclick="showPg(\'planning\',document.querySelector(\'.ni:nth-child(4)\'))">📅 Planning semaine</button>';
  html += '<button class="btn-primary" style="background:var(--orange);box-shadow:0 2px 8px rgba(232,98,42,.2)" onclick="showPg(\'reservations\',document.querySelector(\'.ni:nth-child(6)\'));renderResaOverview()">📋 Réservations</button>';
  html += '<button class="btn-primary" style="background:var(--purple);box-shadow:0 2px 8px rgba(168,85,247,.2)" onclick="showPg(\'suivi\',document.querySelector(\'.ni:nth-child(9)\'))">📊 Suivi services</button>';
  html += '</div>';

  var cont = document.getElementById('dash-content');
  if (cont) cont.innerHTML = html;
}
