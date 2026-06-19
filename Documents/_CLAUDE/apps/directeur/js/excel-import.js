// ── apps/directeur/js/excel-import.js ────────────────────────────
// Import Excel (SheetJS) des horaires et services
// Dépend de : main.js (SB, LINE_DETAILS, SERVICES_HS, SERVICES_BS, serviceVersions,
//             SERVICE_TEMPLATES, appConfig, localISO, toast, openModal, closeModal)
//             suivi.js (SERVICE_DEFAULT_HOURS), horaires.js (renderHorairesDir)
// Requiert SheetJS (XLSX) chargé via CDN dans index.html
// ─────────────────────────────────────────────────────────────────

var _excelImportData = null;

// ── Convertir valeur Excel temps → "HH:MM" ────────────────────────
function xlTime(v) {
  if (!v && v !== 0) return null;
  if (typeof v === 'string') {
    var s = v.trim();
    if (!s || s === '-' || s === '/') return null;
    return s;
  }
  try {
    var f = parseFloat(v);
    if (f === 0) return null;
    var totalMin = Math.round(f * 24 * 60);
    return ('0' + Math.floor(totalMin / 60)).slice(-2) + ':' + ('0' + (totalMin % 60)).slice(-2);
  } catch(e) { return null; }
}

// ── Lire une feuille standard (NOM ARRET en ligne 1 ou 2) ────────
function parseStandardSheet(ws, wsName) {
  var data = XLSX.utils.sheet_to_json(ws, { header:1, defval:null });
  if (!data.length) return null;

  var titre = '';
  for (var ri = 0; ri < Math.min(3, data.length); ri++) {
    if (data[ri][0] && String(data[ri][0]).trim()) { titre = String(data[ri][0]).trim(); break; }
  }

  var hdrRow = -1;
  for (var ri = 0; ri < Math.min(4, data.length); ri++) {
    if (data[ri][0] && String(data[ri][0]).trim().toUpperCase().startsWith('NOM')) { hdrRow = ri; break; }
  }

  var dataStart = hdrRow >= 0 ? hdrRow + 1 : 1;
  var headers   = hdrRow >= 0 ? data[hdrRow] : (data[dataStart - 1] || []);
  var nbRots    = 0;

  if (hdrRow >= 0) {
    for (var ci = 1; ci < headers.length; ci++) {
      if (headers[ci] && String(headers[ci]).trim().startsWith('R')) nbRots++;
    }
  } else {
    var sampleRow = data[dataStart] || [];
    for (var ci = 1; ci < sampleRow.length; ci++) {
      if (sampleRow[ci] !== null && sampleRow[ci] !== '') nbRots++;
    }
  }
  if (nbRots === 0) nbRots = (data[dataStart] || []).length - 1;

  var stops = [];
  for (var ri = dataStart; ri < data.length; ri++) {
    var row = data[ri];
    if (!row || !row[0]) continue;
    var sname = String(row[0]).trim();
    if (!sname) continue;
    var times = [];
    for (var ci = 1; ci <= nbRots; ci++) {
      times.push(xlTime(row[ci] !== undefined ? row[ci] : null));
    }
    stops.push({ name: sname, times: times });
  }

  if (!stops.length) return null;

  var rotations = [];
  for (var ri = 0; ri < nbRots; ri++) {
    var dep = null;
    for (var si = 0; si < stops.length; si++) {
      if (stops[si].times[ri]) { dep = stops[si].times[ri]; break; }
    }
    rotations.push({
      id: 'R' + (ri + 1),
      dep: dep || '?',
      stops: stops.map(function(s) { return { name: s.name, t: s.times[ri] || null }; })
    });
  }

  return { titre: titre, sens: parseSens(wsName), jours: parseJours(titre), rotations: rotations };
}

