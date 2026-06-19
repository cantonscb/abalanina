// ── apps/directeur/js/stats.js ────────────────────────────────────
// Statistiques et graphiques Chart.js
// Dépend de : main.js, Chart.js (CDN)
// ─────────────────────────────────────────────────────────────────

function renderStats() {
  var el = document.getElementById('stats-content'); if (!el) return;
  el.innerHTML =
    '<div class="stats-tabs">'
    + '<button class="stats-tab active" onclick="statsTab(\'global\',this)">Vue globale</button>'
    + '<button class="stats-tab" onclick="statsTab(\'rotations\',this)">Par rotation</button>'
    + '<button class="stats-tab" onclick="statsTab(\'lignes\',this)">Par ligne</button>'
    + '<button class="stats-tab" onclick="statsTab(\'carburant\',this)">Carburant</button>'
    + '<button class="stats-tab" onclick="statsTab(\'rh\',this)">RH & Heures</button>'
    + '</div><div id="stats-panel"></div>';
  statsTab('global', document.querySelector('.stats-tab'));
}

function statsTab(tab, el) {
  document.querySelectorAll('.stats-tab').forEach(function(t) { t.classList.toggle('active', t === el); });
  var panel = document.getElementById('stats-panel');
  if (tab === 'global')    renderStatsGlobal(panel);
  if (tab === 'rotations') renderStatsRotations(panel);
  if (tab === 'lignes')    renderStatsLignes(panel);
  if (tab === 'carburant') renderStatsCarburant(panel);
  if (tab === 'rh')        renderStatsRH(panel);
}

function getChartCfg(small) {
  return {
    gc: 'rgba(0,0,0,.05)', tc: '#4A6652',
    plugins: { legend:{ labels:{ color:'#4A6652', font:{ size:11, family:'Nunito', weight:'700' } } } },
    scales: {
      x:{ ticks:{ color:'#4A6652', font:{weight:'700',size:10} }, grid:{ color:'rgba(0,0,0,.04)' } },
      y:{ ticks:{ color:'#4A6652', font:{weight:'700',size:10} }, grid:{ color:'rgba(0,0,0,.04)' }, beginAtZero:true }
    }
  };
}

