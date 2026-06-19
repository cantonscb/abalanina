// ── apps/directeur/js/suivi.js ────────────────────────────────────
// Suivi des services hebdomadaires (attribution, heures, pointage)
// Dépend de : main.js, planning.js (getSaisonForWeek, getDriverService)
// Import service Excel → voir excel-import.js (openImportServiceModal, etc.)
// ─────────────────────────────────────────────────────────────────

// Heures théoriques par service (basse saison / haute saison)
var SERVICE_DEFAULT_HOURS = {
  'A':'30:00','B':'35:20','C':'30:24','D':'30:13','E':'15:00',
  'A1':'40:25','A2':'37:59','A3':'39:28',
  'A*':'32:00','B*':'33:10','C*':'33:41','D*':'32:22',
  'conge':'00:00','maladie':'00:00','congé':'00:00',
  'A_HS':'32:43','B_HS':'37:30','C_HS':'32:30','D_HS':'33:07','E_HS':'15:00'
};

function getDefaultHours(svcId, isHS) {
  if (svcId === 'conge' || svcId === 'maladie' || svcId === 'congé') return '00:00';
  if (isHS && SERVICE_DEFAULT_HOURS[svcId + '_HS']) return SERVICE_DEFAULT_HOURS[svcId + '_HS'];
  return SERVICE_DEFAULT_HOURS[svcId] || '';
}