// ── Parser la feuille "samedi" (multi-blocs) ─────────────────────
function parseSamediSheet(ws) {
  var data     = XLSX.utils.sheet_to_json(ws, { header:1, defval:null });
  var sections = [];

  var blocStarts = [];
  for (var ri = 0; ri < data.length; ri++) {
    var v = data[ri][0] ? String(data[ri][0]).trim().toUpperCase() : '';
    if (v.startsWith('LIGNE') && v.includes('SAMEDI')) blocStarts.push(ri);
  }

  blocStarts.forEach(function(start, bi) {
    var end   = bi + 1 < blocStarts.length ? blocStarts[bi + 1] : data.length;
    var titre = String(data[start][0]).trim();

    var hdr = -1;
    for (var ri = start + 1; ri < Math.min(start + 3, end); ri++) {
      if (data[ri][0] && String(data[ri][0]).trim().toUpperCase().startsWith('NOM')) { hdr = ri; break; }
    }
    if (hdr < 0) return;

    var headers = data[hdr];
    var nbRots  = 0;
    for (var ci = 1; ci < headers.length; ci++) {
      if (headers[ci] && String(headers[ci]).trim().startsWith('R')) nbRots++;
    }
    if (!nbRots) return;

    var stops = [];
    for (var ri = hdr + 1; ri < end; ri++) {
      var row = data[ri];
      if (!row || !row[0]) continue;
      var sname = String(row[0]).trim();
      if (!sname) continue;
      var times = [];
      for (var ci = 1; ci <= nbRots; ci++) times.push(xlTime(row[ci] || null));
      stops.push({ name: sname, times: times });
    }
    if (!stops.length) return;

    var rotations = [];
    for (var ri = 0; ri < nbRots; ri++) {
      var dep = null;
      for (var si = 0; si < stops.length; si++) { if (stops[si].times[ri]) { dep = stops[si].times[ri]; break; } }
      rotations.push({ id:'R'+(ri+1), dep:dep||'?', stops:stops.map(function(s){return{name:s.name,t:s.times[ri]||null};}) });
    }

    var srcLine = 'L1';
    if (titre.toUpperCase().includes('LIGNE 2')) srcLine='L2';
    else if (titre.toUpperCase().includes('LIGNE 3')) srcLine='L3';
    else if (titre.toUpperCase().includes('LIGNE 4')) srcLine='L4';

    var sens = 'samedi';
    if (titre.toUpperCase().includes('FOGATA'))     sens = 'samedi_fogata';
    else if (titre.toUpperCase().includes('GUARDIOLA')) sens = 'samedi_guardiola';

    var LABELS = {L1:'L1 – Zone Commerciale de Lozari',L2:'L2 – Île-Rousse / Monticello',L3:'L3 – Île-Rousse / Sainte-Réparata',L4:'L4 – Île-Rousse / Corbara / Pigna'};
    sections.push({ titre:titre, sens:sens, jours:['Samedi'], _srcLine:srcLine, _srcLabel:LABELS[srcLine]||srcLine, rotations:rotations });
  });

  return sections;
}

// ── Détecter les jours depuis le titre ───────────────────────────
function parseJours(titre) {
  var t = (titre || '').toUpperCase();
  if (t.includes('LUNDI AU VENDREDI') || t.includes('DU LUNDI')) return ['Lundi','Mardi','Mercredi','Jeudi','Vendredi'];
  if (t.includes('SAMEDI'))   return ['Samedi'];
  if (t.includes('MERCREDI') && t.includes('JEUDI')) return ['Mercredi','Jeudi'];
  if (t.includes('MARDI'))    return ['Mardi'];
  if (t.includes('MERCREDI')) return ['Mercredi'];
  if (t.includes('JEUDI'))    return ['Jeudi'];
  if (t.includes('VENDREDI')) return ['Vendredi'];
  if (t.includes('LUNDI'))    return ['Lundi'];
  return ['Lundi','Mardi','Mercredi','Jeudi','Vendredi'];
}

// ── Détecter le sens depuis le nom de feuille ────────────────────
function parseSens(wsName) {
  var n = (wsName || '').toLowerCase();
  if (n.includes('_aller'))  return 'aller';
  if (n.includes('_retour')) return 'retour';
  if (n.includes('_samedi')) return 'samedi';
  if (n.includes('_tad'))    return 'tad';
  return 'aller-retour';
}