// ── GLOBAL ─────────────────────────────────────────────────────────
function renderStatsGlobal(panel) {
  var allRots  = Object.values(rotationCounts);
  var totalPax = allRots.reduce(function(s,r) { return s + (r.count||0); }, 0);
  var tadPax   = reservations.filter(function(r) { return r.type === 'tad'; }).reduce(function(s,r) { return s + parseInt(r.pax||1); }, 0);
  var todayStr = localISO();
  var todayPax = allRots.filter(function(r) { return r.isoDate === todayStr; }).reduce(function(s,r) { return s + (r.count||0); }, 0);
  var weekStr  = getMonday();
  var yearStr  = new Date().getFullYear() + '-01-01';
  var weekPax  = allRots.filter(function(r) { return r.isoDate >= weekStr; }).reduce(function(s,r) { return s + (r.count||0); }, 0);
  var yearPax  = allRots.filter(function(r) { return r.isoDate >= yearStr; }).reduce(function(s,r) { return s + (r.count||0); }, 0);

  panel.innerHTML =
    '<div class="stats-row" style="grid-template-columns:repeat(4,1fr)">'
    + '<div class="sc"><div class="sv green">' + totalPax + '</div><div class="sl">Passagers totaux</div></div>'
    + '<div class="sc"><div class="sv blue">' + todayPax + '</div><div class="sl">Aujourd\'hui</div></div>'
    + '<div class="sc"><div class="sv orange">' + weekPax + '</div><div class="sl">Cette semaine</div></div>'
    + '<div class="sc"><div class="sv purple">' + yearPax + '</div><div class="sl">Depuis jan. ' + new Date().getFullYear() + '</div></div>'
    + '</div>'
    + '<div class="stats-row" style="grid-template-columns:repeat(3,1fr);margin-top:4px">'
    + '<div class="sc"><div class="sv green">' + reservations.filter(function(r) { return r.type === 'tad'; }).length + '</div><div class="sl">Réservations TAD</div></div>'
    + '<div class="sc"><div class="sv orange">' + tadPax + '</div><div class="sl">Passagers TAD</div></div>'
    + '<div class="sc"><div class="sv blue">' + reservations.filter(function(r) { return r.ar; }).length + '</div><div class="sl">Allers-retours</div></div>'
    + '</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px">'
    + '<div class="chart-box"><h3>Passagers par jour (7 derniers jours)</h3><div class="chart-wrap"><canvas id="ch-daily"></canvas></div></div>'
    + '<div class="chart-box"><h3>Répartition lignes TAD</h3><div class="chart-wrap"><canvas id="ch-tad-pie"></canvas></div></div>'
    + '</div>';

  var days7 = Array.from({length:7}, function(_,i) {
    var d = new Date(); d.setDate(d.getDate() - 6 + i); return localISOFromDate(d);
  });
  var days7Pax = days7.map(function(d) { return allRots.filter(function(r) { return r.isoDate === d; }).reduce(function(s,r) { return s + (r.count||0); }, 0); });
  var cfg = getChartCfg();
  new Chart(document.getElementById('ch-daily'), {type:'bar', data:{
    labels: days7.map(function(d) { return d.slice(5); }),
    datasets:[{label:'Passagers', data:days7Pax, backgroundColor:'#1A6B3C88', borderColor:'#1A6B3C', borderWidth:2, borderRadius:6}]
  }, options:cfg});

  var byLine = {};
  reservations.filter(function(r) { return r.type === 'tad'; }).forEach(function(r) {
    if (!byLine[r.tadLine]) byLine[r.tadLine] = 0;
    byLine[r.tadLine] += parseInt(r.pax||1);
  });
  if (Object.keys(byLine).length) {
    new Chart(document.getElementById('ch-tad-pie'), {type:'doughnut', data:{
      labels: Object.keys(byLine).map(function(l) { return (TAD[l]||{}).label || l; }),
      datasets:[{data:Object.values(byLine), backgroundColor:Object.keys(byLine).map(function(l) { return (TAD[l]||{}).color || lineColor(l); }), borderWidth:0}]
    }, options:{plugins:{legend:{labels:{color:'#4A6652',font:{size:10,family:'Nunito',weight:'700'}}}}}});
  }
}

function getMonday() {
  var d = new Date(); d.setDate(d.getDate() - d.getDay() + 1); return localISOFromDate(d);
}