// ── RENDU PRINCIPAL ────────────────────────────────────────────────
function renderSuivi() {
  var el = document.getElementById('suivi-content'); if (!el) return;

  // Construire la liste de toutes les semaines à afficher
  var weekKeys = {};
  suiviServices.forEach(function(s) { weekKeys[s.weekKey] = s.weekLabel || s.weekKey; });
  for (var wo = -2; wo <= 6; wo++) {
    var wk   = getWeekKey(wo);
    if (!weekKeys[wk]) {
      var base = getWeekBase(wo);
      var d    = ('0'+base.getDate()).slice(-2)+'/'+('0'+(base.getMonth()+1)).slice(-2);
      weekKeys[wk] = 'S'+Math.ceil(((base-new Date(base.getFullYear(),0,1))/(86400000)+1)/7)+' · '+d;
    }
  }
  var sortedWeeks = Object.keys(weekKeys).sort();

  var html = '';

  // Boutons d'action
  html += '<div style="display:flex;align-items:center;gap:12px;margin-bottom:16px;flex-wrap:wrap">';
  html += '<button class="btn-primary" onclick="openNewSuiviWeek()">+ Nouvelle semaine</button>';
  html += '<button class="btn-primary" style="background:var(--amber);box-shadow:0 2px 8px rgba(217,119,6,.2)" onclick="openImportServiceModal()">&#128193; Importer un planning service</button>';
  html += '</div>';

  // Chauffeurs actifs (colonnes du tableau)
  var activeDrvs = driverProfiles.filter(function(dp) {
    var ag = agents.find(function(a) { return a.id === dp.id; });
    return !ag || ag.active !== false;
  });

  // En-tête tableau
  html += '<div style="overflow-x:auto"><table class="tbl" style="min-width:900px"><thead><tr>';
  html += '<th style="min-width:100px">Semaine</th><th>Saison</th>';
  activeDrvs.forEach(function(dp) {
    var drv = PLANNING.find(function(p) { return p.id === dp.id; });
    html += '<th><div style="display:flex;align-items:center;gap:5px">'
      + '<div style="width:10px;height:10px;border-radius:50%;background:' + (drv ? drv.color : '#ccc') + ';flex-shrink:0"></div>'
      + dp.name.split('/')[0].trim() + '</div>'
      + '<div style="font-size:9px;font-weight:400;color:var(--text3)">moy.12sem: ' + computeAvg12(dp.id) + 'h</div></th>';
  });
  html += '</tr></thead><tbody>';

  // Lignes par semaine
  sortedWeeks.forEach(function(wk) {
    var weekEntries = {};
    suiviServices.filter(function(s) { return s.weekKey === wk; }).forEach(function(s) { weekEntries[s.drvId] = s; });

    // Calculer le label de la semaine depuis weekKey (ex: W23_2026)
    var computedLabel = (function() {
      var pts = wk.split('_');
      var yr  = parseInt(pts[1]||2026);
      var wn  = parseInt((pts[0]||'W1').replace('W',''));
      var jan4 = new Date(yr,0,4); var dow4 = jan4.getDay()||7;
      var mon  = new Date(jan4); mon.setDate(jan4.getDate()-(dow4-1)+(wn-1)*7);
      var sat  = new Date(mon); sat.setDate(mon.getDate()+5);
      return 'Semaine '+wn+' · '
        +('0'+mon.getDate()).slice(-2)+'/'+('0'+(mon.getMonth()+1)).slice(-2)
        +' – '+('0'+sat.getDate()).slice(-2)+'/'+('0'+(sat.getMonth()+1)).slice(-2)+'/'+sat.getFullYear();
    })();

    var weekIsHS = (function() {
      var pts = wk.split('_'); var yr=parseInt(pts[1]||2026); var wn=parseInt((pts[0]||'W1').replace('W',''));
      var jan1=new Date(yr,0,1); var mon=new Date(jan1.getTime()+(wn-1)*7*86400000);
      return isHauteSaison(mon.toISOString().slice(0,10));
    })();
    var saisonStr = weekIsHS
      ? '<span style="color:var(--orange);font-size:10px;font-weight:800">&#127774; HS</span>'
      : '<span style="color:var(--blue);font-size:10px">&#10052;&#65039; BS</span>';

    html += '<tr>';
    html += '<td><b style="font-size:11px;color:var(--green)">' + computedLabel + '</b></td>';
    html += '<td>' + saisonStr + '</td>';

    activeDrvs.forEach(function(dp) {
      var entry    = weekEntries[dp.id];
      var svc      = entry ? entry.service : '—';
      var isCon    = svc === 'congé' || svc === 'maladie';
      var isAbs    = svc.includes('*') || ['A1','A2','A3'].indexOf(svc) >= 0;
      var svcColor = isCon ? 'var(--red)' : isAbs ? 'var(--amber)' : 'var(--green)';
      var svcBg    = isCon ? 'var(--red-bg)' : isAbs ? 'var(--amber-bg)' : 'var(--emerald-bg)';
      html += '<td><div style="display:flex;align-items:center;gap:5px">';
      html += '<span style="background:' + svcBg + ';color:' + svcColor + ';padding:2px 8px;border-radius:10px;font-size:11px;font-weight:800;cursor:pointer;border:1px solid ' + svcColor + '33"'
        + ' onclick="editSuiviCell(\'' + dp.id + '\',\'' + wk + '\')">' + (svc||'—') + '</span>';
      if (entry && entry.heures_tot && entry.heures_tot !== '00:00') {
        html += '<span style="font-size:10px;color:var(--text3);font-family:DM Mono,monospace">' + entry.heures_tot + '</span>';
      }
      html += '</div></td>';
    });
    html += '</tr>';
  });

  html += '</tbody></table></div>';

  // Légende des services
  html += '<div style="margin-top:16px;background:#fff;border:1px solid var(--border);border-radius:var(--r);padding:14px;box-shadow:var(--shadow)">';
  html += '<div style="font-weight:800;font-size:12px;color:var(--text2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:10px">Services disponibles</div>';
  html += '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">';
  ['A','B','C','D','E','A1','A2','A3','A*','B*','C*','D*'].forEach(function(sid) {
    var svcBS = SERVICES_BS[sid]; var svcHS = SERVICES_HS[sid]; var tpl = SERVICE_TEMPLATES[sid];
    var hBS = svcBS ? svcBS.heures_hebdo : (tpl ? tpl.heures_hebdo : '?');
    var hHS = svcHS ? svcHS.heures_hebdo : '—';
    var imported = tpl && tpl.imported;
    html += '<div style="background:var(--bg3);border:1px solid var(--border);border-radius:var(--r2);padding:9px 11px">';
    html += '<div style="font-weight:900;font-size:13px">' + sid + '</div>';
    html += '<div style="font-size:11px;color:var(--text2)">BS: ' + hBS + '</div>';
    html += '<div style="font-size:11px;color:var(--orange)">HS: ' + hHS + '</div>';
    if (tpl && !tpl.imported) html += '<span class="tag warn" style="font-size:9px;margin-top:3px;display:inline-block">À importer</span>';
    if (imported) html += '<span class="tag ok" style="font-size:9px;margin-top:3px;display:inline-block">Importé ✓</span>';
    html += '</div>';
  });
  html += '</div></div>';

  el.innerHTML = html;
}

