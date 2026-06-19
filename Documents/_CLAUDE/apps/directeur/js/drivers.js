// ── apps/directeur/js/drivers.js ─────────────────────────────────
// Liste des chauffeurs + fiche consultation chauffeur
// Dépend de : main.js (globals, openDrvModal, renderLeaves, renderSick, renderHours, etc.)
// ─────────────────────────────────────────────────────────────────

function renderDrivers() {
  var el = document.getElementById('chauffeurs-list'); if (!el) return;
  var showInactive = (document.getElementById('show-inactive')||{}).checked;
  var list = sortDriversAlpha(showInactive ? driverProfiles : driverProfiles.filter(function(dp) {
    var ag = agents.find(function(a) { return a.id === dp.id; });
    return !ag || ag.active !== false;
  }));

  el.innerHTML = '<div style="display:flex;gap:10px;margin-bottom:14px;flex-wrap:wrap">'
    + '<button class="btn-primary" onclick="openNewAgentModal()">+ Nouvel agent</button>'
    + '<label style="display:flex;align-items:center;gap:7px;font-weight:700;font-size:13px;cursor:pointer">'
    + '<input type="checkbox" id="show-inactive" onchange="renderDrivers()" style="accent-color:var(--green)">'
    + 'Afficher les anciens agents</label></div>'
    + list.map(function(dp) {
      var ag      = agents.find(function(a) { return a.id === dp.id; });
      var active  = !ag || ag.active !== false;
      var fcoD    = dp.fco ? daysUntil(dp.fco) : null;
      var avg     = driverAvg12(dp);
      var rem     = driverLeavesRemaining(dp);
      var deficit = avg > 0 ? Math.max(0, dp.heures_contrat - parseFloat(avg)).toFixed(1) : null;
      var drv     = PLANNING.find(function(p) { return p.id === dp.id; });

      return '<div class="drv-card" style="' + (!active ? 'opacity:.55' : '') + '">'
        + '<div class="drv-av" style="background:' + ((drv||{}).color||'#9CA3AF') + '">' + dp.name[0] + '</div>'
        + '<div style="flex:1" onclick="openDrvFiche(\'' + dp.id + '\')">'
        + '<div class="drv-name">' + dp.name + ' ' + (!active ? '<span class="tag grey" style="font-size:9px">Ancien</span>' : '') + '</div>'
        + '<div class="drv-role">' + dp.contrat + ' · Permis ' + dp.permis + ' · <b>' + dp.heures_contrat + 'h/sem</b></div>'
        + '<div class="drv-badges">'
        + (fcoD !== null ? daysUntilTag(fcoD) + '<span style="font-size:10px;color:var(--text3)"> FCO</span>' : '')
        + '<span class="tag ' + (rem <= 5 ? 'err' : rem <= 10 ? 'warn' : 'ok') + '">' + rem + 'j congés</span>'
        + (avg > 0 ? '<span class="tag ' + (deficit > 3 ? 'warn' : 'ok') + '">Moy. ' + avg + 'h' + (deficit > 0 ? ' (−' + deficit + 'h)' : '') + '</span>' : '')
        + ((dp.sick_periods||[]).some(function(s) { return new Date(s.from) <= new Date() && new Date(s.to) >= new Date(); }) ? '<span class="tag err">Arrêt maladie</span>' : '')
        + '</div></div>'
        + '<div style="display:flex;flex-direction:column;gap:5px">'
        + '<button class="btn-sm grn" onclick="openDrvFiche(\'' + dp.id + '\')">Voir fiche</button>'
        + (active
          ? '<button class="btn-sm red" style="font-size:10px" onclick="toggleAgentActive(\'' + dp.id + '\',false)">Désactiver</button>'
          : '<button class="btn-sm grn" style="font-size:10px" onclick="toggleAgentActive(\'' + dp.id + '\',true)">Réactiver</button>')
        + '</div></div>';
    }).join('');
}

function toggleAgentActive(id, val) {
  var ag = agents.find(function(a) { return a.id === id; });
  if (!ag) { ag = { id:id, name:id, active:val }; agents.push(ag); }
  else ag.active = val;
  sbSaveDriverAccount(ag.id, driverAccounts[ag.id] || { pwd:'driver', active:ag.active });
  renderDrivers();
  toast('Agent ' + (val ? 'réactivé' : 'désactivé'), 'info');
}