// ── PAR ROTATION ───────────────────────────────────────────────────
function renderStatsRotations(panel) {
  var todayStr = localISO();
  var weekStr  = getMonday();
  var yearStr  = new Date().getFullYear() + '-01-01';

  var rotStats = {};
  Object.values(rotationCounts).forEach(function(rc) {
    var k = rc.drvId + '_' + rc.time;
    if (!rotStats[k]) rotStats[k] = { drvId:rc.drvId, time:rc.time, day:0, week:0, year:0, total:0 };
    rotStats[k].total += rc.count||0;
    if (rc.isoDate === todayStr) rotStats[k].day  += rc.count||0;
    if (rc.isoDate >= weekStr)   rotStats[k].week += rc.count||0;
    if (rc.isoDate >= yearStr)   rotStats[k].year += rc.count||0;
  });

  var sorted = Object.values(rotStats).sort(function(a,b) { return b.total - a.total; });
  panel.innerHTML =
    '<div style="margin-bottom:12px;font-size:12px;color:var(--text2);font-weight:600">Fréquentation enregistrée par les chauffeurs via l\'application</div>'
    + (!sorted.length
      ? '<div class="empty-state"><div class="empty-icon">📊</div><b>Aucune donnée de fréquentation</b><br><span style="font-size:12px">Les chauffeurs doivent renseigner le nb de passagers dans leur app</span></div>'
      : '<div class="chart-box" style="margin-bottom:14px"><h3>Top 10 rotations par fréquentation</h3><div class="chart-wrap"><canvas id="ch-top-rot"></canvas></div></div>'
      + '<table class="tbl"><thead><tr><th>Agent</th><th>Heure</th><th>Aujourd\'hui</th><th>Cette semaine</th><th>Depuis jan.</th><th>Total</th></tr></thead>'
      + '<tbody>' + sorted.slice(0,30).map(function(r) {
          var drv = PLANNING.find(function(d) { return d.id === r.drvId; });
          return '<tr><td><span style="color:' + ((drv||{}).color||'var(--text)') + ';font-weight:800">' + ((drv||{}).name||r.drvId) + '</span></td>'
            + '<td style="font-family:\'DM Mono\',monospace;font-weight:700">' + r.time + '</td>'
            + '<td style="color:var(--blue);font-weight:700">' + r.day + '</td>'
            + '<td style="color:var(--green);font-weight:700">' + r.week + '</td>'
            + '<td style="color:var(--amber);font-weight:700">' + r.year + '</td>'
            + '<td style="font-weight:900">' + r.total + '</td></tr>';
        }).join('')
      + '</tbody></table>');

  if (sorted.length) {
    var top10 = sorted.slice(0, 10);
    var cfg = getChartCfg();
    new Chart(document.getElementById('ch-top-rot'), {type:'bar', data:{
      labels: top10.map(function(r) {
        var n = (PLANNING.find(function(d) { return d.id === r.drvId; }) || {name:r.drvId}).name;
        return n.split('/')[0].trim() + ' ' + r.time;
      }),
      datasets:[{label:'Total passagers',
        data: top10.map(function(r) { return r.total; }),
        backgroundColor: top10.map(function(r) { return ((PLANNING.find(function(d){return d.id===r.drvId;})||{color:'#1A6B3C'}).color) + '88'; }),
        borderColor:     top10.map(function(r) { return  (PLANNING.find(function(d){return d.id===r.drvId;})||{color:'#1A6B3C'}).color; }),
        borderWidth:2, borderRadius:5}]
    }, options:cfg});
  }
}

// ── PAR LIGNE ──────────────────────────────────────────────────────
function renderStatsLignes(panel) {
  var allRots  = Object.values(rotationCounts);
  var todayStr = localISO();
  var weekStr  = getMonday();
  var yearStr  = new Date().getFullYear() + '-01-01';

  var allLines = [];
  PLANNING.forEach(function(d) {
    d.rots.forEach(function(r) {
      var lns = r.ln_by_day ? Object.values(r.ln_by_day) : [r.ln];
      lns.forEach(function(l) { if (l && l !== '—' && l !== 'Fin' && allLines.indexOf(l) < 0) allLines.push(l); });
    });
  });
  Object.keys(TAD).forEach(function(l) { if (allLines.indexOf(l) < 0) allLines.push(l); });

  var lineStats = {};
  allLines.forEach(function(ln) {
    lineStats[ln] = { ln:ln, day:0, week:0, year:0, total:0 };
    allRots.forEach(function(rc) {
      if (!rc.drvId) return;
      var drv = PLANNING.find(function(d) { return d.id === rc.drvId; });
      if (!drv) return;
      var match = drv.rots.some(function(r) {
        return ((r.ln === ln) || (r.ln_by_day && Object.values(r.ln_by_day).indexOf(ln) >= 0)) && r.t === rc.time;
      });
      if (!match) return;
      lineStats[ln].total += rc.count||0;
      if (rc.isoDate === todayStr) lineStats[ln].day  += rc.count||0;
      if (rc.isoDate >= weekStr)   lineStats[ln].week += rc.count||0;
      if (rc.isoDate >= yearStr)   lineStats[ln].year += rc.count||0;
    });
    if (TAD[ln]) {
      reservations.filter(function(r) { return r.type === 'tad' && r.tadLine === ln; }).forEach(function(r) {
        var p = parseInt(r.pax||1);
        lineStats[ln].total += p;
        if (r.date === todayStr) lineStats[ln].day  += p;
        if (r.date >= weekStr)   lineStats[ln].week += p;
        if (r.date >= yearStr)   lineStats[ln].year += p;
      });
    }
  });

  var sorted = Object.values(lineStats).sort(function(a,b) { return b.total - a.total; });
  panel.innerHTML =
    '<div class="chart-box" style="margin-bottom:14px"><h3>Passagers par ligne – Vue globale</h3><div class="chart-wrap" style="height:240px"><canvas id="ch-lines"></canvas></div></div>'
    + '<table class="tbl"><thead><tr><th>Ligne</th><th>Type</th><th>Aujourd\'hui</th><th>Cette semaine</th><th>Depuis jan.</th><th>Total</th></tr></thead>'
    + '<tbody>' + sorted.map(function(l) {
        return '<tr>'
          + '<td><span style="width:22px;height:22px;border-radius:5px;background:' + lineColor(l.ln) + ';display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:900;color:#fff;margin-right:6px">' + l.ln.substring(0,3) + '</span><b>' + l.ln + '</b></td>'
          + '<td><span class="tag ' + (TAD[l.ln] ? 'org' : 'info') + '">' + (TAD[l.ln] ? 'TAD' : 'Régulière') + '</span></td>'
          + '<td style="color:var(--blue);font-weight:700">' + l.day + '</td>'
          + '<td style="color:var(--green);font-weight:700">' + l.week + '</td>'
          + '<td style="color:var(--amber);font-weight:700">' + l.year + '</td>'
          + '<td style="font-weight:900">' + l.total + '</td></tr>';
      }).join('')
    + '</tbody></table>';

  var cfg = getChartCfg();
  new Chart(document.getElementById('ch-lines'), {type:'bar', data:{
    labels: sorted.map(function(l) { return l.ln; }),
    datasets:[
      {label:'Semaine', data:sorted.map(function(l){return l.week;}), backgroundColor:sorted.map(function(l){return lineColor(l.ln)+'88';}), borderColor:sorted.map(function(l){return lineColor(l.ln);}), borderWidth:2, borderRadius:4},
      {label:'Année',   data:sorted.map(function(l){return l.year;}), backgroundColor:sorted.map(function(l){return lineColor(l.ln)+'33';}), borderColor:sorted.map(function(l){return lineColor(l.ln);}), borderWidth:1, borderRadius:4}
    ]
  }, options: Object.assign({}, cfg, {scales: Object.assign({}, cfg.scales, {x: Object.assign({}, cfg.scales.x, {stacked:false})})})});
}