// ── Parser toutes les feuilles du classeur ────────────────────────
function parseExcelWorkbook(workbook) {
  var COLORS = {L1:'#B8860B',L2:'#059669',L3:'#D97706',L4:'#7C3AED',
    L5:'#0891B2',L6:'#DC2626',L7:'#9333EA',L8:'#EA580C',L9:'#16A34A',
    L10:'#06B6D4',L11:'#475569',L12:'#BE185D',L14:'#E8622A',SAM:'#1E40AF'};
  var LABELS = {
    L1:'L1 – Zone Commerciale de Lozari / ZA Corbara',
    L2:'L2 – Île-Rousse / Monticello',  L3:'L3 – Île-Rousse / Sainte-Réparata',
    L4:'L4 – Île-Rousse / Corbara / Pigna', L5:'L5 – Île-Rousse / Speloncatu',
    L6:'L6 – Île-Rousse / Belgodère / L\'Osari', L7:'L7 – Île-Rousse / Muro / Feliceto',
    L8:'L8 – Île-Rousse / Urtaca / Lama', L9:'L9 – Île-Rousse / Ghjunsani',
    L10:'L10 – Île-Rousse / Novella', L11:'L11 – Navette intramuros Île-Rousse',
    L12:'L12 – Île-Rousse / Belgodère / Lozari',
    L14:'L14 – Île-Rousse / Belgodère / Lozari (Mardi)',
    SAM:'Horaires du Samedi — L1, L2, L3, L4'
  };

  var result = {};
  var linesBySheet = {};
  var samediSheetName = null;

  workbook.SheetNames.forEach(function(wsName) {
    var low = wsName.toLowerCase();
    if (low === 'samedi') { samediSheetName = wsName; return; }
    var m = low.match(/^(l\d+)/);
    if (!m) return;
    var lid = m[1].toUpperCase();
    if (!linesBySheet[lid]) linesBySheet[lid] = [];
    linesBySheet[lid].push(wsName);
  });

  Object.keys(linesBySheet).forEach(function(lid) {
    var sheets   = linesBySheet[lid];
    var sections = [];
    var isTad    = sheets.some(function(n) { return n.toLowerCase().includes('_tad'); });

    sheets.forEach(function(wsName) {
      var ws     = workbook.Sheets[wsName];
      var parsed = parseStandardSheet(ws, wsName);
      if (!parsed) return;
      sections.push({ titre: parsed.titre, sens: parsed.sens, jours: parsed.jours, rotations: parsed.rotations });
    });

    if (sections.length) {
      result[lid] = { label: LABELS[lid] || lid, color: COLORS[lid] || '#009641', is_tad: isTad, sections: sections };
    }
  });

  if (samediSheetName) {
    var samSections = parseSamediSheet(workbook.Sheets[samediSheetName]);
    if (samSections.length) {
      result['SAM'] = { label: LABELS['SAM'], color: COLORS['SAM'], is_tad: false, sections: samSections };
    }
    ['L1','L2','L3','L4'].forEach(function(lid) {
      if (result[lid] && result[lid].sections) {
        result[lid].sections = result[lid].sections.filter(function(s) {
          return !s.jours || s.jours.indexOf('Samedi') < 0;
        });
      }
    });
  }

  return result;
}

// ── Gestionnaire de fichier (import horaires réseau) ─────────────
function handleExcelImport(input) {
  var file = input.files[0];
  if (!file) return;
  if (typeof XLSX === 'undefined') {
    alert('Erreur : la librairie SheetJS n\'est pas chargée. Vérifiez votre connexion internet.');
    return;
  }

  var reader = new FileReader();
  reader.onload = function(e) {
    try {
      var data   = new Uint8Array(e.target.result);
      var wb     = XLSX.read(data, { type:'array' });
      var parsed = parseExcelWorkbook(wb);

      if (!Object.keys(parsed).length) {
        alert('Aucune ligne reconnue. Vérifiez la structure du fichier (noms de feuilles : l1_aller, l2, samedi, etc.)');
        return;
      }

      _excelImportData = parsed;
      showImportPreview(parsed, file.name);
    } catch(err) {
      console.error('[Import Excel]', err);
      alert('Erreur de lecture : ' + err.message);
    }
    input.value = '';
  };
  reader.readAsArrayBuffer(file);
}

// ── Prévisualisation de l'import ─────────────────────────────────
function showImportPreview(data, filename) {
  var COLORS = {L1:'#B8860B',L2:'#059669',L3:'#D97706',L4:'#7C3AED',
    L5:'#0891B2',L6:'#DC2626',L7:'#9333EA',L8:'#EA580C',L9:'#16A34A',
    L10:'#06B6D4',L11:'#475569',L12:'#BE185D',L14:'#E8622A',SAM:'#1E40AF'};

  var html = '<div style="font-size:11px;color:#64748B;margin-bottom:10px">Fichier : <strong>' + filename + '</strong></div>';
  var lids = ['L1','L2','L3','L4','L11','L5','L6','L7','L8','L9','L10','L12','L14','SAM'];

  lids.forEach(function(lid) {
    var d = data[lid]; if (!d) return;
    var col    = COLORS[lid] || '#009641';
    var nbRots = d.sections.reduce(function(a, s) { return a + s.rotations.length; }, 0);
    var nbStops = d.sections[0] && d.sections[0].rotations[0] ? d.sections[0].rotations[0].stops.length : 0;
    var jours  = [];
    d.sections.forEach(function(s) { (s.jours || []).forEach(function(j) { if (jours.indexOf(j) < 0) jours.push(j); }); });

    html += '<div style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-bottom:1px solid #F1F5F9">'
      + '<div style="width:28px;height:28px;border-radius:7px;background:' + col + ';color:#fff;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:900;flex-shrink:0">' + lid + '</div>'
      + '<div style="flex:1;min-width:0">'
      + '<div style="font-size:12px;font-weight:800;color:#1E293B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + d.label + '</div>'
      + '<div style="font-size:10px;color:#64748B;margin-top:1px">' + d.sections.length + ' section(s) · ' + nbRots + ' rotation(s) · ' + nbStops + ' arrêts · ' + jours.join(', ') + '</div>'
      + '</div>'
      + '<div style="font-size:10px;font-weight:700;color:' + col + ';background:' + col + '18;padding:2px 8px;border-radius:20px;flex-shrink:0">' + (d.is_tad ? 'TAD' : 'Régulier') + '</div>'
      + '</div>';
  });

  html += '<div style="padding:10px;font-size:11px;color:#64748B;text-align:center">'
    + Object.keys(data).length + ' ligne(s) prête(s) à publier'
    + '</div>';

  document.getElementById('excel-import-summary').innerHTML = html;
  document.getElementById('excel-import-preview').style.display = 'block';
  document.getElementById('excel-import-preview').scrollIntoView({ behavior:'smooth', block:'start' });
}