// ── ÉDITION D'UNE CELLULE SUIVI ───────────────────────────────────
function editSuiviCell(drvId, weekKey) {
  var entry  = suiviServices.find(function(s) { return s.drvId === drvId && s.weekKey === weekKey; });
  var dp     = driverProfiles.find(function(d) { return d.id === drvId; });
  var wParts = weekKey.split('_');
  var yr     = parseInt(wParts[1]||2026);
  var wn     = parseInt((wParts[0]||'W1').replace('W',''));
  var jan4   = new Date(yr,0,4); var dow4 = jan4.getDay()||7;
  var mon    = new Date(jan4); mon.setDate(jan4.getDate()-(dow4-1)+(wn-1)*7);
  var isoMon = mon.toISOString().slice(0,10);
  var weekIsHS = isHauteSaison(isoMon);

  var svcCodes = ((appConfig.lists||{}).services || ['A','B','C','D','E','A1','A2','A3','A*','B*','C*','D*','conge','maladie']);
  var curSvc  = entry ? entry.service : '';
  var curDays = entry ? (entry.days || {}) : {};
  var curHrs  = entry ? (entry.heures_tot || '') : '';

  function svcOpts(selected) {
    return svcCodes.map(function(s) {
      var isAbs = (s === 'conge' || s === 'maladie');
      var h = getDefaultHours(s, weekIsHS);
      return '<option value="' + s + '"' + (s === selected ? ' selected' : '') + '>'
        + s + (h && !isAbs ? '  (' + h + ')' : '') + '</option>';
    }).join('');
  }

  function conflictWarning(svcId) {
    if (!svcId || svcId === 'conge' || svcId === 'maladie') return '';
    var conflict = suiviServices.find(function(s) { return s.weekKey === weekKey && s.drvId !== drvId && s.service === svcId; });
    if (!conflict) return '';
    var cd = driverProfiles.find(function(d) { return d.id === conflict.drvId; });
    return '<div style="background:#FEE2E2;border:1px solid #FCA5A5;border-radius:7px;padding:8px 10px;margin-bottom:10px;font-size:11px;font-weight:700;color:#991B1B">'
      + '⚠️ Ce service est déjà attribué à <b>' + (cd ? cd.name : conflict.drvId) + '</b> cette semaine.</div>';
  }

  var defH = getDefaultHours(curSvc, weekIsHS) || curHrs || '';
  var isSemAll = true;

  var formHtml = '<div style="padding:16px 18px">'
    + '<div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">'
    + '<div style="width:38px;height:38px;border-radius:50%;background:' + (dp&&dp.color?dp.color:'var(--green-dark)') + ';display:flex;align-items:center;justify-content:center;font-weight:900;font-size:16px;color:#fff">' + (dp?dp.name[0]:'?') + '</div>'
    + '<div><div style="font-weight:900;font-size:15px">' + (dp?dp.name:drvId) + '</div>'
    + '<div style="font-size:11px;color:var(--text2)">' + weekKey + ' · S' + wn + ' · ' + mon.toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric'}) + '</div></div></div>'
    + '<div class="fg"><label>Saison</label>'
    + '<select id="esc-saison" onchange="refreshEditSuivi(\'' + drvId + '\',\'' + weekKey + '\')">'
    + '<option value="haute"' + (weekIsHS?' selected':'') + '>&#127774; Haute saison</option>'
    + '<option value="basse"' + (weekIsHS?'':' selected') + '>&#10052;&#65039; Basse saison</option>'
    + '</select></div>'
    + '<div class="fg"><label>Service</label>'
    + '<select id="esc-svc-global" onchange="refreshEditSuivi(\'' + drvId + '\',\'' + weekKey + '\')">' + svcOpts(curSvc) + '</select></div>'
    + conflictWarning(curSvc)
    + '<label style="display:flex;align-items:center;gap:10px;margin-bottom:14px;cursor:pointer;background:var(--bg3);border-radius:8px;padding:10px 12px;border:1px solid var(--border)">'
    + '<input type="checkbox" id="esc-allweek" checked style="width:18px;height:18px;accent-color:var(--green)" onchange="refreshEditSuivi(\'' + drvId + '\',\'' + weekKey + '\')">'
    + '<div><div style="font-weight:800;font-size:13px">Appliquer à toute la semaine</div>'
    + '<div style="font-size:11px;color:var(--text2)">Décochez pour personnaliser jour par jour</div></div></label>'
    + '<div class="fg"><label>Heures totales de la semaine</label>'
    + '<div style="display:flex;align-items:center;gap:8px">'
    + '<input type="text" id="esc-heures" value="' + (curHrs||defH) + '" placeholder="30:00" style="flex:1;padding:10px 12px;border:2px solid var(--border);border-radius:8px;font-size:15px;font-weight:800;font-family:\'DM Mono\',monospace">'
    + '<span style="font-size:11px;color:var(--text3);white-space:nowrap">Valeur théorique<br>' + (defH?'<b>'+defH+'</b>':'—') + '</span></div>'
    + '<div style="font-size:10px;color:var(--text3);margin-top:4px">Le nombre d\'heures théorique est pré-rempli selon le service et la saison.</div></div>'
    + '<button class="btn-primary" style="width:100%;margin-top:4px" onclick="saveSuiviCell(\'' + drvId + '\',\'' + weekKey + '\')">Enregistrer</button>'
    + '</div>';

  document.getElementById('line-chooser-body').innerHTML = formHtml;
  openModal('line-chooser-modal');
}