function openNewAgentModal() {
  var name = prompt('Prénom/Nom du nouvel agent');
  if (!name) return;
  var id = 'agent_' + Date.now();
  agents.push({ id:id, name:name, active:true });
  driverProfiles.push({
    id:id, name:name, contrat:'CDI', permis:'D', fimo:'', fco:'',
    heures_contrat:35, semaines:[], leaves:[], sick_periods:[], leaves_total: appConfig.leaves_default || 30
  });
  sbSaveDrvProfile(driverProfiles[driverProfiles.length - 1]);
  renderDrivers();
  toast('Agent "' + name + '" ajouté', 'success');
}

// ── FICHE CHAUFFEUR (consultation) ───────────────────────────────
function openDrvFiche(did) {
  editDrvId = did;
  var dp  = driverProfiles.find(function(x) { return x.id === did; }) || {};
  var avg = driverAvg12(dp);
  var rem = driverLeavesRemaining(dp);
  var fcoD = dp.fco ? daysUntil(dp.fco) : null;
  document.getElementById('dm-title').textContent = 'Fiche : ' + dp.name;
  document.getElementById('dm-sub').textContent   = dp.contrat + ' · ' + dp.heures_contrat + 'h/sem';

  document.getElementById('drv-modal-body').innerHTML =
    '<button class="fiche-edit-btn" onclick="switchToEditMode(\'' + did + '\')">&#x270F;&#xFE0F; Modifier la fiche</button>'

    + '<div class="fiche-view">'
    + '<div class="fiche-field"><div class="fiche-label">Nom/Prénom</div><div class="fiche-value">' + dp.name + '</div></div>'
    + '<div class="fiche-field"><div class="fiche-label">Type de contrat</div><div class="fiche-value">' + dp.contrat + '</div></div>'
    + '<div class="fiche-field"><div class="fiche-label">Heures contractuelles</div><div class="fiche-value">' + dp.heures_contrat + 'h/semaine</div></div>'
    + '<div class="fiche-field"><div class="fiche-label">Type de permis</div><div class="fiche-value">Permis ' + dp.permis + '</div></div>'
    + (dp.permis === 'D' ? '<div class="fiche-field">'
      + '<div class="fiche-label">Carte conducteur<br><span style="font-size:9px;color:var(--text3)">Vidange ≤28j</span></div>'
      + '<div class="fiche-value">'
      + '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">'
      + '<span>Dernière : ' + (dp.card_last_dump ? fmtISO(dp.card_last_dump) : '—') + '</span>'
      + (dp.card_last_dump ? daysUntilTag(daysUntil(cardDumpNext(dp.card_last_dump))) : '<span class="tag warn">À renseigner</span>')
      + '<span style="font-size:11px;color:var(--text3)">Prochaine : ' + (dp.card_last_dump ? fmtISO(cardDumpNext(dp.card_last_dump)) : '—') + '</span>'
      + '</div>'
      + '<div style="display:flex;gap:6px;margin-top:6px;align-items:center">'
      + '<input type="date" id="card-dump-' + dp.id + '" value="' + (dp.card_last_dump || '') + '" style="padding:4px 8px;border:2px solid var(--border);border-radius:6px;font-size:12px">'
      + '<button class="btn-sm grn" onclick="saveCardDump(\'' + dp.id + '\')">&#x1F4BE; Enregistrer</button>'
      + '</div></div></div>' : '')
    + '<div class="fiche-field">'
    + '<div class="fiche-label">Note</div>'
    + '<div class="fiche-value">'
    + '<textarea id="note-' + dp.id + '" style="width:100%;padding:6px;border:2px solid var(--border);border-radius:6px;font-size:12px;min-height:60px;font-family:Nunito,sans-serif" placeholder="Note libre...">' + (dp.note || '') + '</textarea>'
    + '<button class="btn-sm grn" onclick="saveNote(\'' + dp.id + '\')" style="margin-top:4px">&#x1F4BE; Enregistrer la note</button>'
    + '</div></div>'
    + '<div class="fiche-field"><div class="fiche-label">FIMO</div><div class="fiche-value">' + (dp.fimo || 'Non renseigné') + '</div></div>'
    + '<div class="fiche-field"><div class="fiche-label">FCO (expiration)</div><div class="fiche-value">' + (dp.fco || 'Non renseigné') + ' ' + (fcoD !== null ? daysUntilTag(fcoD) : '') + '</div></div>'
    + '<div class="fiche-field"><div class="fiche-label">Congés restants</div>'
    + '<div class="fiche-value"><span class="tag ' + (rem <= 5 ? 'err' : rem <= 10 ? 'warn' : 'ok') + '">' + rem + 'j / ' + (dp.leaves_total || 30) + 'j</span></div></div>'
    + '<div class="fiche-field"><div class="fiche-label">Moy. 12 semaines</div>'
    + '<div class="fiche-value" style="color:var(--green);font-weight:900">' + avg + 'h/sem (contrat ' + dp.heures_contrat + 'h)</div></div>'
    + '</div>'

    + '<hr class="divider">'
    + '<div class="fsect">Congés – <span style="color:var(--green)">' + rem + 'j restants</span></div>'
    + '<div class="form-row" style="margin-bottom:8px">'
    + '<div class="fg"><label>Du</label><input type="date" id="dm-lf"></div>'
    + '<div class="fg"><label>Au (inclus)</label><input type="date" id="dm-lt"></div>'
    + '</div>'
    + '<button class="btn-sm grn" style="margin-bottom:10px" onclick="addLeave(\'' + did + '\')">+ Ajouter congé</button>'
    + '<div id="dm-leaves">' + renderLeaves(dp) + '</div>'

    + '<hr class="divider">'
    + '<div class="fsect">Arrêts maladie</div>'
    + '<div class="form-row" style="margin-bottom:8px">'
    + '<div class="fg"><label>Du</label><input type="date" id="dm-sf"></div>'
    + '<div class="fg"><label>Au</label><input type="date" id="dm-st"></div>'
    + '</div>'
    + '<button class="btn-sm orange" style="margin-bottom:10px" onclick="addSick(\'' + did + '\')">+ Ajouter arrêt maladie</button>'
    + '<div id="dm-sick">' + renderSick(dp) + '</div>'

    + '<hr class="divider">'
    + '<div class="fsect">Heures travaillées – Moy. 12 sem : <span style="color:var(--green)">' + avg + 'h</span></div>'
    + '<div class="form-row" style="margin-bottom:8px">'
    + '<div class="fg"><label>Semaine</label><input type="week" id="dm-hw"></div>'
    + '<div class="fg"><label>Heures</label><input type="number" id="dm-hh" step="0.25" min="0" max="60" placeholder="ex: 29.5"></div>'
    + '</div>'
    + '<button class="btn-sm blu" style="margin-bottom:10px" onclick="addWeekHours(\'' + did + '\')">+ Ajouter semaine</button>'
    + '<button class="btn-danger" style="font-size:10px;margin-left:6px;margin-bottom:10px" onclick="purgeHours(\'' + did + '\')">&#x1F5D1; Purger &gt; 3 ans</button>'
    + '<div id="dm-hours">' + renderHours(dp) + '</div>';

  openModal('drv-modal');
}

function switchToEditMode(did) {
  openDrvModal(did);
}

function saveCardDump(drvId) {
  var dp = driverProfiles.find(function(x) { return x.id === drvId; }); if (!dp) return;
  var val = (document.getElementById('card-dump-' + drvId) || {}).value;
  if (!val) { toast('Date requise', 'error'); return; }
  dp.card_last_dump = val;
  sbSaveDrvProfile(dp); openDrvFiche(drvId);
  toast('Vidange carte conducteur enregistrée ✓', 'success');
}

function saveNote(drvId) {
  var dp = driverProfiles.find(function(x) { return x.id === drvId; }); if (!dp) return;
  var val = (document.getElementById('note-' + drvId) || {}).value || '';
  dp.note = val; sbSaveDrvProfile(dp);
  toast('Note enregistrée ✓', 'success');
}