// ── Annuler l'import ──────────────────────────────────────────────
function cancelExcelImport() {
  _excelImportData = null;
  document.getElementById('excel-import-preview').style.display = 'none';
}

// ── Publier les horaires réseau dans Supabase ────────────────────
async function publishExcelImport() {
  if (!_excelImportData) return;
  var btn = document.getElementById('btn-publish-excel');
  btn.disabled    = true;
  btn.textContent = '⏳ Publication en cours...';

  var errors  = [];
  var count   = 0;
  var entries = Object.entries(_excelImportData);

  for (var i = 0; i < entries.length; i++) {
    var lid   = entries[i][0];
    var value = entries[i][1];
    try {
      await SB.setConfig('app_line_' + lid, value);
      LINE_DETAILS[lid] = value;
      count++;
    } catch(e) {
      errors.push(lid + ': ' + e.message);
    }
  }

  btn.disabled    = false;
  btn.textContent = '✅ Publier les horaires';

  if (errors.length) {
    alert('Publié ' + count + ' ligne(s). Erreurs : ' + errors.join(', '));
  } else {
    cancelExcelImport();
    renderHorairesDir();
    var toastEl = document.getElementById('toast-msg') || document.createElement('div');
    toastEl.id = 'toast-msg';
    toastEl.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#009641;color:#fff;padding:12px 20px;border-radius:12px;font-size:13px;font-weight:800;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,.2)';
    toastEl.textContent = '✅ ' + count + ' ligne(s) publiée(s) avec succès !';
    document.body.appendChild(toastEl);
    setTimeout(function() { toastEl.remove(); }, 3500);
  }
}

// ─────────────────────────────────────────────────────────────────
// IMPORT / RÉIMPORT D'UN SERVICE (onglet Paramètres → Modèles)
// ─────────────────────────────────────────────────────────────────

function parseServiceCSV(text) {
  text = text.replace(/^﻿/, '');
  var lines   = text.split(/\r?\n/).filter(function(l) { return l.trim(); });
  if (lines.length < 2) return null;
  var headers = lines[0].split(';').map(function(h) { return h.trim(); });
  var joursMap = {};
  ['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'].forEach(function(j) {
    headers.forEach(function(h, i) {
      if (i >= 6 && h.toLowerCase().startsWith(j.toLowerCase())) joursMap[i] = j;
    });
  });
  var jours = Object.values(joursMap);
  var rots  = [];
  for (var ri = 1; ri < lines.length; ri++) {
    var cols = lines[ri].split(';');
    if (cols.length < 5 || !(cols[0] || '').trim()) continue;
    var rotJours = [];
    Object.keys(joursMap).forEach(function(ci) {
      if ((cols[parseInt(ci)] || '').trim().toUpperCase() === 'OUI') rotJours.push(joursMap[ci]);
    });
    rots.push({
      t:    (cols[0] || '').trim(),
      arr:  (cols[3] || '').trim(),
      dep:  (cols[1] || '').trim(),
      dest: (cols[4] || '').trim(),
      ln:   (cols[5] || '').trim().replace(/Ligne\s*/i, 'L').replace(/\s+/g, ''),
      type: 'regular',
      note: (cols[2] || '').trim(),
      days: rotJours.length ? rotJours : jours.slice()
    });
  }
  return { svcId:'', saison:'', heuresHebdo:'', label:'', prise:{}, fin:{}, days:jours, rots:rots };
}