function refreshEditSuivi(drvId, weekKey) {
  var entry    = suiviServices.find(function(s) { return s.drvId===drvId && s.weekKey===weekKey; });
  var wParts   = weekKey.split('_');
  var yr       = parseInt(wParts[1]||2026);
  var wn       = parseInt((wParts[0]||'W1').replace('W',''));
  var jan4     = new Date(yr,0,4); var dow4=jan4.getDay()||7;
  var mon      = new Date(jan4); mon.setDate(jan4.getDate()-(dow4-1)+(wn-1)*7);
  var selSvc   = (document.getElementById('esc-svc-global')||{}).value || (entry?entry.service:'');
  var selSaison= (document.getElementById('esc-saison')||{}).value || (isHauteSaison(mon.toISOString().slice(0,10))?'haute':'basse');
  var isHS     = selSaison === 'haute';
  var defH     = getDefaultHours(selSvc, isHS) || '';

  // Conflit
  var body = document.getElementById('line-chooser-body');
  var conflict = (!selSvc||selSvc==='conge'||selSvc==='maladie') ? null
    : suiviServices.find(function(s){ return s.weekKey===weekKey&&s.drvId!==drvId&&s.service===selSvc; });
  var conflictEl = body ? body.querySelector('#esc-conflict') : null;
  if (!conflictEl && body) {
    var svcEl = document.getElementById('esc-svc-global');
    if (svcEl && svcEl.parentNode && svcEl.parentNode.parentNode) {
      var div = document.createElement('div'); div.id = 'esc-conflict';
      svcEl.parentNode.parentNode.insertBefore(div, svcEl.parentNode.nextSibling);
      conflictEl = div;
    }
  }
  if (conflictEl) {
    if (conflict) {
      var cd = driverProfiles.find(function(d){ return d.id===conflict.drvId; });
      conflictEl.innerHTML = '<div style="background:#FEE2E2;border:1px solid #FCA5A5;border-radius:7px;padding:8px 10px;margin-bottom:10px;font-size:11px;font-weight:700;color:#991B1B">⚠️ Ce service est déjà attribué à <b>' + (cd?cd.name:conflict.drvId) + '</b> cette semaine.</div>';
    } else { conflictEl.innerHTML = ''; }
  }

  // Heures par défaut
  var hEl = document.getElementById('esc-heures');
  if (hEl && defH && !hEl.dataset.userEdited) hEl.value = defH;
  if (hEl) hEl.addEventListener('input', function(){ hEl.dataset.userEdited = '1'; });

  // Zone jours par jour
  var allweek = document.getElementById('esc-allweek');
  var dayZone = body ? body.querySelector('#esc-days-zone') : null;
  if (allweek && !allweek.checked) {
    if (!dayZone && body) {
      var svcCodes = ((appConfig.lists||{}).services || ['A','B','C','D','E','A1','A2','A3','A*','B*','C*','D*','conge','maladie']);
      var daysDiv = document.createElement('div');
      daysDiv.id = 'esc-days-zone';
      daysDiv.style.cssText = 'background:#fff;border:1px solid var(--border);border-radius:8px;padding:10px 12px;margin-bottom:12px';
      daysDiv.innerHTML = '<div style="font-size:11px;font-weight:900;color:var(--text3);text-transform:uppercase;letter-spacing:1px;margin-bottom:8px">Service par jour</div>'
        + DAYS.map(function(d) {
            var opts = svcCodes.map(function(s) { var h=getDefaultHours(s,isHS); return '<option value="'+s+'" '+(s===selSvc?'selected':'')+'>'+s+(h&&s!=='conge'&&s!=='maladie'?' ('+h+')':'')+'</option>'; }).join('');
            return '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><span style="min-width:70px;font-size:12px;font-weight:800;color:var(--text2)">'+d+'</span><select id="esc-day-'+d+'" style="flex:1;font-size:12px;font-weight:700;padding:5px 8px;border:2px solid var(--border);border-radius:6px;font-family:\'Nunito\',sans-serif">'+opts+'</select></div>';
          }).join('');
      if (allweek.closest) allweek.closest('label').insertAdjacentElement('afterend', daysDiv);
    }
  } else if (dayZone) { dayZone.remove(); }
}

