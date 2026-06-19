// ── apps/directeur/js/chauffeur.js ───────────────────────────────
// Application chauffeur (mobile) + comptes drivers + alertes tachographe
// Dépend de : main.js (SB, PLANNING, TAD, reservations, vehicles, driverProfiles,
//   rotationCounts, suiviServices, SAISON_CONFIG, SERVICES_HS, SERVICES_BS,
//   SERVICE_TEMPLATES, appConfig, localISO, localISOFromDate, getWeekKey, getWeekBase,
//   getWeekOffsetForISO, isHauteSaison, getDriverService, lineColor, getLn, getArr,
//   getTadLine, getISODateForDay, getRotationCount, recordRotationCount,
//   driverLeavesRemaining, countWorkDays, sortDriversAlpha, fmtISO, daysUntil,
//   vehicleSessions, S, toast, openModal, closeModal, sbSaveVehicle, sbSaveDrvProfile,
//   saveAll, fillStopDropdowns, renderDashboard, renderPlanning, renderDrivers,
//   renderVehicles, renderConfig, updateStats, users)
// ─────────────────────────────────────────────────────────────────

// ── Globals chauffeur ────────────────────────────────────────────
var boardedPax          = {};
var gpsWatchId          = null;
var drvWeekOffset       = 0;
var activeVehicleSessions = [];

// ── Service versions (Supabase) ──────────────────────────────────
var serviceVersions = [];

async function loadServiceVersions() {
  try {
    var rows = await SB.select('service_versions', 'order=valid_from.asc');
    serviceVersions = rows;
  } catch(e) {
    console.warn('[SB] service_versions non disponibles, utilisation du code statique');
    serviceVersions = [];
  }
}

function resolveServiceVersion(serviceId, saison, isoDate) {
  if (!serviceVersions.length) return null;
  var dateRef = new Date(isoDate); dateRef.setHours(0,0,0,0);
  var candidates = serviceVersions.filter(function(v) {
    if (v.service_id !== serviceId) return false;
    if (v.saison !== saison && v.saison !== 'both') return false;
    var from = new Date(v.valid_from); from.setHours(0,0,0,0);
    if (from > dateRef) return false;
    if (v.valid_to) {
      var to = new Date(v.valid_to); to.setHours(23,59,59,999);
      if (to < dateRef) return false;
    }
    return true;
  });
  if (!candidates.length) return null;
  candidates.sort(function(a,b) { return new Date(b.valid_from) - new Date(a.valid_from); });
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
    return rots.filter(function(r) { return (r.days || []).indexOf(day) >= 0; });
  }
  var svc = null;
  if (hs && SERVICES_HS[svcId])       svc = SERVICES_HS[svcId];
  else if (!hs && SERVICES_BS[svcId]) svc = SERVICES_BS[svcId];
  else if (SERVICE_TEMPLATES[svcId])  svc = SERVICE_TEMPLATES[svcId];
  if (!svc) return null;
  return (svc.rots || []).filter(function(r) { return (r.days || []).indexOf(day) >= 0; });
}

function getDriverPrise(drvId, day, wo) {
  var svcId = getDriverService(drvId, wo || 0); if (!svcId) return null;
  var isoDate = getISODateForDay(day, wo) || localISO();
  var hs = isHauteSaison(isoDate); var saison = hs ? 'haute' : 'basse';
  var version = resolveServiceVersion(svcId, saison, isoDate);
  if (version && version.prise) {
    var prise = typeof version.prise === 'string' ? JSON.parse(version.prise) : version.prise;
    return prise[day] || null;
  }
  var svc = (hs ? SERVICES_HS[svcId] : SERVICES_BS[svcId]) || SERVICE_TEMPLATES[svcId];
  return svc ? (svc.prise || {})[day] || svc.prise || null : null;
}

function getDriverFin(drvId, day, wo) {
  var svcId = getDriverService(drvId, wo || 0); if (!svcId) return null;
  var isoDate = getISODateForDay(day, wo) || localISO();
  var hs = isHauteSaison(isoDate); var saison = hs ? 'haute' : 'basse';
  var version = resolveServiceVersion(svcId, saison, isoDate);
  if (version && version.fin) {
    var fin = typeof version.fin === 'string' ? JSON.parse(version.fin) : version.fin;
    return fin[day] || null;
  }
  var svc = (hs ? SERVICES_HS[svcId] : SERVICES_BS[svcId]) || SERVICE_TEMPLATES[svcId];
  return svc ? (svc.fin || {})[day] || svc.fin || null : null;
}

// ── Auth / Login ─────────────────────────────────────────────────
var _role = 'dir';

function setRole(r) {
  _role = r;
  var td = document.getElementById('tab-dir');
  var tt = document.getElementById('tab-drv');
  var dg = document.getElementById('drv-grp');
  if (td) { td.style.background = r==='dir'?'#1A6B3C':'transparent'; td.style.color = r==='dir'?'#fff':'#4A6652'; }
  if (tt) { tt.style.background = r==='drv'?'#1A6B3C':'transparent'; tt.style.color = r==='drv'?'#fff':'#4A6652'; }
  if (dg) dg.style.display = r==='drv' ? 'block' : 'none';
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
    var ds = document.getElementById('drv-sel').value;
    if (!ds) { if (err) { err.textContent = 'Sélectionnez un chauffeur'; err.style.display = 'block'; } return; }
    var acc = driverAccounts[ds];
    if (!acc) { if (err) { err.textContent = 'Compte introuvable'; err.style.display = 'block'; } return; }
    if (acc.active === false) { if (err) { err.textContent = 'Compte désactivé'; err.style.display = 'block'; } return; }
    if (acc.pwd !== pwd)  { if (err) { err.textContent = 'Mot de passe incorrect'; err.style.display = 'block'; } return; }
    currentDriver = null;
    for (var i = 0; i < PLANNING.length; i++) { if (PLANNING[i].id === ds) { currentDriver = PLANNING[i]; break; } }
    if (!currentDriver) { if (err) { err.textContent = 'Chauffeur introuvable'; err.style.display = 'block'; } return; }
    document.getElementById('login-screen').style.display = 'none';
    var dda = document.getElementById('drv-app');
    dda.style.display = 'flex';
    dda.style.flexDirection = 'column';
    initDrv();
    return;
  }

  if (err) { err.textContent = 'Identifiants incorrects'; err.style.display = 'block'; }
}