function parseServiceExcel(wb) {
  var ws   = wb.Sheets[wb.SheetNames[0]];
  var rows = XLSX.utils.sheet_to_json(ws, { header:1, defval:null, raw:false });
  if (!rows.length) return null;

  var titre        = String(rows[0][0] || '');
  var saisonMatch  = titre.match(/haute\s*saison/i)  ? 'haute'
                   : titre.match(/basse\s*saison/i)  ? 'basse' : 'haute';
  var svcMatch     = titre.match(/SERVICE\s+([A-Z\*\d]+)/i);
  var svcId        = svcMatch ? svcMatch[1] : '?';
  var heuresMatch  = titre.match(/(\d+:\d+)\s*$/);
  var heuresHebdo  = heuresMatch ? heuresMatch[1] : '';

  var headers  = rows[1] || [];
  var joursMap = {};
  var JOURS    = ['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
  headers.forEach(function(h, i) {
    if (!h) return;
    var hn = String(h).trim();
    JOURS.forEach(function(j) {
      if (hn.toLowerCase().startsWith(j.toLowerCase())) joursMap[i] = j;
    });
  });

  var colDep  = 0;
  var colFrom = 1;
  var colNote = 2;
  var colArr  = 3;
  var colTo   = 4;
  var colLn   = 5;

  var prise = {};
  var fin   = {};
  var rots  = [];
  var jours = Object.values(joursMap);

  function toHHMM(val) {
    if (!val) return null;
    var s = String(val).trim();
    if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(s)) return s.slice(0, 5);
    return null;
  }

  for (var ri = 2; ri < rows.length; ri++) {
    var row = rows[ri];
    if (!row || row.every(function(v) { return v === null || v === ''; })) continue;

    var dep  = toHHMM(row[colDep]);
    var from = String(row[colFrom] || '').trim();
    var note = String(row[colNote] || '').trim();
    var arr  = toHHMM(row[colArr]);
    var to   = String(row[colTo]   || '').trim();
    var ln   = String(row[colLn]   || '').trim();

    if (from.toLowerCase().includes('prise')) {
      Object.keys(joursMap).forEach(function(ci) {
        var t = toHHMM(row[parseInt(ci)]);
        if (t) prise[joursMap[ci]] = t;
      });
      continue;
    }
    if (from.toLowerCase().includes('fin')) {
      Object.keys(joursMap).forEach(function(ci) {
        var t = toHHMM(row[parseInt(ci)]);
        if (t) fin[joursMap[ci]] = t;
      });
      continue;
    }
    if (String(row[0] || '').toLowerCase().includes('pause')) {
      rots.push({ t:'PAUSE', arr:'', dep:String(row[0]).trim(), dest:'', ln:'', type:'pause', days:jours });
      continue;
    }
    if (!dep) continue;

    var rotJours = [];
    Object.keys(joursMap).forEach(function(ci) {
      var v = String(row[parseInt(ci)] || '').trim().toUpperCase();
      if (v === 'OUI') rotJours.push(joursMap[ci]);
    });
    if (!rotJours.length) rotJours = jours;

    rots.push({ t:dep, arr:arr||'', dep:from, dest:to, ln:ln, type:'regular', note:note||'', days:rotJours });
  }

  return {
    svcId:       svcId,
    saison:      saisonMatch,
    heuresHebdo: heuresHebdo,
    label:       'Service ' + svcId + ' – ' + (saisonMatch === 'haute' ? 'Haute saison' : 'Basse saison'),
    prise:       prise,
    fin:         fin,
    days:        jours,
    rots:        rots
  };
}