function saveSuiviCell(drvId, weekKey) {
  var svc     = (document.getElementById('esc-svc-global')||{}).value || '';
  var tot     = ((document.getElementById('esc-heures')||{}).value||'').trim();
  var allweek = document.getElementById('esc-allweek') ? document.getElementById('esc-allweek').checked : true;

  var days = {};
  if (!allweek) {
    DAYS.forEach(function(d) { var sel=document.getElementById('esc-day-'+d); days[d]=sel?sel.value:svc; });
  } else {
    DAYS.forEach(function(d) { days[d] = svc; });
  }

  var wParts = weekKey.split('_');
  var yr = parseInt(wParts[1]||2026); var wn = parseInt((wParts[0]||'W1').replace('W',''));
  var jan4 = new Date(yr,0,4); var dow4=jan4.getDay()||7;
  var mon  = new Date(jan4); mon.setDate(jan4.getDate()-(dow4-1)+(wn-1)*7);
  var isHS = isHauteSaison(mon.toISOString().slice(0,10));
  if (!tot) tot = getDefaultHours(svc, isHS) || '';

  var entry = {
    drvId:      drvId,
    weekKey:    weekKey,
    weekLabel:  'S'+wn+' · '+mon.toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit'}),
    service:    svc,
    days:       days,
    heures_tot: tot
  };
  var idx = suiviServices.findIndex(function(s) { return s.drvId===drvId && s.weekKey===weekKey; });
  if (idx >= 0) suiviServices[idx] = entry; else suiviServices.push(entry);
  sbSaveSuivi(entry);
  renderSuivi();
  closeModal('line-chooser-modal');
  toast('Service attribué : ' + drvId + ' → ' + svc + (allweek ? ' (semaine complète)' : ' (personnalisé)'), 'success');
}