function login()  { doLogin(); }
function logout() { location.reload(); }

// ── Sélecteur chauffeur (login screen) ──────────────────────────
function populateDrvSel() {
  var sel = document.getElementById('drv-sel'); if (!sel) return;
  var active = sortDriversAlpha(driverProfiles.filter(function(dp) {
    var acc = driverAccounts[dp.id];
    return !acc || acc.active !== false;
  }));
  sel.innerHTML = '<option value="">-- Sélectionner --</option>'
    + active.map(function(dp) {
        return '<option value="' + dp.id + '">' + dp.name + '</option>';
      }).join('');
}

// ── Gestion des comptes chauffeurs (directeur) ───────────────────
function renderDriverAccounts() {
  var el = document.getElementById('driver-accounts-panel'); if (!el) return;
  var drvs = sortDriversAlpha(driverProfiles);
  el.innerHTML = '<div class="fsect" style="margin-top:14px">Gestion des comptes chauffeurs</div>'
    + '<table class="tbl"><thead><tr><th>Chauffeur</th><th>Mot de passe</th><th>Statut</th><th>Actions</th></tr></thead><tbody>'
    + drvs.map(function(dp) {
        var acc = driverAccounts[dp.id] || { pwd:'driver', active:true };
        return '<tr>'
          + '<td><b>' + dp.name + '</b></td>'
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
  S.set('driverAccounts', driverAccounts);
  toast('Mot de passe de ' + drvId + ' mis à jour ✓', 'success');
}

function toggleDrvAccount(drvId) {
  if (!driverAccounts[drvId]) driverAccounts[drvId] = { pwd:'driver', active:true };
  driverAccounts[drvId].active = !driverAccounts[drvId].active;
  S.set('driverAccounts', driverAccounts);
  renderDriverAccounts();
  toast('Compte ' + (driverAccounts[drvId].active ? 'activé' : 'désactivé'), 'success');
}

// ── Tachographe / carte conducteur ──────────────────────────────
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
    var d = daysUntil(next);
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
    var d = daysUntil(next);
    if (d <= 14) alerts.push({ type: d < 0 ? 'err' : 'warn',
      msg: v.plate + ' – Chrono carte entreprise : ' + (d < 0 ? 'DÉPASSÉE (' + Math.abs(d) + 'j)' : 'dans ' + d + 'j') + ' · Prochaine le ' + fmtISO(next) });
  });
  return alerts;
}