function openImportServiceModal(presetId, presetSaison) {
  var serviceCodes = ((appConfig.lists || {}).services ||
    ['A','B','C','D','E','A1','A2','A3','A*','B*','C*','D*','conge','maladie'])
    .filter(function(s) { return s !== 'conge' && s !== 'maladie'; });

  var next = new Date();
  next.setDate(next.getDate() + (8 - next.getDay()) % 7 || 7);
  var defaultDate = next.toISOString().slice(0, 10);

  var body = document.getElementById('line-chooser-body');
  body.innerHTML = '<div style="padding:16px 18px;max-height:72vh;overflow-y:auto">'
    + '<div style="font-weight:900;font-size:16px;margin-bottom:4px">📁 Importer un modèle de service</div>'
    + '<div style="font-size:12px;color:var(--text2);line-height:1.5;margin-bottom:16px">'
    + 'Créez ou remplacez un service. Les semaines passées ne seront pas impactées.<br>'
    + 'Ce modèle sera utilisé dès la date de démarrage choisie.</div>'

    + '<div class="fg"><label>📋 Code du service</label>'
    + '<select id="imp-svc-id" onchange="onImportSvcChange()">'
    + serviceCodes.map(function(s) {
        return '<option value="' + s + '"' + (s === presetId ? ' selected' : '') + '>' + s + '</option>';
      }).join('')
    + '</select></div>'

    + '<div class="fg"><label>🗓 Saison</label>'
    + '<select id="imp-svc-saison" onchange="onImportSvcChange()">'
    + '<option value="haute"' + (presetSaison === 'haute' ? ' selected' : '') + '>🌞 Haute saison</option>'
    + '<option value="basse"' + (presetSaison === 'basse' ? ' selected' : '') + '>❄️ Basse saison</option>'
    + '</select></div>'

    + '<div id="imp-svc-history" style="margin-bottom:12px"></div>'

    + '<div class="fg"><label>📅 Date de démarrage</label>'
    + '<input type="date" id="imp-svc-date" value="' + defaultDate + '" min="' + localISO() + '">'
    + '</div>'

    + '<div style="background:#FEF3C7;border:1px solid #FCD34D;border-radius:8px;'
    + 'padding:10px 12px;margin-bottom:14px;font-size:11px;color:#92400E;font-weight:700">'
    + '⚠️ Si une version de ce service existe déjà, elle sera fermée à la date de la veille '
    + 'et remplacée par cette nouvelle version.</div>'

    + '<div class="fg"><label>📂 Fichier Excel des rotations</label>'
    + '<div style="font-size:11px;color:var(--text2);background:#EFF6FF;border:1px solid #BFDBFE;'
    + 'border-radius:7px;padding:9px 11px;margin-bottom:8px;line-height:1.5">'
    + '<b>Structure attendue :</b><br>'
    + 'Feuille <b>Rotations</b> avec colonnes :<br>'
    + '<code style="font-size:10px">Heure | Arrivée | Départ | Destination | Ligne | Type | Jours</code><br>'
    + '<span style="font-size:10px;color:var(--text3)">Type : regular | tad | pause &nbsp;·&nbsp; Jours : OUI/vide</span>'
    + '</div>'
    + '<input type="file" id="imp-svc-file" accept=".xlsx,.xls,.csv"'
    + ' style="width:100%;padding:8px;border:2px dashed var(--border);border-radius:8px;'
    + 'font-size:12px;cursor:pointer;background:var(--bg3)"'
    + ' onchange="previewImportFile(this)">'
    + '<div id="imp-svc-preview" style="margin-top:8px;font-size:11px;color:var(--text2)"></div>'
    + '</div>'

    + '<button class="btn-primary" style="width:100%" onclick="saveImportedService()">💾 Enregistrer ce service</button>'
    + '</div>';

  openModal('line-chooser-modal');
  setTimeout(function() { onImportSvcChange(); }, 50);
}

function onImportSvcChange() {
  var svcId  = (document.getElementById('imp-svc-id')    || {}).value;
  var saison = (document.getElementById('imp-svc-saison') || {}).value;
  var histEl = document.getElementById('imp-svc-history');
  if (!histEl || !svcId) return;

  var vers = serviceVersions.filter(function(v) {
    return v.service_id === svcId && (v.saison === saison || v.saison === 'both');
  }).sort(function(a, b) { return new Date(b.valid_from) - new Date(a.valid_from); });

  if (!vers.length) {
    histEl.innerHTML = '<div style="font-size:11px;color:var(--text3);background:var(--bg3);'
      + 'border-radius:6px;padding:8px 10px;margin-bottom:4px">'
      + 'Aucune version personnalisée — le code source sera remplacé par cette importation.</div>';
    return;
  }

  histEl.innerHTML = '<div style="font-size:11px;font-weight:900;color:var(--text3);'
    + 'text-transform:uppercase;letter-spacing:1px;margin-bottom:5px">Versions existantes</div>'
    + vers.map(function(v) {
        var isCur = !v.valid_to;
        return '<div style="display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:7px;'
          + 'background:' + (isCur ? '#DCFCE7' : 'var(--bg3)') + ';border:1px solid ' + (isCur ? '#86EFAC' : 'var(--border)') + ';'
          + 'margin-bottom:4px;font-size:11px">'
          + (isCur ? '✅' : '📦')
          + ' <b>À partir du ' + v.valid_from + '</b>'
          + (v.valid_to ? ' → ' + v.valid_to : ' (actuelle)')
          + ' <span style="color:var(--text3);margin-left:auto">'
          + (Array.isArray(v.rots) ? v.rots.length : 0) + ' rot.</span>'
          + '</div>';
      }).join('');
}

