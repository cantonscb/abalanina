// ── apps/directeur/js/horaires.js ────────────────────────────────
// Visualisation des horaires (vue directeur)
// Dépend de : main.js (LINE_DETAILS, REGULAR_LINES, TAD, PLANNING, SERVICES_HS, SB)
// ─────────────────────────────────────────────────────────────────

function renderHorairesDir() {
  var el = document.getElementById('horaires-dir-content');
  if (!el) return;

  var COLORS = {
    L1:'#B8860B', L2:'#059669', L3:'#D97706', L4:'#7C3AED',
    L5:'#0891B2', L6:'#DC2626', L7:'#9333EA', L8:'#EA580C',
    L9:'#16A34A', L10:'#06B6D4', L11:'#475569', L12:'#BE185D', L14:'#E8622A'
  };

  var html = '';

  html += '<div class="section-lbl">Lignes régulières</div>';
  ['L1','L2','L3','L4','L11'].forEach(function(lid) {
    var d = LINE_DETAILS[lid];
    if (!d) { html += buildHLigneEmpty(lid, COLORS[lid]||'#009641'); return; }
    html += buildHLigneDetail(lid, d, COLORS[lid]||'#009641');
  });

  html += '<div class="section-lbl" style="margin-top:16px">Lignes TAD – Transport à la demande</div>';
  html += '<div style="background:#FFF7ED;border:1px solid #FED7AA;border-radius:8px;padding:9px 12px;margin-bottom:10px;font-size:12px;font-weight:700;color:#C05621">📞 Réservation obligatoire au <b>04 95 61 39 37</b></div>';
  ['L5','L6','L7','L8','L9','L10','L12','L14'].forEach(function(lid) {
    var d = LINE_DETAILS[lid];
    if (!d) { html += buildHLigneEmpty(lid, COLORS[lid]||'#E8622A'); return; }
    html += buildHLigneDetail(lid, d, COLORS[lid]||'#E8622A');
  });

  el.innerHTML = html;

  el.querySelectorAll('[data-toggle]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      toggleH(this.getAttribute('data-toggle'), this.getAttribute('data-arrow'));
    });
  });
}

function buildHLigneEmpty(lid, color) {
  return '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;margin-bottom:8px;overflow:hidden">'
    + '<div style="display:flex;align-items:center;gap:10px;padding:11px 13px;border-left:5px solid ' + color + '">'
    + '<span style="width:32px;height:32px;border-radius:7px;background:' + color + ';display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:900;color:#fff">' + lid + '</span>'
    + '<div style="flex:1;font-weight:700;color:#9ca3af">' + lid + ' – Chargement...</div>'
    + '</div></div>';
}

function buildHLigneDetail(lid, data, color) {
  var label    = data.label || lid;
  var sections = data.sections || [];

  var sectionsHtml = '';
  sections.forEach(function(sec) {
    var sensLabel = sec.sens === 'aller' ? '→ Aller' : sec.sens === 'retour' ? '← Retour' : '↔ Aller-Retour';
    var jourLabel = (sec.jours||[]).join(', ');
    var rots = sec.rotations || [];
    if (!rots.length) return;

    var stops = rots[0].stops.map(function(s) { return s.name; });

    var thead = '<thead><tr style="background:' + color + '18">'
      + '<th style="padding:6px 12px;text-align:left;font-weight:900;color:' + color + ';position:sticky;left:0;background:' + color + '18;min-width:180px;z-index:2">Arrêt</th>'
      + rots.map(function(r) {
          return '<th style="padding:6px 10px;text-align:center;font-weight:900;min-width:55px;white-space:nowrap">' + r.dep + '</th>';
        }).join('')
      + '</tr></thead>';

    var tbody = '<tbody>'
      + stops.map(function(stopName, si) {
          var bg     = si % 2 === 0 ? '#fff' : '#F8FCF9';
          var isTAD  = stopName.toLowerCase().includes('demande') || stopName.toLowerCase().includes('tad');
          return '<tr style="background:' + bg + ';border-bottom:1px solid #f3f4f6">'
            + '<td style="padding:6px 12px;font-weight:' + (isTAD ? '700' : '600') + ';position:sticky;left:0;background:' + bg + ';z-index:1">'
            + stopName + (isTAD ? ' <span style="background:#FED7AA;color:#C05621;border-radius:3px;padding:1px 4px;font-size:9px;font-weight:800">TAD</span>' : '')
            + '</td>'
            + rots.map(function(r) {
                var stop = r.stops[si];
                var t    = stop ? stop.t : null;
                var isND = !t || t === '/' || t === '-';
                return '<td style="padding:6px 10px;text-align:center;font-family:monospace;font-weight:' + (isND ? '400' : '700') + ';color:' + (isND ? '#d1d5db' : color) + ';">' + (isND ? '·' : t) + '</td>';
              }).join('')
            + '</tr>';
        }).join('')
      + '</tbody>';

    sectionsHtml += '<div style="padding:10px 12px;background:#F9FAFB;border-bottom:1px solid #e5e7eb">'
      + '<div style="font-size:10px;font-weight:900;color:' + color + ';text-transform:uppercase;letter-spacing:1px">'
      + sensLabel + ' &nbsp;·&nbsp; ' + jourLabel + '</div></div>'
      + '<div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%;min-width:300px;font-size:12px">'
      + thead + tbody + '</table></div>';
  });

  var allJours = [];
  sections.forEach(function(s) {
    (s.jours||[]).forEach(function(j) { if (allJours.indexOf(j) < 0) allJours.push(j); });
  });

  var tadBadge = (data.is_tad !== false && ['L5','L6','L7','L8','L9','L10'].indexOf(lid) >= 0)
    ? '<span style="background:#FED7AA;color:#C05621;border-radius:4px;padding:2px 7px;font-size:10px;font-weight:800;margin-right:6px">TAD</span>'
    : '';

  return '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;margin-bottom:8px;overflow:hidden">'
    + '<div data-toggle="h-' + lid + '" data-arrow="ha-' + lid + '" style="display:flex;align-items:center;gap:10px;padding:11px 13px;cursor:pointer;border-left:5px solid ' + color + '">'
    + '<span style="width:32px;height:32px;border-radius:7px;background:' + color + ';display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:900;color:#fff">' + lid + '</span>'
    + '<div style="flex:1"><div style="font-weight:900;font-size:13px">' + label + '</div>'
    + '<div style="font-size:11px;color:#6b7280">' + allJours.join(', ') + '</div></div>'
    + tadBadge
    + '<span id="ha-' + lid + '" style="color:#9ca3af;font-size:18px">&#9662;</span>'
    + '</div>'
    + '<div id="h-' + lid + '" style="display:none">'
    + sectionsHtml
    + '</div></div>';
}

function toggleH(targetId, arrowId) {
  var el  = document.getElementById(targetId); if (!el) return;
  var arr = document.getElementById(arrowId);
  var open = el.style.display !== 'none';
  el.style.display = open ? 'none' : 'block';
  if (arr) arr.innerHTML = open ? '&#9662;' : '&#9652;';
}

async function sbSaveLines() {
  return SB.setConfig('app_lines', REGULAR_LINES);
}

async function sbSaveTAD() {
  return SB.setConfig('app_tad', TAD);
}

async function sbSavePlanning() {
  return SB.setConfig('app_planning', PLANNING);
}

async function sbSaveServicesHS() {
  var baseServices = {};
  Object.keys(SERVICES_HS).forEach(function(k) {
    baseServices[k] = SERVICES_HS[k];
  });
  return SB.setConfig('app_services_hs', baseServices);
}