// ── Email RH ─────────────────────────────────────────────────────
function generateRHEmail() {
  var now   = new Date();
  var from  = new Date(now); from.setDate(from.getDate() - 30);
  var fromISO = from.toISOString().slice(0, 10);
  var toISO   = localISOFromDate(now);
  var lines = [];
  lines.push('Objet : Résumé RH – Congés et arrêts de travail – 30 derniers jours');
  lines.push('Période : ' + fmtISO(fromISO) + ' au ' + fmtISO(toISO));
  lines.push('');
  sortDriversAlpha(driverProfiles).forEach(function(dp) {
    lines.push('──────────────────────────────');
    lines.push(dp.name.toUpperCase() + ' (' + dp.contrat + ' · ' + dp.heures_contrat + 'h/sem)');
    var leaves = (dp.leaves || []).filter(function(l) { return l.to >= fromISO && l.from <= toISO; });
    if (leaves.length) {
      lines.push('  Congés :');
      leaves.forEach(function(l) {
        var jours = countWorkDays(l.from, l.to);
        lines.push('    • ' + fmtISO(l.from) + ' → ' + fmtISO(l.to) + ' (' + jours + ' j ouvrés)');
      });
    } else { lines.push('  Congés : aucun sur la période'); }
    var sick = (dp.sick_periods || []).filter(function(s) { return s.to >= fromISO && s.from <= toISO; });
    if (sick.length) {
      lines.push('  Arrêts maladie :');
      sick.forEach(function(s) {
        var jours = countWorkDays(s.from, s.to);
        lines.push('    • ' + fmtISO(s.from) + ' → ' + fmtISO(s.to) + ' (' + jours + ' j)');
      });
    } else { lines.push('  Arrêts maladie : aucun sur la période'); }
    var rem = driverLeavesRemaining(dp);
    lines.push('  Solde congés restant : ' + rem + 'j / ' + (dp.leaves_total || 30) + 'j');
    if (dp.note) lines.push('  Note : ' + dp.note);
    lines.push('');
  });
  lines.push('──────────────────────────────');
  lines.push('Document généré le ' + now.toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric'}) + ' par A Balanina – Back-office Directeur');
  return lines.join('\n');
}

function openRHEmailModal() {
  var txt = generateRHEmail();
  document.getElementById('line-chooser-body').innerHTML =
    '<div style="padding:16px 20px">'
    + '<div style="font-weight:900;font-size:15px;margin-bottom:4px">📧 Email RH – 30 derniers jours</div>'
    + '<div style="font-size:11px;color:var(--text3);margin-bottom:12px">Copiez ce texte et collez-le dans votre client mail</div>'
    + '<textarea id="rh-email-txt" style="width:100%;height:320px;font-family:DM Mono,monospace;font-size:11px;line-height:1.5;padding:10px;border:2px solid var(--border);border-radius:var(--r2);resize:vertical" readonly>' + txt + '</textarea>'
    + '<button class="btn-primary" style="width:100%;margin-top:10px" onclick="copyRHEmail()">📋 Copier dans le presse-papier</button>'
    + '</div>';
  openModal('line-chooser-modal');
}

function copyRHEmail() {
  var el = document.getElementById('rh-email-txt'); if (!el) return;
  el.select(); document.execCommand('copy');
  toast('Email copié dans le presse-papier ✓', 'success');
}

// ── Fin de service ───────────────────────────────────────────────
function canEndService(drvId, day, isoDate) {
  var rots = getDriverRots(drvId, day, 0) || [];
  var active = rots.filter(function(r) {
    return r.type !== 'pause' && r.arr && r.arr !== '—' && r.arr !== '---';
  });
  if (!active.length) return true;
  var lastRot = active[active.length - 1];
  var arr = lastRot.arr;
  if (!arr || arr === '—') return true;
  var now = new Date();
  var todayISO = localISOFromDate(now);
  if (isoDate < todayISO) return true;
  if (isoDate > todayISO) return false;
  var parts = arr.split(':').map(Number);
  var arrMin = parts[0] * 60 + (parts[1] || 0);
  var nowMin = now.getHours() * 60 + now.getMinutes();
  return nowMin >= arrMin;
}

function validateEndOfService(drvId, day, isoDate, sessions) {
  Object.keys(boardedPax).forEach(function(k) {
    var val = boardedPax[k]; if (!val) return;
    var t = k.slice(0,2) + ':' + k.slice(2,4);
    var existing = rotationCounts[drvId + '_' + day + '_' + t + '_' + isoDate];
    if (!existing || existing.count !== val) {
      rotationCounts[drvId + '_' + day + '_' + t + '_' + isoDate] = {
        drvId:drvId, day:day, time:t, isoDate:isoDate, count:val, validated:true, ts:Date.now()
      };
    }
  });
  sessions.forEach(function(s) { s.validated = true; s.validatedAt = new Date().toISOString(); });
}

// ════════════════════════════════════════════════════════════════
// APPLICATION CHAUFFEUR V8
// ════════════════════════════════════════════════════════════════

function initDrv() {
  var d  = currentDriver;
  document.getElementById('drv-name-top').textContent = d.name;
  var dp = driverProfiles.find(function(x) { return x.id === d.id; });
  document.getElementById('drv-svc-top').textContent = 'Permis ' + (dp ? dp.permis : 'D') + ' · ' + (dp ? dp.heures_contrat : 35) + 'h/sem';
  var rem = dp ? driverLeavesRemaining(dp) : 0;
  var lb  = document.getElementById('drv-leave-bal');
  if (lb) lb.textContent = rem + 'j congés';

  var today = localISO();
  ['dr-date','fuel-date'].forEach(function(id) {
    var el = document.getElementById(id); if (el) el.value = today;
  });

  populateVehicleSels();
  activeVehicleSessions = [];
  renderDrvTab('planning');
  startGPS();
  setInterval(updateNextRot, 30000);
  updateNextRot();
}

function dTab(tab, el) {
  renderDrvTab(tab);
  document.querySelectorAll('.dtab').forEach(function(t) { t.classList.remove('active'); });
  el.classList.add('active');
}

function renderDrvTab(tab) {
  ['planning','next-days','pax','resa','service'].forEach(function(t) {
    var e = document.getElementById('dtab-' + t);
    if (e) e.style.display = (t === tab) ? 'block' : 'none';
  });
  if (tab === 'planning')  renderDrvPlanningToday();
  if (tab === 'next-days') renderDrvNextDays();
  if (tab === 'pax')       renderDrvPax();
  if (tab === 'service')   renderServiceTab();
}

function renderDrvPlanningToday() {
  var d         = currentDriver;
  var now       = new Date();
  var dayNames  = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
  var todayName = dayNames[now.getDay()];
  var isoDate   = localISOFromDate(now);
  var nm        = now.getHours() * 60 + now.getMinutes();
  var el        = document.getElementById('drv-rots');

  updateNextRot();

  var svcId = getDriverService(d.id, 0);
  var rots  = getDriverRots(d.id, todayName, 0) || [];

  if (!svcId || svcId === 'conge' || svcId === 'maladie') {
    if (el) el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#127958;</div><b>'
      + (svcId === 'maladie' ? 'Arr&#234;t maladie' : 'Cong&#233; aujourd&#39;hui')
      + '</b></div>';
    return;
  }

  if (!rots.length) {
    if (el) el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128564;</div>'
      + '<b>Pas de service aujourd&#39;hui</b>'
      + '<div style="font-size:12px;color:var(--text3);margin-top:6px">Service '
      + (svcId || 'non assign&#233;') + ' &middot; ' + todayName + '</div></div>';
    return;
  }

  if (el) el.innerHTML = rots.map(function(r) {
    return buildRotChip(r, d, todayName, isoDate, nm, true);
  }).join('');
}

function renderDrvNextDays() {
  var d    = currentDriver;
  var days = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
  var now  = new Date();
  var el   = document.getElementById('dtab-next-days'); if (!el) return;
  var html = '<div style="font-size:11px;color:var(--text3);margin-bottom:12px;font-weight:700">Prochains jours de service (lecture seule)</div>';

  for (var offset = 1; offset <= 7; offset++) {
    var dt = new Date(now); dt.setDate(dt.getDate() + offset);
    var dayName = days[dt.getDay()];
    var isoDate = localISOFromDate(dt);
    if (!d.days || d.days.indexOf(dayName) < 0) continue;

    var wo    = getWeekOffsetForISO(isoDate);
    var rots  = getDriverRots(d.id, dayName, wo) || [];
    var hs    = isHauteSaison(isoDate);
    var svcId = getDriverService(d.id, wo);

    html += '<div style="background:#fff;border:1px solid var(--border);border-radius:var(--r);margin-bottom:10px;overflow:hidden;box-shadow:var(--shadow)">';
    html += '<div style="padding:8px 14px;background:var(--green-light);border-bottom:2px solid var(--border);display:flex;align-items:center;gap:8px">';
    html += '<b style="font-size:13px;color:var(--green)">' + dayName + ' ' + dt.toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit'}) + '</b>';
    if (svcId) html += '<span class="tag ok">Svc ' + svcId + '</span>';
    if (hs)    html += '<span class="tag org">&#127774; HS</span>';
    html += '</div>';

    if (!rots.length) {
      html += '<div style="padding:10px 14px;font-size:12px;color:var(--text3)">Aucune rotation</div>';
    } else {
      rots.filter(function(r) { return r.type !== 'pause'; }).forEach(function(r) {
        var ln    = getLn(r, dayName);
        var lc    = lineColor(ln);
        var isTad = r.type === 'tad';
        html += '<div style="display:flex;align-items:center;gap:8px;padding:7px 14px;border-bottom:1px solid var(--border)">';
        html += '<span style="width:22px;height:22px;border-radius:5px;background:' + lc + ';display:inline-flex;align-items:center;justify-content:center;font-size:9px;font-weight:900;color:#fff">' + ln.substring(0,3) + '</span>';
        html += '<div style="font-family:DM Mono,monospace;font-size:11px;color:var(--green);font-weight:700">' + r.t + '</div>';
        html += '<div style="font-size:11px;color:var(--text);font-weight:600">' + (isTad ? ((TAD[getTadLine(r,dayName)] || {}).label || 'TAD') : r.dep + ' → ' + r.dest) + '</div>';
        if (r.arr && r.arr !== '—' && r.arr !== '---') html += '<div style="font-size:10px;color:var(--text3);margin-left:auto">→' + r.arr + '</div>';
        html += '</div>';
      });
    }
    html += '</div>';
  }

  el.innerHTML = html || '<div class="empty-state"><div class="empty-icon">📅</div>Aucun service prévu cette semaine</div>';
}

function buildRotChip(r, drv, dayName, isoDate, nowMin, showPaxCounter) {
  var isTad   = r.type === 'tad';
  var isPause = r.type === 'pause';
  var ln      = getLn(r, dayName);
  var lc      = lineColor(ln);
  var arr     = getArr(r, dayName);
  var tadLine = getTadLine(r, dayName);
  var tadData = tadLine ? TAD[tadLine] : null;
  var k       = (r.t || '').replace(':', '');

  var rotMin = -1;
  if (r.t && r.t !== '—' && r.t !== '---') {
    var p = r.t.split(':').map(Number); rotMin = p[0] * 60 + p[1];
  }
  var arrMin = -1;
  if (arr && arr !== '—' && arr !== '---') {
    var p2 = arr.split(':').map(Number); arrMin = p2[0] * 60 + p2[1];
  }
  var isCurrent = nowMin >= 0 && rotMin >= 0 && rotMin <= nowMin && (arrMin < 0 || nowMin <= arrMin);
  var isPast    = nowMin >= 0 && arrMin >= 0 && nowMin > arrMin;
  var recPax    = getRotationCount(drv.id, dayName, r.t, isoDate);

  var html = '<div class="drv-rot-item ' + (isTad ? 'tad-dr' : '') + (isCurrent ? ' current' : '') + '"'
    + ' style="' + (isPause ? 'opacity:.4;background:var(--bg3)' : isPast ? 'opacity:.35' : '') + (isCurrent ? 'border-color:var(--green)' : '') + ';">';

  if (!isPause) {
    html += '<div style="display:flex;align-items:flex-start;gap:9px">';
    html += '<div style="flex-shrink:0;text-align:center">';
    html += '<div style="width:30px;height:30px;border-radius:7px;background:' + lc + '18;border:1.5px solid ' + lc + '44;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:900;color:' + lc + '">' + ln.substring(0,3) + '</div>';
    html += '<div class="dr-t" style="margin-top:3px">' + r.t + '</div>';
    if (arr && arr !== '—' && arr !== '---') html += '<div class="dr-arr">→' + arr + '</div>';
    html += '</div>';
    html += '<div style="flex:1">';
    html += '<div class="dr-route">' + (isTad ? ((tadData || {}).label || 'TAD') : r.dep + ' → ' + r.dest);
    if (isCurrent) html += ' <span style="color:var(--green);font-size:10px;font-weight:900">▶ EN COURS</span>';
    html += '</div>';

    if (isTad && tadData) {
      var isAM = r.tadId === 'am' || r.tadId === 'l10am';
      html += '<div class="dr-stops">' + tadData.stops.slice(0, 4).map(function(s) {
        return s.name.split(' ')[0] + ': <b>' + (isAM ? s.dep_am : s.dep_pm) + '</b>';
      }).join(' · ') + '</div>';
      var rotResas = reservations.filter(function(rx) {
        return rx.type === 'tad' && rx.drvId === drv.id && rx.day === dayName
          && rx.date === isoDate && rx.time === r.t;
      });
      if (rotResas.length) {
        html += '<div style="margin-top:5px;background:rgba(232,98,42,.08);border:1px solid rgba(232,98,42,.2);border-radius:var(--r3);padding:5px 8px">';
        rotResas.forEach(function(rx) {
          html += '<div style="display:flex;gap:7px;font-size:11px;font-weight:700;padding:2px 0">'
            + '<div style="flex:1">' + rx.prenom + '</div>'
            + '<div style="color:var(--text2)">' + (rx.montee || '').split(' ')[0] + '→' + (rx.descente || '').split(' ')[0] + '</div>'
            + '<div style="color:var(--orange)">' + rx.pax + 'px</div>'
            + (rx.ar ? '<span style="color:var(--emerald);font-size:9px">A/R</span>' : '')
            + (rx.tel ? '<a href="tel:' + rx.tel + '" style="color:var(--green)">📞</a>' : '')
            + '</div>';
        });
        html += '</div>';
      }
    }

    if (!isTad && ['L2','L3','L4'].indexOf(ln) >= 0) {
      var demResas = getDemandResasForRot(ln, isoDate, r.t, null);
      if (demResas.length) {
        var dpax = demResas.reduce(function(s, rx) { return s + parseInt(rx.pax || 1); }, 0);
        html += '<div style="margin-top:4px;font-size:11px;font-weight:800;color:var(--amber)">⚡ Arrêts demande : ' + dpax + ' pax</div>';
        demResas.forEach(function(rx) {
          html += '<div style="font-size:10px;color:var(--text2);padding-left:12px">• ' + rx.prenom + ' – ' + (rx.montee || '') + '</div>';
        });
      }
    }

    html += '</div></div>';

    if (showPaxCounter) {
      var saved = recPax > 0 ? recPax : (boardedPax[k] || 0);
      html += '<div class="pax-ctr">'
        + '<span style="font-size:10px;color:var(--text2);font-weight:700">Passagers à bord :</span>'
        + '<button class="px-btn" onclick="adjPaxDrv(\'' + k + '\',\'' + drv.id + '\',\'' + dayName + '\',\'' + r.t + '\',\'' + isoDate + '\',-1)">−</button>'
        + '<div class="px-val" id="pv-' + k + '">' + saved + '</div>'
        + '<button class="px-btn" onclick="adjPaxDrv(\'' + k + '\',\'' + drv.id + '\',\'' + dayName + '\',\'' + r.t + '\',\'' + isoDate + '\',1)">+</button>'
        + (recPax > 0 ? '<span style="font-size:9px;color:var(--green);font-weight:700">✓ Enregistré</span>' : '')
        + '</div>';
    }
  } else {
    html += '<div style="text-align:center;font-size:11px;color:var(--text3);font-style:italic;padding:4px">' + r.dep + '</div>';
  }

  html += '</div>';
  return html;
}

// ── Compteur passagers ───────────────────────────────────────────
function adjPaxDrv(k, drvId, day, time, isoDate, delta) {
  var cur = boardedPax[k] !== undefined ? boardedPax[k] : getRotationCount(drvId, day, time, isoDate);
  boardedPax[k] = Math.max(0, cur + delta);
  var el = document.getElementById('pv-' + k);
  if (el) el.textContent = boardedPax[k];
  recordRotationCount(drvId, day, time, isoDate, boardedPax[k]);
}

function updateNextRot() {
  var d        = currentDriver;
  var days     = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
  var today    = days[new Date().getDay()];
  var now      = new Date();
  var nm       = now.getHours() * 60 + now.getMinutes();
  var allRots  = getDriverRots(d.id, today, 0) || [];
  var todays   = allRots.filter(function(r) { return r.type !== 'pause'; });
  var next = todays.filter(function(r) {
    var p = r.t.split(':').map(Number); return p[0] * 60 + p[1] > nm;
  }).sort(function(a, b) {
    var ap = a.t.split(':').map(Number); var bp = b.t.split(':').map(Number);
    return (ap[0]*60+ap[1]) - (bp[0]*60+bp[1]);
  })[0];

  if (!next) {
    document.getElementById('nr-t').textContent  = '—';
    document.getElementById('nr-cd').textContent = 'Fin de service';
    document.getElementById('nr-r').textContent  = '';
    return;
  }
  var p    = next.t.split(':').map(Number);
  var diff = p[0] * 60 + p[1] - nm;
  var ln   = getLn(next, today);
  document.getElementById('nr-t').textContent  = next.t;
  document.getElementById('nr-cd').textContent = diff <= 0 ? 'Maintenant !' : diff === 1 ? 'Dans 1 min' : 'Dans ' + diff + ' min';
  document.getElementById('nr-r').textContent  = ln + ' · ' + (next.type === 'tad' ? ((TAD[getTadLine(next, today)] || {}).label || 'TAD') : next.dep + ' → ' + next.dest);
}

// ── Onglet passagers TAD ─────────────────────────────────────────
function renderDrvPax() {
  var d    = currentDriver;
  var el   = document.getElementById('drv-pax-content');
  var mine = reservations.filter(function(r) { return r.drvId === d.id && r.type === 'tad'; });

  if (!mine.length) {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">👥</div><b>Aucune réservation</b></div>';
    return;
  }

  var pax = mine.reduce(function(s, r) { return s + parseInt(r.pax || 1); }, 0);
  var veh = pax === 0 ? 'Garage' : pax <= 8 ? '🚐 Van 9 places' : '🚌 Car 22 places';

  var byDate = {};
  mine.forEach(function(r) {
    var dk = r.date || r.day || '—';
    if (!byDate[dk]) byDate[dk] = {};
    if (!byDate[dk][r.tadLine]) byDate[dk][r.tadLine] = [];
    byDate[dk][r.tadLine].push(r);
  });
  var sorted = Object.keys(byDate).sort(function(a, b) { return b.localeCompare(a); });

  el.innerHTML = '<div style="background:linear-gradient(135deg,var(--green),var(--green-mid));border-radius:var(--r);padding:13px 16px;margin-bottom:12px;color:#fff;display:flex;justify-content:space-between;align-items:center;box-shadow:0 4px 12px rgba(26,107,60,.25)">'
    + '<div><div style="font-size:10px;opacity:.8;font-weight:800">VÉHICULE</div><div style="font-size:15px;font-weight:900;margin-top:2px">' + veh + '</div></div>'
    + '<div style="text-align:right"><div style="font-size:10px;opacity:.8;font-weight:800">PASSAGERS</div><div style="font-family:\'DM Mono\',monospace;font-size:26px;font-weight:600">' + pax + '</div></div>'
    + '</div>'
    + sorted.map(function(dk) {
        return '<div class="sec-group">' + dk + '</div>'
          + Object.entries(byDate[dk]).map(function(entry) {
              var line = entry[0]; var resas = entry[1];
              var li = TAD[line] || {};
              var lc = li.color || lineColor(line);
              return '<div style="background:#fff;border:1px solid var(--border);border-radius:var(--r);margin-bottom:8px;overflow:hidden;box-shadow:var(--shadow)">'
                + '<div style="padding:7px 12px;border-bottom:2px solid var(--border);display:flex;align-items:center;gap:7px;background:' + lc + '0D">'
                + '<span style="width:22px;height:22px;border-radius:5px;background:' + lc + ';display:inline-flex;align-items:center;justify-content:center;font-size:9px;font-weight:900;color:#fff">' + line.substring(0,3) + '</span>'
                + '<div style="font-weight:800;flex:1;color:' + lc + '">' + (li.label || line) + '</div>'
                + '</div>'
                + '<table class="tbl"><thead><tr><th>Prénom</th><th>Pax</th><th>Montée</th><th>Descente</th><th>Type</th><th>📞</th><th>✕</th></tr></thead>'
                + '<tbody>' + resas.map(function(r) {
                    var gi = reservations.indexOf(r);
                    return '<tr>'
                      + '<td><b>' + r.prenom + '</b></td>'
                      + '<td style="font-family:\'DM Mono\',monospace;color:var(--blue);font-weight:800">' + r.pax + '</td>'
                      + '<td style="font-size:11px">' + (r.montee || '—') + '</td>'
                      + '<td style="font-size:11px">' + (r.descente || '—') + '</td>'
                      + '<td><span class="tag ' + (r.ar ? 'ok' : 'grey') + '">' + (r.ar ? 'A/R' : 'Aller') + '</span></td>'
                      + '<td>' + (r.tel ? '<a href="tel:' + r.tel + '" style="color:var(--green)">📞</a>' : '—') + '</td>'
                      + '<td><button class="res-del" onclick="drvCancelResa(' + gi + ')">🗑</button></td>'
                      + '</tr>';
                  }).join('')
                + '</tbody></table>'
                + '</div>';
            }).join('');
      }).join('');
}

function drvCancelResa(gi) {
  if (gi < 0 || gi >= reservations.length) return;
  var r = reservations[gi];
  if (confirm('Annuler la réservation de ' + r.prenom + ' ?')) {
    reservations.splice(gi, 1);
    saveAll();
    renderDrvPax();
    toast('Réservation de ' + r.prenom + ' annulée', 'success');
  }
}

// ── Réservation chauffeur ────────────────────────────────────────
function updateDrvStops() {
  var line   = document.getElementById('dr-line').value;
  var rotSel = (document.getElementById('dr-rotation') || {}).value;
  if (!line) return;
  fillStopDropdowns('dr-montee', 'dr-descente', line, rotSel !== 'pm');
}

function driverSearchUser() {
  var q  = document.getElementById('dr-search-user').value.toLowerCase();
  var el = document.getElementById('dr-user-results');
  if (!q || q.length < 2) { el.innerHTML = ''; return; }
  var found = users.filter(function(u) { return u.prenom.toLowerCase().indexOf(q) >= 0; }).slice(0, 5);
  if (!found.length) { el.innerHTML = ''; return; }
  el.innerHTML = '<div class="user-suggest">' + found.map(function(u) {
    return '<div class="user-suggest-item" onclick="fillDrvUser(\'' + u.id + '\')"><b>' + u.prenom + '</b> · ' + (u.tel || '') + '</div>';
  }).join('') + '</div>';
}

function fillDrvUser(uid) {
  var u = users.find(function(x) { return x.id === uid; }); if (!u) return;
  document.getElementById('dr-prenom').value = u.prenom;
  document.getElementById('dr-tel').value    = u.tel || '';
  var line = document.getElementById('dr-line').value;
  if (line) {
    setTimeout(function() {
      var sm = document.getElementById('dr-montee');
      var sd = document.getElementById('dr-descente');
      if (u.montee)   for (var i = 0; i < sm.options.length; i++) { if (sm.options[i].value === u.montee)   { sm.value = u.montee;   break; } }
      if (u.descente) for (var j = 0; j < sd.options.length; j++) { if (sd.options[j].value === u.descente) { sd.value = u.descente; break; } }
    }, 100);
  }
  document.getElementById('dr-user-results').innerHTML = '';
  document.getElementById('dr-search-user').value = '';
  toast(u.prenom + ' chargé', 'success');
}

function drvAddResa() {
  var line     = document.getElementById('dr-line').value;
  var prenom   = document.getElementById('dr-prenom').value.trim();
  var pax      = parseInt(document.getElementById('dr-pax').value) || 1;
  var montee   = document.getElementById('dr-montee').value;
  var descente = document.getElementById('dr-descente').value;
  var tel      = document.getElementById('dr-tel').value.trim();
  var date     = document.getElementById('dr-date').value;
  var ar       = document.getElementById('dr-ar').checked;
  var rotSel   = document.getElementById('dr-rotation').value;
  if (!line || !prenom || !montee || !descente) { toast('Ligne, prénom, montée et descente requis', 'error'); return; }

  var d      = currentDriver;
  var li     = TAD[line];
  var isAM   = rotSel !== 'pm';
  var time   = isAM ? li.depart_am : li.retour_pm;
  var tadId  = isAM ? 'am' : 'pm';
  var key    = d.id + '_' + li.day + '_' + time + '_' + drvWeekOffset;
  var existPax = reservations.filter(function(r) { return r.key === key && r.date === date; }).reduce(function(s, r) { return s + parseInt(r.pax || 1); }, 0);
  if (existPax + pax > 22) { toast('Capacité max 22 places', 'error'); return; }

  reservations.push({ key:key, drvId:d.id, day:li.day, time:time, tadLine:line, tadId:tadId,
    weekOffset:drvWeekOffset, prenom:prenom, pax:pax, montee:montee, descente:descente, tel:tel, date:date, ar:ar, type:'tad', ts:Date.now() });
  saveAll();
  toast('Réservation : ' + prenom + ' (' + pax + 'pax)', 'success');
  document.getElementById('dr-prenom').value = '';
  document.getElementById('dr-pax').value    = '1';
  document.getElementById('dr-tel').value    = '';
  document.getElementById('dr-ar').checked   = false;
}

// ── Service multi-véhicule ───────────────────────────────────────
function renderServiceTab() {
  var el    = document.getElementById('dtab-service'); if (!el) return;
  var d     = currentDriver;
  var avail = vehicles.filter(function(v) { return v.available; });
  var opts  = '<option value="">-- Choisir le véhicule --</option>'
    + avail.map(function(v) {
        return '<option value="' + v.id + '">' + v.plate + ' – ' + v.model + ' (' + v.km.toLocaleString() + 'km)</option>';
      }).join('');

  var sessHtml = renderActiveSessions();

  el.innerHTML = ''
    + '<div id="active-sessions-container">' + sessHtml + '</div>'
    + '<button class="add-vehicle-btn" onclick="showAddVehicleForm()" id="add-veh-btn">'
    + (activeVehicleSessions.length === 0 ? '🚌 Démarrer une prise de service' : '+ Ajouter un véhicule supplémentaire')
    + '</button>'
    + '<div id="add-veh-form" style="display:none;background:#fff;border:1px solid var(--border);border-radius:var(--r);padding:14px;margin-top:10px;box-shadow:var(--shadow)">'
    + '<h3 style="font-size:13px;font-weight:900;margin-bottom:12px">🚌 Prise de service</h3>'
    + '<div class="fg"><label>Véhicule</label><select id="svc-veh-sel">' + opts + '</select></div>'
    + '<div class="fg"><label>Km compteur départ</label><input type="number" id="svc-km-start" placeholder="ex: 45820"></div>'
    + '<div style="display:flex;gap:8px">'
    + '<button class="btn-primary" style="flex:1" onclick="startVehicleSession()">✅ Valider</button>'
    + '<button class="btn-secondary" onclick="document.getElementById(\'add-veh-form\').style.display=\'none\'">Annuler</button>'
    + '</div></div>'
    + '<div class="checkin-box" style="margin-top:12px">'
    + '<h3 style="font-size:13px;font-weight:900;margin-bottom:12px"><span>⛽</span> Plein d\'essence</h3>'
    + '<div class="fg"><label>Véhicule</label><select id="fuel-veh-sel">' + opts + '</select></div>'
    + '<div class="form-row">'
    + '<div class="fg"><label>Km au compteur</label><input type="number" id="fuel-km" placeholder="45820"></div>'
    + '<div class="fg"><label>Litres</label><input type="number" id="fuel-liters" placeholder="32.5" step="0.1"></div>'
    + '</div>'
    + '<div class="fg"><label>Date</label><input type="date" id="fuel-date" value="' + localISO() + '"></div>'
    + '<button class="btn-primary" style="width:100%" onclick="saveFuelV5()">Enregistrer le plein</button>'
    + '<div id="fuel-history" style="margin-top:8px"></div>'
    + '</div>';
}

function showAddVehicleForm() {
  var f = document.getElementById('add-veh-form');
  if (f) f.style.display = f.style.display === 'none' ? 'block' : 'none';
}

function renderActiveSessions() {
  if (!activeVehicleSessions.length) return '';
  var d       = currentDriver;
  var days    = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
  var now     = new Date();
  var dayName = days[now.getDay()];
  var isoDate = localISOFromDate(now);

  return activeVehicleSessions.map(function(s, i) {
    var canEnd = canEndService(d.id, dayName, isoDate) && !s.km_end;
    var isDone = !!s.km_end;
    return '<div class="vehicle-session ' + (isDone ? '' : 'active') + '" style="' + (isDone ? 'opacity:.7' : '') + '">'
      + '<div class="vehicle-session-header">'
      + '<div class="vs-plate">' + s.plate + '</div>'
      + '<div style="flex:1;font-size:12px;font-weight:700;color:var(--text2)">' + s.model + '</div>'
      + (isDone
          ? '<span class="tag grey">Terminé · ' + s.km_end.toLocaleString() + 'km</span>'
          : '<span class="tag ok">En service · ' + s.km_start.toLocaleString() + 'km</span>')
      + '</div>'
      + '<div style="font-size:10px;color:var(--text3);margin-bottom:8px">Démarré à ' + (s.startedAt || '—') + ' · Km départ : ' + (s.km_start || 0).toLocaleString() + '</div>'
      + (!isDone
          ? (canEnd
              ? '<button class="btn-primary" style="width:100%;background:var(--red);box-shadow:0 2px 8px rgba(220,38,38,.25)" onclick="confirmEndService(' + i + ')">🏁 Fin de service</button>'
              : '<div style="font-size:11px;color:var(--text3);text-align:center;padding:6px;background:var(--bg3);border-radius:var(--r2)">⏳ Fin de service disponible après la dernière rotation</div>')
          : '')
      + '</div>';
  }).join('');
}

function startVehicleSession() {
  var vsel  = document.getElementById('svc-veh-sel').value;
  var kmVal = parseInt(document.getElementById('svc-km-start').value) || 0;
  if (!vsel) { toast('Sélectionnez un véhicule', 'error'); return; }
  var v = vehicles.find(function(x) { return x.id === vsel; }); if (!v) return;
  var session = {
    vehicleId: vsel, plate: v.plate, model: v.model,
    driver: currentDriver.name, date: localISO(),
    km_start: kmVal, km_end: null, fuels: [],
    startedAt: new Date().toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' })
  };
  if (kmVal > v.km) v.km = kmVal;
  activeVehicleSessions.push(session);
  vehicleSessions.push(session);
  v.service_log = v.service_log || []; v.service_log.push(session);
  sbSaveVehicle(v);
  document.getElementById('add-veh-form').style.display = 'none';
  renderServiceTab();
  toast('Prise de service : ' + v.plate + ' · ' + kmVal.toLocaleString() + 'km', 'success');
}

function confirmEndService(idx) {
  var s       = activeVehicleSessions[idx]; if (!s) return;
  var d       = currentDriver;
  var days    = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
  var now     = new Date();
  var dayName = days[now.getDay()];
  var isoDate = localISOFromDate(now);
  var rots    = getDriverRots(d.id, dayName, 0) || [];
  var paxSummary = rots.filter(function(r) { return r.type !== 'pause'; }).map(function(r) {
    var k = (r.t || '').replace(':', '');
    var p = boardedPax[k] || getRotationCount(d.id, dayName, r.t, isoDate);
    return p > 0 ? '• ' + r.t + ' (' + getLn(r, dayName) + '): ' + p + ' pax' : null;
  }).filter(Boolean);

  document.getElementById('line-chooser-body').innerHTML =
    '<div style="padding:16px 20px">'
    + '<div style="font-weight:900;font-size:15px;margin-bottom:8px;color:var(--red)">🏁 Fin de service</div>'
    + '<div style="font-size:13px;color:var(--text);margin-bottom:12px">En confirmant, toutes les fréquentations du jour seront <b>définitivement validées</b> et transmises au directeur.</div>'
    + '<div style="background:var(--green-light);border:1px solid rgba(26,107,60,.2);border-radius:var(--r2);padding:10px 12px;margin-bottom:12px">'
    + '<div style="font-weight:800;font-size:12px;color:var(--green);margin-bottom:5px">Fréquentations à valider :</div>'
    + (paxSummary.length
        ? paxSummary.map(function(l) { return '<div style="font-size:11px;font-family:DM Mono,monospace">' + l + '</div>'; }).join('')
        : '<div style="font-size:11px;color:var(--text3)">Aucune fréquentation renseignée</div>')
    + '</div>'
    + '<div class="fg"><label>Km compteur fin de service</label><input type="number" id="end-km-' + idx + '" placeholder="ex: ' + (s.km_start + 100) + '"></div>'
    + '<div style="display:flex;gap:8px">'
    + '<button class="btn-primary" style="flex:1;background:var(--red);box-shadow:0 2px 8px rgba(220,38,38,.25)" onclick="executeEndService(' + idx + ',\'' + d.id + '\',\'' + dayName + '\',\'' + isoDate + '\')">Confirmer la fin de service</button>'
    + '<button class="btn-secondary" onclick="closeModal(\'line-chooser-modal\')">Annuler</button>'
    + '</div></div>';
  openModal('line-chooser-modal');
}

function executeEndService(idx, drvId, dayName, isoDate) {
  var kmEnd = parseInt((document.getElementById('end-km-' + idx) || {}).value) || 0;
  if (!kmEnd) { toast('Km de fin requis', 'error'); return; }
  var s = activeVehicleSessions[idx]; if (!s) return;
  s.km_end   = kmEnd;
  s.endedAt  = new Date().toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' });
  var v = vehicles.find(function(x) { return x.id === s.vehicleId; });
  if (v && kmEnd > v.km) v.km = kmEnd;
  validateEndOfService(drvId, dayName, isoDate, [s]);
  closeModal('line-chooser-modal');
  renderServiceTab();
  saveAll();
  toast('Service terminé · ' + s.plate + ' · ' + kmEnd.toLocaleString() + 'km · Fréquentations validées ✓', 'success');
}

function endVehicleSession(idx) {
  var kmEnd = parseInt((document.getElementById('km-end-' + idx) || {}).value) || 0;
  if (!kmEnd) { toast('Km de fin requis', 'error'); return; }
  var s = activeVehicleSessions[idx]; if (!s) return;
  s.km_end = kmEnd;
  var v = vehicles.find(function(x) { return x.id === s.vehicleId; });
  if (v && kmEnd > v.km) { v.km = kmEnd; }
  saveAll();
  renderServiceTab();
  toast('Service terminé : ' + s.plate + ' · ' + kmEnd.toLocaleString() + 'km', 'success');
}

function populateVehicleSels() {
  var avail = vehicles.filter(function(v) { return v.available; });
  var opts  = '<option value="">-- Choisir --</option>'
    + avail.map(function(v) {
        return '<option value="' + v.id + '">' + v.plate + ' – ' + v.model + ' (' + v.km.toLocaleString() + 'km)</option>';
      }).join('');
  ['drv-vehicle-sel','drv-vehicle-sel2','svc-veh-sel','fuel-veh-sel'].forEach(function(id) {
    var sel = document.getElementById(id); if (sel) sel.innerHTML = opts;
  });
}

// ── Plein d'essence ──────────────────────────────────────────────
function saveFuelV5() {
  var vsel   = (document.getElementById('fuel-veh-sel')  || {}).value;
  var km     = parseInt((document.getElementById('fuel-km')     || {}).value) || 0;
  var liters = parseFloat((document.getElementById('fuel-liters') || {}).value) || 0;
  var date   = (document.getElementById('fuel-date') || {}).value;
  if (!vsel || !km || !liters || !date) { toast('Tous les champs sont requis', 'error'); return; }
  var v = vehicles.find(function(x) { return x.id === vsel; });
  if (!v) { toast('Véhicule introuvable', 'error'); return; }
  var entry = { km:km, liters:liters, date:date, driver:currentDriver.name };
  v.fuels = v.fuels || []; v.fuels.push(entry);
  if (km > v.km) { v.km = km; }
  var session = activeVehicleSessions.find(function(s) { return s.vehicleId === vsel; });
  if (session) { session.fuels = session.fuels || []; session.fuels.push(entry); }
  saveAll();
  var histEl = document.getElementById('fuel-history');
  if (histEl) {
    histEl.innerHTML = (v.fuels || []).slice().reverse().slice(0, 5).map(function(f) {
      return '<div class="fuel-hist">⛽ ' + f.liters + 'L · ' + (f.km || 0).toLocaleString() + 'km · ' + f.date + ' · ' + (f.driver || '—') + '</div>';
    }).join('');
  }
  document.getElementById('fuel-km').value     = '';
  document.getElementById('fuel-liters').value = '';
  toast('Plein: ' + liters + 'L à ' + km.toLocaleString() + 'km', 'success');
}

// ── GPS ──────────────────────────────────────────────────────────
function startGPS() {
  if (!navigator.geolocation) {
    document.getElementById('gps-pos').textContent = 'GPS indisponible';
    return;
  }
  gpsWatchId = navigator.geolocation.watchPosition(function(pos) {
    var lat = pos.coords.latitude.toFixed(5);
    var lon = pos.coords.longitude.toFixed(5);
    document.getElementById('gps-pos').textContent = lat + '°N ' + lon + '°E';
    document.getElementById('gps-lbl').textContent = 'GPS actif';
    var min = new Date().getMinutes();
    var st  = document.getElementById('trip-status');
    if (st) {
      if (min % 7 === 0)      { st.textContent = '2min retard'; st.className = 'tag err'; }
      else if (min % 5 === 0) { st.textContent = '1min avance'; st.className = 'tag warn'; }
      else                    { st.textContent = 'À l\'heure';  st.className = 'tag ok'; }
    }
  }, function() {
    document.getElementById('gps-pos').textContent = 'Position indisponible';
    var dot = document.getElementById('gps-dot');
    if (dot) dot.style.background = 'var(--amber)';
  }, { enableHighAccuracy:true, maximumAge:10000 });
}

// ── Initialisation de la page ─────────────────────────────────────
(function() {
  populateDrvSel();
  var ovs = document.querySelectorAll('.modal-ov');
  for (var i = 0; i < ovs.length; i++) {
    (function(ov) {
      ov.addEventListener('click', function(e) { if (e.target === ov) closeModal(ov.id); });
    })(ovs[i]);
  }
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      var ms = document.querySelectorAll('.modal-ov.open');
      for (var j = 0; j < ms.length; j++) ms[j].classList.remove('open');
    }
  });
})();