function previewImportFile(input) {
  var file    = input.files[0];
  var preview = document.getElementById('imp-svc-preview');
  if (!file) { if (preview) preview.innerHTML = ''; return; }
  if (preview) preview.innerHTML = '<span style="color:var(--text3)">Chargement...</span>';
  window._importedRots    = [];
  window._importedSvcMeta = null;

  var isCSV  = file.name.toLowerCase().endsWith('.csv');
  var reader = new FileReader();
  reader.onload = function(e) {
    try {
      var parsed = null;
      if (isCSV) {
        var txt = typeof e.target.result === 'string' ? e.target.result : new TextDecoder('utf-8').decode(new Uint8Array(e.target.result));
        parsed = parseServiceCSV(txt);
      } else {
        var data = new Uint8Array(e.target.result);
        var wb   = XLSX.read(data, { type:'array', cellDates:true });
        parsed   = parseServiceExcel(wb);
      }
      if (!parsed) throw new Error('Fichier non reconnu');

      window._importedRots    = parsed.rots;
      window._importedSvcMeta = parsed;

      var svcSel   = document.getElementById('imp-svc-id');
      var saisonSel = document.getElementById('imp-svc-saison');
      if (svcSel && parsed.svcId !== '?') {
        for (var i = 0; i < svcSel.options.length; i++) {
          if (svcSel.options[i].value === parsed.svcId) { svcSel.selectedIndex = i; break; }
        }
      }
      if (saisonSel) saisonSel.value = parsed.saison;

      var rotLines = parsed.rots.filter(function(r) { return r.type !== 'pause'; });
      if (preview) preview.innerHTML = '<div style="background:#DCFCE7;border:1px solid #86EFAC;'
        + 'border-radius:8px;padding:10px 12px;font-size:12px;color:#166534">'
        + '<div style="font-weight:900;font-size:13px;margin-bottom:5px">'
        + '✅ ' + (parsed.saison === 'haute' ? '🌞 Haute saison' : '❄️ Basse saison')
        + ' · Service <b>' + parsed.svcId + '</b>'
        + (parsed.heuresHebdo ? ' · ' + parsed.heuresHebdo + '/semaine' : '')
        + '</div>'
        + '<div>' + rotLines.length + ' rotation(s) · ' + parsed.days.join(', ') + '</div>'
        + '<div style="font-size:11px;margin-top:4px;color:#166534">'
        + Object.entries(parsed.prise).map(function(e) { return e[0].slice(0, 3) + ' ' + e[1]; }).join(' · ')
        + (Object.keys(parsed.fin).length ? ' → Fin: ' + Object.values(parsed.fin)[0] : '')
        + '</div></div>';

    } catch(err) {
      window._importedRots = [];
      if (preview) preview.innerHTML = '<div style="background:#FEE2E2;border:1px solid #FCA5A5;'
        + 'border-radius:6px;padding:7px 10px;font-weight:700;color:#991B1B">'
        + '❌ ' + err.message + '</div>';
    }
  };
  if (isCSV) { reader.readAsText(file, 'utf-8'); } else { reader.readAsArrayBuffer(file); }
}

async function saveImportedService() {
  var svcId     = (document.getElementById('imp-svc-id')    || {}).value;
  var saison    = (document.getElementById('imp-svc-saison') || {}).value;
  var validFrom = (document.getElementById('imp-svc-date')   || {}).value;

  if (!svcId)     { toast('Choisissez un code de service', 'warn');   return; }
  if (!validFrom) { toast('Choisissez une date de démarrage', 'warn'); return; }

  var rots = window._importedRots || [];
  if (!rots.length) {
    toast('⚠️ Aucune rotation chargée — importez un fichier Excel', 'warn');
    if (!confirm('Aucune rotation chargée. Enregistrer un service vide ?')) return;
  }

  var svcSrc = (saison === 'haute' ? SERVICES_HS[svcId] : SERVICES_BS[svcId]) || SERVICE_TEMPLATES[svcId] || {};
  var meta   = window._importedSvcMeta || {};

  var svcData = {
    label:        meta.label       || svcSrc.label        || 'Service ' + svcId,
    heures_hebdo: meta.heuresHebdo || svcSrc.heures_hebdo || '',
    days:         (meta.days  && meta.days.length  ? meta.days  : svcSrc.days)  || [],
    prise:        (meta.prise && Object.keys(meta.prise).length ? meta.prise : svcSrc.prise) || {},
    fin:          (meta.fin   && Object.keys(meta.fin).length   ? meta.fin   : svcSrc.fin)   || {},
    rots:         rots
  };

  toast('Enregistrement...', 'info');
  var newVer = await createServiceVersion(svcId, saison, validFrom, svcData);

  if (newVer) {
    var today = localISO();
    if (validFrom <= today) {
      var target = (saison === 'haute') ? SERVICES_HS : SERVICES_BS;
      if (target[svcId]) { target[svcId].rots = rots; }
      else               { target[svcId] = Object.assign({}, svcData, { id:svcId }); }
    }
    closeModal('line-chooser-modal');
    toast('✅ Service ' + svcId + ' (' + saison + ') importé — effectif le ' + validFrom, 'success');
    var cfgEl = document.getElementById('cfg-services');
    if (cfgEl && cfgEl.style.display !== 'none') {
      cfgEl.innerHTML = renderServiceModelsConfig();
    }
  } else {
    toast('❌ Erreur lors de l\'enregistrement Supabase', 'error');
  }
}