// ── CARBURANT ──────────────────────────────────────────────────────
function renderStatsCarburant(panel) {
  var fuelData = [];
  vehicles.forEach(function(v) {
    var fuels = (v.fuels||[]).slice().sort(function(a,b) { return a.km - b.km; });
    for (var i = 1; i < fuels.length; i++) {
      var km = fuels[i].km - fuels[i-1].km;
      if (km > 0) fuelData.push({ plate:v.plate, date:fuels[i].date, liters:fuels[i].liters, km:km, l100:(fuels[i].liters/km*100).toFixed(1) });
    }
  });

  panel.innerHTML =
    '<div class="stats-row" style="grid-template-columns:repeat(3,1fr)">'
    + vehicles.map(function(v) {
        var fuels  = (v.fuels||[]);
        if (fuels.length < 2) return '<div class="sc"><div class="sv grey" style="color:var(--text3)">' + v.plate + '</div><div class="sl">Données insuffisantes</div></div>';
        var sorted = fuels.slice().sort(function(a,b) { return a.km - b.km; });
        var tL = 0, tK = 0;
        for (var i = 1; i < sorted.length; i++) { tL += sorted[i].liters||0; tK += sorted[i].km - sorted[i-1].km; }
        var l100 = tK > 0 ? (tL/tK*100).toFixed(1) : '—';
        return '<div class="sc"><div class="sv orange">' + l100 + 'L</div><div class="sl">' + v.plate + ' – L/100km</div></div>';
      }).join('')
    + '</div>'
    + (fuelData.length ? '<div class="chart-box" style="margin-top:12px"><h3>Historique consommation</h3><div class="chart-wrap"><canvas id="ch-fuel"></canvas></div></div>' : '')
    + '<div style="margin-top:12px"><table class="tbl"><thead><tr><th>Véhicule</th><th>Date</th><th>Litres</th><th>Km parcourus</th><th>L/100km</th></tr></thead>'
    + '<tbody>' + (fuelData.slice().reverse().slice(0,20).map(function(f) {
        return '<tr><td><b>' + f.plate + '</b></td>'
          + '<td style="font-family:\'DM Mono\',monospace">' + f.date + '</td>'
          + '<td style="color:var(--orange);font-weight:700">' + f.liters + 'L</td>'
          + '<td>' + f.km.toLocaleString() + 'km</td>'
          + '<td style="font-weight:900;color:' + (parseFloat(f.l100)>12?'var(--red)':parseFloat(f.l100)>9?'var(--amber)':'var(--green)') + '">' + f.l100 + '</td></tr>';
      }).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--text3)">Aucune donnée</td></tr>')
    + '</tbody></table></div>';

  if (fuelData.length) {
    var byPlate = {};
    fuelData.forEach(function(f) { if (!byPlate[f.plate]) byPlate[f.plate] = []; byPlate[f.plate].push(parseFloat(f.l100)); });
    var COLORS = ['#1A6B3C','#2563EB','#E8622A','#7C3AED'];
    var cfg = getChartCfg();
    new Chart(document.getElementById('ch-fuel'), {type:'line', data:{
      labels: fuelData.map(function(f) { return f.date; }),
      datasets: Object.keys(byPlate).map(function(plate, i) {
        return {
          label:plate,
          data: fuelData.filter(function(f) { return f.plate === plate; }).map(function(f) { return parseFloat(f.l100); }),
          borderColor: COLORS[i%4], backgroundColor:'transparent', borderWidth:2.5, pointRadius:4, tension:.3
        };
      })
    }, options:cfg});
  }
}

