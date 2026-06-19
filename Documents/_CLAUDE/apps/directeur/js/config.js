// ── apps/directeur/js/config.js ───────────────────────────────────
// Configuration : import plannings, comptes, horaires, listes, modèles
// Dépend de : main.js, suivi.js (getDefaultHours), excel-import.js (createServiceVersion, renderServiceModelsConfig)
// ─────────────────────────────────────────────────────────────────

function renderConfig() {
  var el = document.getElementById('config-content'); if (!el) return;
  var weeks = [];
  for (var i = -1; i < 8; i++) {
    var base = getWeekBase(0); base.setDate(base.getDate() + i*7);
    var end  = new Date(base); end.setDate(end.getDate() + 5);
    var wnum = Math.ceil(((base - new Date(base.getFullYear(),0,1))/(86400000)+1)/7);
    var key  = 'W'+wnum+'_'+base.getFullYear();
    var imp  = (appConfig.weekImports||{})[key];
    weeks.push({ key:key, label:'Sem. '+wnum+' · '+base.toLocaleDateString('fr-FR',{day:'2-digit',month:'long'})+' – '+end.toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric'}), imported:imp });
  }

  el.innerHTML =
    '<div class="ptabs">'
    + '<div class="ptab active" onclick="cfgTab(\'import\',this)">Import plannings</div>'
    + '<div class="ptab" onclick="cfgTab(\'comptes\',this)">Comptes</div>'
    + '<div class="ptab" onclick="cfgTab(\'horaires\',this)">Horaires</div>'
    + '<div class="ptab" onclick="cfgTab(\'listes\',this)">Listes</div>'
    + '<div class="ptab" onclick="cfgTab(\'services\',this)">Modèles services</div>'
    + '<div class="ptab" onclick="cfgTab(\'demand\',this)">Arrêts TAD</div>'
    + '<div class="ptab" onclick="cfgTab(\'fleet\',this)">Flotte</div>'
    + '<div class="ptab" onclick="cfgTab(\'general\',this)">Général</div>'
    + '</div>'

    + '<div id="cfg-comptes" style="display:none">' + renderComptesConfig() + '</div>'
    + '<div id="cfg-horaires" style="display:none">' + renderHorairesConfig() + '</div>'
    + '<div id="cfg-services" style="display:none">' + (typeof renderServiceModelsConfig === 'function' ? renderServiceModelsConfig() : '') + '</div>'
    + '<div id="cfg-listes" style="display:none">' + renderListesConfig() + '</div>'

    // Import plannings
    + '<div id="cfg-import">'
    + '<div style="font-weight:800;font-size:13px;margin-bottom:12px">Import des plannings Excel par semaine</div>'
    + weeks.map(function(w) {
        return '<div class="iw-row">'
          + '<div class="iw-check ' + (w.imported?'done':'') + '">' + (w.imported?'✓':'') + '</div>'
          + '<div style="flex:1"><div style="font-weight:800">' + w.label + '</div>'
          + '<div style="font-size:11px;color:var(--text3)">' + (w.imported ? 'Importé le ' + new Date(w.imported.importedAt).toLocaleDateString('fr-FR') : 'Non importé') + '</div></div>'
          + '<button class="btn-sm ' + (w.imported?'grey':'grn') + '" onclick="importWeek(\'' + w.key + '\',\'' + w.label + '\')">'
          + (w.imported ? '🔄 Réimporter' : '📁 Importer') + '</button></div>';
      }).join('')
    + '<div style="margin-top:10px;font-size:12px;color:var(--text3);font-weight:600">💡 En production : lecture directe des fichiers SERVICE_A_.xlsx etc.</div>'
    + '</div>'

    // Arrêts à la demande
    + '<div id="cfg-demand" style="display:none">'
    + '<div style="font-weight:800;font-size:13px;margin-bottom:12px">Arrêts à la demande sur lignes régulières</div>'
    + ['L2','L3','L4'].map(function(line) {
        var lineStops = demandStops.filter(function(ds) { return ds.line === line; });
        return '<div style="background:#fff;border:1px solid var(--border);border-radius:var(--r);padding:12px;margin-bottom:10px;box-shadow:var(--shadow)">'
          + '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">'
          + '<span style="width:24px;height:24px;border-radius:6px;background:' + lineColor(line) + ';display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:900;color:#fff">' + line + '</span>'
          + '<b style="font-size:14px">Ligne ' + line + '</b></div>'
          + lineStops.map(function(ds) {
              return '<div style="display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid var(--border)">'
                + '<div style="flex:1;font-weight:700">' + ds.name + '</div>'
                + '<label class="toggle-sw"><input type="checkbox" ' + (ds.active?'checked':'') + ' onchange="demandStops.find(function(x){return x.id===\'' + ds.id + '\';}).active=this.checked;sbSaveDemandStop(demandStops.find(function(x){return x.id===\'' + ds.id + '\';}))"><span class="toggle-sl"></span></label>'
                + '<button class="btn-sm red" onclick="demandStops=demandStops.filter(function(x){return x.id!==\'' + ds.id + '\';});sbDeleteDemandStop(\'' + ds.id + '\');renderConfig()">✕</button></div>';
            }).join('')
          + '<div style="display:flex;gap:8px;margin-top:10px">'
          + '<input type="text" id="new-stop-' + line + '" placeholder="Nom de l\'arrêt" style="flex:1;padding:7px 10px;border:2px solid var(--border);border-radius:var(--r2);font-family:\'Nunito\',sans-serif;font-weight:600;outline:none">'
          + '<button class="btn-sm grn" onclick="addDemandStop(\'' + line + '\')">+ Ajouter</button>'
          + '</div></div>';
      }).join('')
    + '</div>'

    // Flotte
    + '<div id="cfg-fleet" style="display:none">'
    + '<div style="font-weight:800;font-size:13px;margin-bottom:12px">Flotte de véhicules</div>'
    + vehicles.map(function(v) {
        return '<div style="display:flex;align-items:center;gap:10px;padding:9px 12px;background:#fff;border:1px solid var(--border);border-radius:var(--r2);margin-bottom:6px;box-shadow:var(--shadow)">'
          + '<div class="v-plate" style="font-size:12px">' + v.plate + '</div>'
          + '<div style="flex:1;font-size:12px;font-weight:600">' + v.model + '</div>'
          + '<span class="tag ' + (v.available?'ok':'err') + '">' + (v.available?'Dispo':'Indispo') + '</span>'
          + '<button class="btn-sm blu" onclick="openVehModal(\'' + v.id + '\')">Modifier</button></div>';
      }).join('')
    + '<button class="btn-primary" style="margin-top:8px" onclick="addNewVehicle()">+ Ajouter</button>'
    + '</div>'

    // Général
    + '<div id="cfg-general" style="display:none">'
    + '<div style="background:#fff;border:1px solid var(--border);border-radius:var(--r);padding:16px;box-shadow:var(--shadow)">'
    + '<div class="fg"><label>Jours de congé annuels (défaut)</label>'
    + '<input type="number" id="cfg-leaves" value="' + (appConfig.leaves_default||30) + '" style="max-width:120px"></div>'
    + '<button class="btn-primary" onclick="saveConfig()">Enregistrer</button>'
    + '</div></div>';
}

// ── ONGLETS CONFIG ────────────────────────────────────────────────
function cfgTab(tab, el) {
  ['cfg-import','cfg-comptes','cfg-horaires','cfg-services','cfg-listes','cfg-demand','cfg-fleet','cfg-general'].forEach(function(id) {
    var e = document.getElementById(id); if (e) e.style.display = (id === 'cfg-' + tab) ? 'block' : 'none';
  });
  if (el && el.closest) {
    el.closest('.ptabs').querySelectorAll('.ptab').forEach(function(t) { t.classList.toggle('active', t === el); });
  }
}

// ── COMPTES ───────────────────────────────────────────────────────
function renderComptesConfig() {
  var drvs   = sortDriversAlpha(driverProfiles);
  var dirPwd = appConfig.dirPwd || 'admin';
  return '<div style="padding:4px 0">'
    + '<div style="background:#fff;border:1px solid var(--border);border-radius:var(--r);padding:14px 16px;margin-bottom:14px;box-shadow:var(--shadow)">'
    + '<div style="font-weight:900;font-size:13px;margin-bottom:10px">🔑 Compte Directeur</div>'
    + '<div class="fg"><label>Mot de passe directeur</label>'
    + '<div style="display:flex;gap:8px">'
    + '<input type="password" id="dir-pwd-input" value="' + dirPwd + '" style="flex:1;padding:9px 12px;border:2px solid var(--border);border-radius:8px;font-size:14px;font-weight:700">'
    + '<button class="btn-sm" onclick="togglePwdVisi(\'dir-pwd-input\')">👁</button>'
    + '</div></div>'
    + '<button class="btn-sm grn" onclick="saveDirPwd()">Enregistrer</button>'
    + '</div>'
    + '<div style="background:#fff;border:1px solid var(--border);border-radius:var(--r);padding:14px 16px;box-shadow:var(--shadow)">'
    + '<div style="font-weight:900;font-size:13px;margin-bottom:10px">👥 Comptes Chauffeurs</div>'
    + '<table class="tbl" style="width:100%"><thead><tr><th>Chauffeur</th><th>Mot de passe</th><th>Statut</th><th></th></tr></thead>'
    + '<tbody>' + drvs.map(function(dp) {
        var acc = driverAccounts[dp.id] || { pwd:'driver', active:true };
        return '<tr><td><b>' + dp.name + '</b></td>'
          + '<td><div style="display:flex;gap:6px;align-items:center">'
          + '<input type="password" id="pwd-' + dp.id + '" value="' + acc.pwd + '" style="width:120px;padding:5px 8px;border:1.5px solid var(--border);border-radius:6px;font-size:13px;font-weight:700">'
          + '<button class="btn-sm" onclick="togglePwdVisi(\'pwd-' + dp.id + '\')" style="padding:4px 7px">👁</button>'
          + '</div></td>'
          + '<td><span class="tag ' + (acc.active?'ok':'err') + '">' + (acc.active?'Actif':'Désactivé') + '</span></td>'
          + '<td style="display:flex;gap:5px">'
          + '<button class="btn-sm grn" onclick="saveDrvPwd(\'' + dp.id + '\')">✓</button>'
          + '<button class="btn-sm ' + (acc.active?'err':'ok') + '" onclick="toggleDrvAccount(\'' + dp.id + '\')">' + (acc.active?'Désactiver':'Activer') + '</button></td></tr>';
      }).join('') + '</tbody></table>'
    + '<div style="margin-top:10px;font-size:11px;color:var(--text3)">Mot de passe par défaut : <b>driver</b></div>'
    + '</div></div>';
}

function togglePwdVisi(inputId) {
  var el = document.getElementById(inputId);
  if (el) el.type = el.type === 'password' ? 'text' : 'password';
}

function saveDirPwd() {
  var pwd = (document.getElementById('dir-pwd-input')||{}).value.trim();
  if (!pwd) { toast('Mot de passe vide', 'warn'); return; }
  appConfig.dirPwd = pwd; sbSaveConfig();
  toast('Mot de passe directeur mis à jour ✓', 'success');
}

// ── HORAIRES ──────────────────────────────────────────────────────
function renderHorairesConfig() {
  var lineOpts = Object.keys(REGULAR_LINES||{}).concat(Object.keys(TAD||{}))
    .map(function(id) { return '<option value="'+id+'">'+id+'</option>'; }).join('');

  return '<div style="padding:4px 0">'

    + '<div style="background:#fff;border:1px solid var(--border);border-radius:var(--r);padding:14px 16px;margin-bottom:12px;box-shadow:var(--shadow)">'
    + '<div style="font-weight:900;font-size:13px;margin-bottom:4px">🌐 Depuis le site internet</div>'
    + '<div style="font-size:12px;color:var(--text2);margin-bottom:10px;line-height:1.5">Les horaires officiels sont publiés sur <b>abalanina.corsica</b>. Ouvrez le site, téléchargez les fichiers PDF/Excel des horaires, puis importez-les ci-dessous.</div>'
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">'
    + '<button class="btn-sm grn" onclick="window.open(\'https://abalanina.corsica\',\'_blank\')">↗ Ouvrir abalanina.corsica</button>'
    + '<button class="btn-sm" onclick="scrapeAbalanina()">🔄 Aspirer les horaires du site</button>'
    + '</div>'
    + '<div id="hor-scrape-status" style="margin-bottom:10px"></div>'
    + '</div>'

    + '<div style="background:#fff;border:1px solid var(--border);border-radius:var(--r);padding:14px 16px;box-shadow:var(--shadow)">'
    + '<div style="font-weight:900;font-size:13px;margin-bottom:4px">📂 Importer un fichier Excel</div>'
    + '<div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:8px;padding:10px 12px;margin-bottom:12px;font-size:11px;color:#1E40AF;line-height:1.6">'
    + '<b>📋 Structure attendue :</b> une feuille par ligne (L1, L2, L3…), colonnes Arrêt · R1 · R2… · Type · Jours · TAD<br>'
    + '<a href="#" onclick="downloadHorairesTemplate();return false" style="color:#1E40AF;font-weight:800">⬇️ Télécharger le modèle Excel</a>'
    + '</div>'
    + '<div class="fg"><label>Ligne à mettre à jour</label><select id="hor-ligne" style="margin-bottom:8px">' + lineOpts + '</select></div>'
    + '<div class="fg"><label>Saison</label><select id="hor-saison"><option value="haute">🌞 Haute saison</option><option value="basse">❄️ Basse saison</option></select></div>'
    + '<div class="fg"><label>Fichier Excel (.xlsx)</label>'
    + '<input type="file" id="hor-file" accept=".xlsx,.xls,.csv" style="width:100%;padding:8px;border:2px dashed var(--border);border-radius:8px;font-size:12px;cursor:pointer;background:var(--bg3)" onchange="previewHorairesFile(this)"></div>'
    + '<div id="hor-preview" style="margin-bottom:10px"></div>'
    + '<button class="btn-primary" style="width:100%" onclick="saveHoraires()">💾 Mettre à jour les horaires</button>'
    + '</div></div>';
}

function previewHorairesFile(input) {
  var file = input.files[0];
  var preview = document.getElementById('hor-preview');
  if (!file) return;
  if (preview) preview.innerHTML = '<span style="color:var(--text3)">Lecture...</span>';
  window._horairesData = null;
  var reader = new FileReader();
  reader.onload = function(e) {
    try {
      var data = new Uint8Array(e.target.result);
      var wb   = XLSX.read(data, { type:'array' });
      window._horairesWb = wb;
      if (preview) preview.innerHTML = '<div style="background:#DCFCE7;border:1px solid #86EFAC;border-radius:6px;padding:7px 10px;font-weight:700;color:#166534">✅ Fichier chargé : ' + wb.SheetNames.length + ' feuille(s) — ' + wb.SheetNames.join(', ') + '</div>';
    } catch(err) {
      if (preview) preview.innerHTML = '<div style="background:#FEE2E2;border:1px solid #FCA5A5;border-radius:6px;padding:7px 10px;font-weight:700;color:#991B1B">❌ ' + err.message + '</div>';
    }
  };
  reader.readAsArrayBuffer(file);
}

async function saveHoraires() {
  if (!window._horairesWb) { toast('Importez d\'abord un fichier Excel', 'warn'); return; }
  var ligne  = (document.getElementById('hor-ligne')||{}).value;
  var saison = (document.getElementById('hor-saison')||{}).value;
  var wb     = window._horairesWb;
  var sheetName = wb.SheetNames.find(function(n){ return n.toUpperCase()===ligne.toUpperCase(); }) || wb.SheetNames[0];
  var ws   = wb.Sheets[sheetName];
  var rows = XLSX.utils.sheet_to_json(ws, { defval:'' });
  if (!rows.length) { toast('Feuille vide ou introuvable', 'warn'); return; }

  var colNames = Object.keys(rows[0]).filter(function(k){ return /^R\d+$/i.test(k); });
  var rots = [];
  colNames.forEach(function(col) {
    rows.forEach(function(row) {
      function get(keys) { for (var k in row) { if (keys.some(function(key){ return k.toLowerCase()===key.toLowerCase(); })) return String(row[k]||'').trim(); } return ''; }
      var t = String(row[col]||'').trim();
      if (!t || t==='ND' || t==='—' || t==='-') return;
      var jours = get(['Jours','Days']).split(',').map(function(j){ return j.trim(); }).filter(Boolean);
      if (!jours.length) jours = ['Lundi','Mardi','Mercredi','Jeudi','Vendredi'];
      rots.push({ t:t, arr:'', dep:get(['Arrêt','Arret','Stop','Départ','dep']), dest:'', ln:ligne, type:get(['Type'])||'regular', tad:get(['TAD'])||'', days:jours });
    });
  });

  var today = new Date();
  var validFrom = today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0')+'-'+String(today.getDate()).padStart(2,'0');
  await createServiceVersion(ligne, saison, validFrom, { label:'Ligne '+ligne+' – MAJ horaires', heures_hebdo:'', days:['Lundi','Mardi','Mercredi','Jeudi','Vendredi'], prise:{}, fin:{}, rots:rots });
  toast('✅ Horaires de '+ligne+' mis à jour ('+rots.length+' rotations)', 'success');
  window._horairesWb = null;
  renderConfig(); cfgTab('horaires', document.querySelector('.ptab'));
}

function downloadHorairesTemplate() {
  if (!window.XLSX) { toast('XLSX non disponible', 'error'); return; }
  var wb = XLSX.utils.book_new();
  var ws = XLSX.utils.aoa_to_sheet([
    ['Arrêt','R1','R2','R3','Type','Jours','TAD'],
    ['Gare routière IR','07:30','09:10','11:06','regular','Lundi,Mardi,Mercredi,Jeudi,Vendredi','Non'],
    ['Palazzi','07:34','09:14','11:10','regular','Lundi,Mardi,Mercredi,Jeudi,Vendredi','Non'],
    ['Occiglioni','07:43','09:23','11:19','regular','Lundi,Mardi,Mercredi,Jeudi,Vendredi','Oui'],
  ]);
  XLSX.utils.book_append_sheet(wb, ws, 'L3');
  XLSX.writeFile(wb, 'modele-horaires-abalanina.xlsx');
  toast('Modèle téléchargé ✓', 'success');
}

// ── ASPIRATION SITE ───────────────────────────────────────────────
async function scrapeAbalanina() {
  var statusEl = document.getElementById('hor-scrape-status');
  if (statusEl) statusEl.innerHTML = '<span style="color:var(--text3)">⏳ Connexion au site...</span>';
  var proxies = ['https://api.allorigins.win/raw?url=', 'https://corsproxy.io/?'];
  var html = null;
  for (var pi = 0; pi < proxies.length; pi++) {
    try {
      var resp = await fetch(proxies[pi] + encodeURIComponent('https://abalanina.corsica/horaires'), { signal: AbortSignal.timeout(8000) });
      if (resp.ok) { html = await resp.text(); break; }
    } catch(e) { /* try next proxy */ }
  }
  if (!html) {
    if (statusEl) statusEl.innerHTML = '<div style="background:#FEF3C7;border:1px solid #FCD34D;border-radius:8px;padding:10px 12px;font-size:12px;color:#92400E;font-weight:700;line-height:1.5">⚠️ Le site bloque l\'accès automatique.<br><b>Solution :</b> Ouvrez le site manuellement et collez le HTML ci-dessous.<br><textarea id="hor-paste-html" rows="6" placeholder="Coller le code source ici..." style="width:100%;margin-top:8px;font-size:10px;font-family:monospace;border:2px solid var(--border);border-radius:6px;padding:6px;resize:vertical"></textarea><button class="btn-sm grn" style="margin-top:6px;width:100%" onclick="parseScrapedHTML()">Analyser le HTML collé</button></div>';
    return;
  }
  parseScrapedHTML(html);
}

function parseScrapedHTML(html) {
  var statusEl = document.getElementById('hor-scrape-status');
  if (!html) { var textarea = document.getElementById('hor-paste-html'); html = textarea ? textarea.value.trim() : ''; }
  if (!html) { toast('Collez d\'abord le HTML du site', 'warn'); return; }
  try {
    var parser = new DOMParser();
    var doc    = parser.parseFromString(html, 'text/html');
    var tables = doc.querySelectorAll('table');
    var stops  = {}; var count = 0;
    tables.forEach(function(table) {
      var rows = table.querySelectorAll('tr'); if (rows.length < 3) return;
      var title = ''; var prev = table.previousElementSibling;
      while (prev && !title) { title = prev.textContent.trim(); prev = prev.previousElementSibling; }
      var lineData = [];
      rows.forEach(function(row) { var cells = Array.from(row.querySelectorAll('td,th')).map(function(c){ return c.textContent.trim(); }); if (cells.length > 1) lineData.push(cells); });
      if (lineData.length > 1) { stops[title || ('Table '+(count+1))] = lineData; count++; }
    });
    window._scrapedHoraires = stops;
    if (statusEl) statusEl.innerHTML = '<div style="background:#DCFCE7;border:1px solid #86EFAC;border-radius:8px;padding:10px 12px;font-size:12px;color:#166534">✅ ' + count + ' tableau(x) d\'horaires extrait(s)<br><div style="font-size:11px;margin-top:4px">'+Object.keys(stops).slice(0,5).join(' · ')+(Object.keys(stops).length>5?'...':'')+'</div><button class="btn-sm grn" style="margin-top:8px" onclick="exportScrapedToSupabase()">💾 Enregistrer dans Supabase</button></div>';
    toast('✅ '+count+' tableau(x) extrait(s)', 'success');
  } catch(e) {
    if (statusEl) statusEl.innerHTML = '<div style="background:#FEE2E2;border:1px solid #FCA5A5;border-radius:6px;padding:8px 10px;font-weight:700;color:#991B1B">❌ '+e.message+'</div>';
  }
}

async function exportScrapedToSupabase() {
  if (!window._scrapedHoraires || !Object.keys(window._scrapedHoraires).length) { toast('Aucune donnée à exporter', 'warn'); return; }
  await SB.setConfig('scrapedHoraires', window._scrapedHoraires);
  toast('✅ Horaires enregistrés dans Supabase', 'success');
}

// ── ARRÊTS À LA DEMANDE ───────────────────────────────────────────
function addDemandStop(line) {
  var input = document.getElementById('new-stop-' + line);
  var name  = (input||{}).value.trim();
  if (!name) return;
  demandStops.push({ id:'ds'+Date.now(), line:line, name:name, active:false });
  sbSaveDemandStop(demandStops[demandStops.length-1]);
  renderConfig();
  toast('Arrêt "' + name + '" ajouté à ' + line, 'success');
}

// ── LISTES PARAMÉTRABLES ──────────────────────────────────────────
function renderListesConfig() {
  var lists = (appConfig.lists || {});
  var defs  = {
    contrats: { label:'Types de contrat',       hint:'CDI, CDD, Intérim…' },
    permis:   { label:'Types de permis',         hint:'B, C, D, DE…' },
    doc_cats: { label:'Catégories de documents', hint:'CCN, RH, Véhicules…' },
    services: { label:'Codes de service',        hint:'A, B, C, D, conge…' },
  };
  var html = '<div style="padding:4px 0">';
  Object.keys(defs).forEach(function(key) {
    var d    = defs[key];
    var vals = lists[key] || [];
    html += '<div style="background:#fff;border:1px solid var(--border);border-radius:var(--r);margin-bottom:12px;overflow:hidden">'
      + '<div style="background:var(--bg3);padding:10px 14px;display:flex;align-items:center;gap:8px;border-bottom:1px solid var(--border)">'
      + '<b style="font-size:13px;flex:1">' + d.label + '</b>'
      + '<span style="font-size:10px;color:var(--text3)">' + vals.length + ' entrée' + (vals.length>1?'s':'') + '</span></div>'
      + '<div style="padding:12px 14px">'
      + '<div id="list-items-' + key + '" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">'
      + vals.map(function(v, i) {
          return '<span style="display:inline-flex;align-items:center;gap:4px;background:var(--bg3);border:1px solid var(--border);border-radius:6px;padding:4px 10px;font-size:12px;font-weight:700">'
            + v + '<button onclick="removeListItem(\'' + key + '\',' + i + ')" style="background:none;border:none;cursor:pointer;color:var(--text3);font-size:14px;line-height:1;padding:0 2px">×</button></span>';
        }).join('')
      + '</div>'
      + '<div style="display:flex;gap:6px">'
      + '<input type="text" id="new-list-' + key + '" placeholder="' + d.hint + '" style="flex:1;padding:8px 10px;border:2px solid var(--border);border-radius:8px;font-size:13px;font-family:\'Nunito\',sans-serif" onkeydown="if(event.key===\'Enter\')addListItem(\'' + key + '\')">'
      + '<button class="btn-sm" onclick="addListItem(\'' + key + '\')">+ Ajouter</button>'
      + '</div></div></div>';
  });
  html += '</div>';
  return html;
}

function addListItem(key) {
  var input = document.getElementById('new-list-' + key);
  var val   = (input ? input.value.trim() : '');
  if (!val) return;
  if (!appConfig.lists)      appConfig.lists = {};
  if (!appConfig.lists[key]) appConfig.lists[key] = [];
  if (appConfig.lists[key].indexOf(val) >= 0) { toast('Déjà dans la liste', 'warn'); return; }
  appConfig.lists[key].push(val);
  sbSaveConfig(); renderConfig();
  cfgTab('listes', document.querySelector('.ptabs .ptab:nth-child(4)'));
  toast('"' + val + '" ajouté ✓', 'success');
}

function removeListItem(key, idx) {
  if (!appConfig.lists || !appConfig.lists[key]) return;
  var val = appConfig.lists[key][idx];
  appConfig.lists[key].splice(idx, 1);
  sbSaveConfig(); renderConfig();
  cfgTab('listes', document.querySelector('.ptabs .ptab:nth-child(4)'));
  toast('"' + val + '" supprimé', 'success');
}

function importWeek(key, label) {
  if (!appConfig.weekImports) appConfig.weekImports = {};
  appConfig.weekImports[key] = { imported:true, importedAt:Date.now() };
  sbSaveConfig(); renderConfig();
  toast('Planning "' + label + '" importé', 'success');
}

function saveConfig() {
  appConfig.leaves_default = parseInt((document.getElementById('cfg-leaves')||{}).value) || 30;
  driverProfiles.forEach(function(dp) { if (!dp.leaves_total || dp.leaves_total===30) dp.leaves_total = appConfig.leaves_default; });
  sbSaveConfig();
  toast('Configuration enregistrée', 'success');
}