async function createServiceVersion(serviceId, saison, validFrom, svcData) {
  var prevVersions = serviceVersions.filter(function(v) {
    return v.service_id === serviceId && (v.saison === saison || v.saison === 'both') && !v.valid_to;
  });

  var dayBefore = new Date(validFrom);
  dayBefore.setDate(dayBefore.getDate() - 1);
  var dayBeforeISO = dayBefore.toISOString().slice(0, 10);

  await Promise.all(prevVersions.map(async function(v) {
    await SB.update('service_versions', 'id', v.id, { valid_to: dayBeforeISO });
    v.valid_to = dayBeforeISO;
  }));

  var newVersion = {
    service_id:   serviceId,
    saison:       saison,
    label:        svcData.label       || 'Service ' + serviceId,
    heures_hebdo: svcData.heures_hebdo || '',
    days:         svcData.days  || [],
    prise:        svcData.prise || {},
    fin:          svcData.fin   || {},
    rots:         svcData.rots  || [],
    valid_from:   validFrom,
    valid_to:     null,
    created_by:   'directeur'
  };

  var inserted = await SB.insert('service_versions', newVersion);
  if (inserted) {
    newVersion.id = inserted.id;
    serviceVersions.push(newVersion);
  }
  return newVersion;
}

function renderServiceModelsConfig() {
  var services = ['A','B','C','D','E','A1','A2','A3','A*','B*','C*','D*'];
  var saisons  = [
    { key:'haute', label:'🌞 Haute saison', color:'#D97706' },
    { key:'basse', label:'❄️ Basse saison',  color:'#2563EB' }
  ];

  var html = '<div style="padding:4px 0">'
    + '<div style="font-size:12px;color:var(--text2);margin-bottom:14px;line-height:1.5">'
    + 'Cliquez sur un service pour voir son historique, modifier ses rotations ou créer une nouvelle version avec une date d\'effet.'
    + '</div>';

  saisons.forEach(function(saison) {
    html += '<div style="margin-bottom:18px">'
      + '<div style="font-weight:900;font-size:13px;color:' + saison.color + ';margin-bottom:8px;display:flex;align-items:center;gap:6px">'
      + saison.label + '</div>'
      + '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">';

    services.forEach(function(svcId) {
      var svcStore = (saison.key === 'haute' ? SERVICES_HS[svcId] : SERVICES_BS[svcId]) || SERVICE_TEMPLATES[svcId];
      if (!svcStore) return;

      var nbVers = serviceVersions.filter(function(v) {
        return v.service_id === svcId && (v.saison === saison.key || v.saison === 'both');
      }).length;

      var hasCurrent = serviceVersions.some(function(v) {
        return v.service_id === svcId && (v.saison === saison.key || v.saison === 'both') && !v.valid_to;
      });

      html += '<div onclick="openImportServiceModal(\'' + svcId + '\',\'' + saison.key + '\')"'
        + ' style="background:#fff;border:2px solid ' + (hasCurrent ? '#86EFAC' : saison.color + '33') + ';'
        + 'border-radius:10px;padding:12px;cursor:pointer;transition:all .15s;box-shadow:var(--shadow)"'
        + ' onmouseover="this.style.borderColor=\'' + saison.color + '\'"'
        + ' onmouseout="this.style.borderColor=\'' + (hasCurrent ? '#86EFAC' : saison.color + '33') + '\'">'
        + '<div style="font-weight:900;font-size:16px;color:' + saison.color + '">' + svcId + '</div>'
        + '<div style="font-size:10px;color:var(--text2);margin-top:2px">' + (svcStore ? svcStore.label : '') + '</div>'
        + '<div style="margin-top:6px;font-size:10px">'
        + (hasCurrent
            ? '<span style="background:#DCFCE7;color:#166534;border-radius:4px;padding:2px 6px;font-weight:800">✓ Mis à jour</span>'
            : '<span style="background:var(--bg3);color:var(--text3);border-radius:4px;padding:2px 6px;font-weight:700">Code source</span>')
        + (nbVers > 0 ? ' <span style="color:var(--text3);font-size:9px">' + nbVers + ' version' + (nbVers > 1 ? 's' : '') + '</span>' : '')
        + '</div></div>';
    });

    html += '</div></div>';
  });

  html += '</div>';
  return html;
}