// ── RH & HEURES ────────────────────────────────────────────────────
function renderStatsRH(panel) {
  panel.innerHTML =
    '<div class="chart-box" style="margin-bottom:14px"><h3>Heures travaillées vs contrat (moy. 12 sem.)</h3><div class="chart-wrap"><canvas id="ch-rh-hours"></canvas></div></div>'
    + '<table class="tbl"><thead><tr><th>Chauffeur</th><th>Contrat</th><th>Moy.12sem</th><th>Écart</th><th>Congés restants</th><th>FCO expire dans</th></tr></thead>'
    + '<tbody>' + driverProfiles.map(function(dp) {
        var avg  = parseFloat(driverAvg12(dp));
        var diff = avg > 0 ? avg - dp.heures_contrat : null;
        var rem  = driverLeavesRemaining(dp);
        var fcoD = dp.fco ? daysUntil(dp.fco) : null;
        return '<tr>'
          + '<td><b>' + dp.name + '</b></td>'
          + '<td style="font-family:\'DM Mono\',monospace">' + dp.heures_contrat + 'h</td>'
          + '<td style="color:var(--green);font-weight:800">' + (avg||'—') + 'h</td>'
          + '<td style="font-weight:800;color:' + (diff===null?'var(--text3)':diff<0?'var(--red)':'var(--green)') + '">' + (diff!==null?(diff>=0?'+':'') + diff.toFixed(1) + 'h':'—') + '</td>'
          + '<td><span class="tag ' + (rem<=5?'err':rem<=10?'warn':'ok') + '">' + rem + 'j</span></td>'
          + '<td>' + daysUntilTag(fcoD) + '</td></tr>';
      }).join('')
    + '</tbody></table>';

  var cfg = getChartCfg();
  new Chart(document.getElementById('ch-rh-hours'), {type:'bar', data:{
    labels: driverProfiles.map(function(d) { return d.name.split('/')[0].trim(); }),
    datasets:[
      {label:'Moy. 12sem', data:driverProfiles.map(function(d){return parseFloat(driverAvg12(d))||0;}), backgroundColor:PLANNING.map(function(p){return p.color+'88';}), borderColor:PLANNING.map(function(p){return p.color;}), borderWidth:2, borderRadius:5},
      {label:'Contrat',    data:driverProfiles.map(function(d){return d.heures_contrat;}), type:'line', borderColor:'#E8622A', borderDash:[5,3], fill:false, pointRadius:4, pointBackgroundColor:'#E8622A', borderWidth:2.5}
    ]
  }, options:cfg});
}