// ── NOUVELLE SEMAINE ───────────────────────────────────────────────
function openNewSuiviWeek() {
  var wkOpts = '';
  for (var wo2 = -2; wo2 <= 20; wo2++) {
    var base2 = getWeekBase(wo2); var y2=isoWeekYear(base2); var wn2=isoWeekNumber(base2);
    var wkey2 = 'W'+wn2+'_'+y2;
    var sat2  = new Date(base2); sat2.setDate(base2.getDate()+5);
    var lbl2  = 'Semaine '+wn2+' &middot; '+('0'+base2.getDate()).slice(-2)+'/'+('0'+(base2.getMonth()+1)).slice(-2)+' &ndash; '+('0'+sat2.getDate()).slice(-2)+'/'+('0'+(sat2.getMonth()+1)).slice(-2)+'/'+y2;
    var done  = suiviServices.some(function(s){ return s.weekKey===wkey2; });
    wkOpts += '<option value="'+wkey2+'"'+(done?' style="color:var(--text3);"':'')+'>'+lbl2+(done?' (fait)':'')+'</option>';
  }
  var dp = sortDriversAlpha(driverProfiles.filter(function(d) {
    var ag=agents.find(function(a){return a.id===d.id;}); return !ag||ag.active!==false;
  }));
  var svcOpts = ['A','B','C','D','E','A1','A2','A3','A*','B*','C*','D*','conge','maladie'];
  var drvRows = dp.map(function(d) {
    var opts = svcOpts.map(function(s){return '<option value="'+s+'">'+s+'</option>';}).join('');
    return '<div class="form-row" style="margin-bottom:8px">'
      +'<div style="display:flex;align-items:center;gap:8px"><b style="font-size:12px">'+d.name.split('/')[0].trim()+'</b></div>'
      +'<select id="new-svc-'+d.id+'" style="font-size:13px;font-weight:700">'+opts+'</select>'
      +'<input type="text" id="new-tot-'+d.id+'" style="max-width:80px" placeholder="auto"></div>';
  }).join('');

  var body = document.getElementById('line-chooser-body');
  body.innerHTML = '<div style="padding:16px 20px">'
    +'<div style="font-weight:800;font-size:14px;margin-bottom:12px">Nouvelle semaine dans le suivi</div>'
    +'<div class="fg"><label>Semaine</label><select id="new-wk-sel" style="font-weight:700">'+wkOpts+'</select></div>'
    +'<div class="fsect" style="margin-top:12px">Attribution des services</div>'
    +drvRows
    +'<button class="btn-primary" style="width:100%;margin-top:12px" id="new-week-save-btn">Cr&#233;er la semaine</button>'
    +'</div>';

  document.getElementById('new-wk-sel').onchange = function() {
    var wkey = this.value; var pts=wkey.split('_'); var yr2=parseInt(pts[1]||2026); var wn2=parseInt((pts[0]||'W1').replace('W',''));
    var jan4=new Date(yr2,0,4); var dow4=jan4.getDay()||7;
    var mon2=new Date(jan4); mon2.setDate(jan4.getDate()-(dow4-1)+(wn2-1)*7);
    var hs=isHauteSaison(mon2.toISOString().slice(0,10));
    dp.forEach(function(d) {
      var sel=document.getElementById('new-svc-'+d.id);
      var tot=document.getElementById('new-tot-'+d.id);
      if (sel) sel.onchange=function(){ if(tot) tot.value=getDefaultHours(this.value,hs)||''; };
      if (sel&&tot&&!tot.value) tot.value=getDefaultHours(sel.value,hs)||'';
    });
  };
  document.getElementById('new-week-save-btn').onclick = function() { saveNewSuiviWeek(); };
  openModal('line-chooser-modal');
}

function saveNewSuiviWeek() {
  var wk = (document.getElementById('new-wk-sel')||{}).value||'';
  if (!wk) { toast('Sélectionnez une semaine','error'); return; }
  var dp = driverProfiles.filter(function(d) {
    var ag=agents.find(function(a){return a.id===d.id;}); return !ag||ag.active!==false;
  });
  dp.forEach(function(d) {
    var svc = (document.getElementById('new-svc-'+d.id)||{}).value||'A';
    var tot = (document.getElementById('new-tot-'+d.id)||{}).value||'';
    var ex = suiviServices.findIndex(function(s){return s.drvId===d.id&&s.weekKey===wk;});
    var entry = {drvId:d.id,weekKey:wk,weekLabel:wk,service:svc,heures_tot:tot};
    if (ex>=0) { suiviServices[ex].service=svc; suiviServices[ex].heures_tot=tot; sbSaveSuivi(suiviServices[ex]); }
    else { suiviServices.push(entry); sbSaveSuivi(entry); }
  });
  renderSuivi(); closeModal('line-chooser-modal');
  toast('Semaine '+wk+' créée', 'success');
}
