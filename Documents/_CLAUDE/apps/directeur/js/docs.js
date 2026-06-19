// ── apps/directeur/js/docs.js ─────────────────────────────────────
// Base documentaire : CCN, contrat OSP, statuts, docs internes
// Dépend de : main.js (globals, userDocs, localISO, fmtISO, toast, openModal, closeModal)
// ─────────────────────────────────────────────────────────────────

// ── DONNÉES CCN ────────────────────────────────────────────────────
var CCN_KEY_RULES = [
  { id:'ccn01', cat:'Durée du travail', titre:'Durée hebdomadaire',
    texte:'35h en moyenne. Maximum 46h/semaine et 42h sur 12 semaines consécutives. En cas exceptionnel jusqu\'à 50h/semaine avec autorisation inspecteur du travail.',
    ref:'Art. 13 – Décret 2000-118 du 14-02-2000', important:true },
  { id:'ccn02', cat:'Durée du travail', titre:'Amplitude journalière',
    texte:'11h maximum, pouvant être portée à 13h (moins de 5 jours travaillés, ou dans la limite de 35% des services sur la période de référence, après avis CE/DP).',
    ref:'Art. 13 – Décret 2000-118', important:true },
  { id:'ccn03', cat:'Durée du travail', titre:'Coupures personnels roulants',
    texte:'Maximum 2 coupures par service. Coupure ≤ 30 min comptée comme temps de travail. Max 10% des services à 2 coupures. Coupure repas midi minimum 45 min.',
    ref:'Art. 15', important:true },
  { id:'ccn04', cat:'Repos', titre:'Repos journalier',
    texte:'11h minimum. Peut être réduit à 10h (passage soirée→matinée, amplitude >11h, répartition <5 jours) ou à 9h (équipes 3x8, personnel remplacement).',
    ref:'Art. 14 – Décret 2000-118', important:false },
  { id:'ccn05', cat:'Repos', titre:'Repos hebdomadaire',
    texte:'Maximum 6 jours de travail consécutifs (7 jours avec accord du salarié pour remplacement, après info inspecteur du travail). Repos minimum 35h consécutives.',
    ref:'Art. 14', important:false },
  { id:'ccn06', cat:'Heures supplémentaires', titre:'Contingent HS',
    texte:'Contingent annuel : 115 heures. Possibilité de remplacer le paiement par un repos compensateur de remplacement.',
    ref:'Art. 18 – Accord 22-12-98', important:false },
  { id:'ccn07', cat:'Congés', titre:'Congés exceptionnels événements familiaux',
    texte:'Mariage salarié : 5 jours (après 6 mois ancienneté). Naissance/adoption : 3 jours. Décès conjoint : 3 jours (4 avec enfant à charge). Décès ascendant/descendant : 3 jours. Décès frère/sœur/grand-parent etc. : 1 jour.',
    ref:'Art. 10 – Art. 31 et 33', important:false },
  { id:'ccn08', cat:'Congés', titre:'Jours fériés',
    texte:'Jours fériés chômés et payés. Si travail un jour férié (nécessité service ou coïncide avec repos hebdomadaire hors dimanche) : paiement d\'une journée supplémentaire OU jour de congé supplémentaire.',
    ref:'Art. 11 – Art. 32', important:false },
  { id:'ccn09', cat:'Maladie', titre:'Maintien salaire maladie',
    texte:'Dispositions générales : après 1 an ancienneté, délai de carence 3 jours par arrêt, 90 jours à 100% (déduction IJSS). Arrêt continu >90 jours : 2e période 91→180 jours à 100%.',
    ref:'Art. 22 – Art. 37 et 38', important:false },
  { id:'ccn10', cat:'Maladie', titre:'Accident du travail',
    texte:'Maintien du salaire pendant toute la durée de l\'incapacité jusqu\'à consolidation, SANS condition d\'ancienneté.',
    ref:'Art. 22', important:true },
  { id:'ccn11', cat:'Licenciement', titre:'Indemnité de licenciement',
    texte:'Base de calcul : salaire brut moyen des 3 derniers mois ou des 12 derniers mois. Indemnité due sauf faute grave ou lourde. Les agents titulaires ne peuvent être licenciés que pour faute grave et sur avis motivé du conseil de discipline.',
    ref:'Art. 7 – Art. 17, 49, 51, 52, 54', important:false },
  { id:'ccn12', cat:'Retraite', titre:'Indemnité départ à la retraite',
    texte:'>2 ans : 1/10 de mois par année de présence. Après 10 ans : 1/10 par an + 1/15 par an au-delà de 10 ans. Base : 1/12 des 12 derniers mois ou 1/3 des 3 derniers mois.',
    ref:'Art. 8 – Art. 62', important:false },
  { id:'ccn13', cat:'Permis', titre:'Suspension/annulation du permis',
    texte:'Ne rompt pas automatiquement le contrat si le salarié informe l\'employeur le 1er jour de travail suivant. Concertation obligatoire. Suspension du contrat possible jusqu\'à 1 an pour repasser le permis.',
    ref:'Art. 28 – Accord 28-06-93', important:true },
  { id:'ccn14', cat:'Classification', titre:'Conducteur-receveur / Conducteur agent seul',
    texte:'Coefficient 200 (conducteur autobus avec receveur) ou coefficient 200 (conducteur agent seul / wattman agent unique). Palier 8 de la grille de classification.',
    ref:'Art. 30 – Annexe III', important:false },
  { id:'ccn15', cat:'Ancienneté', titre:'Majorations pour ancienneté',
    texte:'6 mois : +3% · 1 an : +7% · 3 ans : +10% · 5 ans : +12% · 10 ans : +14% · 15 ans : +17% · 20 ans : +20% · 25 ans : +23%. Base : salaire de base à l\'embauche.',
    ref:'Art. 35 – Art. 21', important:false },
  { id:'ccn16', cat:'Durée du travail', titre:'Règle des 12 semaines (cycles)',
    texte:'Le temps de travail peut être organisé par cycles de 12 semaines maximum, correspondant aux niveaux d\'activité (période scolaire/vacances). Salaire mensuel lissé. Nécessite consultation CE ou DP.',
    ref:'Art. 16 – Accord 22-12-98', important:true },
];

// ── DONNÉES CONTRAT OSP ────────────────────────────────────────────
var OSP_KEY_RULES = [
  { id:'osp01', cat:'Contrat OSP', titre:'Objet et parties',
    texte:'Contrat entre la Communauté des Communes de l\'Ile-Rousse Balagne (Autorité Organisatrice) et la Régie A Balanina (Opérateur Interne). Signé le 28 avril 2022. Régit l\'exploitation des services de mobilité du réseau de transport en commun.',
    ref:'Titre 1 – Art. 1.2', important:false },
  { id:'osp02', cat:'Contrat OSP', titre:'Durée et exclusivité',
    texte:'Attribution directe en tant qu\'opérateur interne de la collectivité (régie EPIC). Exclusivité et non-concurrence sur le périmètre géographique de la CCIRB. Non-concurrence stricte.',
    ref:'Art. 1.3 – Art. 1.5', important:false },
  { id:'osp03', cat:'Contrat OSP', titre:'Consistance du réseau – Lignes régulières',
    texte:'Services réguliers de transport public définis à l\'annexe 2 (Annexe 2 bis pour les horaires d\'été). Réseau Île-Rousse Balagne : L1 à L14 + lignes IR.',
    ref:'Art. 2.1.1 – Annexe 2', important:false },
  { id:'osp04', cat:'Contrat OSP', titre:'Transport à la demande (TAD) et PMR',
    texte:'Services TAD : L5 Speloncatu, L6 Belgodère, L7 Muro, L8 Lama/Urtaca, L9 Ghjunsani, L10 Novella. Réservation obligatoire au 04 95 61 39 37. Service TPMR également prévu.',
    ref:'Art. 2.1.3', important:true },
  { id:'osp05', cat:'Contrat OSP', titre:'Continuité du service public',
    texte:'L\'opérateur doit assurer la continuité du service. En cas de grève : préavis 5 jours, plan de transport minimum. En cas d\'aléas climatiques : protocole défini. Aucune interruption sans accord de l\'AOM.',
    ref:'Art. 2.3', important:true },
  { id:'osp06', cat:'Contrat OSP', titre:'Qualité de service',
    texte:'Démarche qualité obligatoire. Enquêtes quantitatives et qualitatives. Engagements sociétaux, sociaux et environnementaux (Art. 2.5). Lutte contre la fraude (Art. 2.8).',
    ref:'Art. 2.4 – Art. 2.5 – Art. 2.8', important:false },
  { id:'osp07', cat:'Contrat OSP', titre:'Communication et marques',
    texte:'Logos et marques du réseau soumis à validation de l\'AOM. Livrée des véhicules définie. Communication institutionnelle et commerciale coordonnée avec la CCIRB. Ouverture des données d\'offre obligatoire.',
    ref:'Art. 3.1 – Art. 3.3', important:false },
  { id:'osp08', cat:'Contrat OSP', titre:'Réservations et billettique',
    texte:'Système de réservation défini contractuellement. La régie gère les réservations TAD, les titres de transport et les réclamations clients. Objets trouvés gérés par la régie.',
    ref:'Art. 3.6 – Art. 3.8', important:false },
  { id:'osp09', cat:'Contrat OSP', titre:'Personnel et sous-traitance',
    texte:'Personnel géré par la régie sous CCN transports publics urbains. Formation obligatoire. Personnel d\'astreinte prévu. Sous-traitance autorisée avec accord AOM, la majorité du service doit rester en régie.',
    ref:'Art. 4.1 – Art. 4.2', important:false },
  { id:'osp10', cat:'Contrat OSP', titre:'Entretien et maintenance des véhicules',
    texte:'Obligations de maintenance des véhicules définies contractuellement. Renouvellement du parc prévu selon plan d\'investissement. Vandalisme : protocole de déclaration et prise en charge.',
    ref:'Art. 4.5 – Art. 4.6', important:false },
  { id:'osp11', cat:'Contrat OSP', titre:'Rémunération d\'exploitation initiale',
    texte:'Rémunération d\'exploitation (R) fixée à 314 500 EUR HT à la date de signature (2022). Révisée chaque année selon formule d\'indexation prévue à l\'Art. 5.8.',
    ref:'Art. 5.7 – Art. 5.8', important:true },
  { id:'osp12', cat:'Contrat OSP', titre:'Régime financier – Recettes et charges',
    texte:'Recettes d\'exploitation : billetterie, recettes accessoires. Charges d\'exploitation à la charge de la régie. Equilibre économique garanti par la compensation de service public versée par l\'AOM.',
    ref:'Art. 5.1 – Art. 5.5', important:false },
  { id:'osp13', cat:'Contrat OSP', titre:'Assurances obligatoires',
    texte:'RC générale, RC automobile, assurance dommages aux biens. Toutes à la charge de l\'opérateur interne. Attestations annuelles à transmettre à l\'AOM.',
    ref:'Art. 6.2', important:true },
  { id:'osp14', cat:'Contrat OSP', titre:'Contrôle et sanctions',
    texte:'L\'AOM contrôle le respect du contrat : égalité, laïcité, neutralité du service public. Contrôle des documents et des services. Sanctions prévues en cas de manquements.',
    ref:'Art. 7.1 – Art. 7.3', important:false },
];

// ── AVENANT N°01 ──────────────────────────────────────────────────
var AVENANT_RULES = [
  { id:'av01', cat:'Contrat OSP', titre:'Avenant n°01 – Non-assujettissement TVA',
    texte:'Suite à la réponse négative de l\'administration fiscale du 07/01/2026 : la régie n\'est PAS assujettie à la TVA. Conséquences : impossibilité de déduire la TVA sur les achats + soumission à la taxe sur les salaires. Déséquilibre financier constaté : 63 714 EUR de charges supplémentaires.',
    ref:'Avenant n°01 – Préambule', important:true },
  { id:'av02', cat:'Contrat OSP', titre:'Avenant n°01 – Nouvelle rémunération d\'exploitation',
    texte:'Rémunération portée à 398 000 EUR à compter du 01/01/2026. L\'article 5.6.2 est modifié. L\'article 5.3.2 (régime des recettes) est supprimé. L\'article 5.11.i est supprimé.',
    ref:'Avenant n°01 – Art. 1 et 2', important:true },
];

// ── STATUTS RÉGIE ──────────────────────────────────────────────────
var STATUTS_RULES = [
  { id:'st01', cat:'Statuts Régie', titre:'Nature juridique – EPIC',
    texte:'A Balanina est un EPIC (Établissement Public à caractère Industriel et Commercial) doté de la personnalité morale et de l\'autonomie financière. Créé par la CCIRB. Siège : Lieu-dit E Padule, 20220 L\'Île-Rousse. RCS Bastia 911 212 413.',
    ref:'Statuts Art. 1er – révisés juin 2024', important:true },
  { id:'st02', cat:'Statuts Régie', titre:'Activités principales',
    texte:'Lignes régulières urbaines et non-urbaines, TAD, transport occasionnel, service PMR/handicap, transport périscolaire, gestion agences commerciales, auto-partage, mobilités douces. Sous-traitance possible si majorité du service conservée.',
    ref:'Statuts Art. 2', important:false },
  { id:'st03', cat:'Statuts Régie', titre:'Activités accessoires – Limite 20%',
    texte:'Activités connexes au transport autorisées à titre accessoire dans la limite de 20% de l\'activité principale (L. 1221-7 code des transports). Accord préalable de l\'AOM requis. Pas d\'atteinte à l\'équilibre financier.',
    ref:'Statuts Art. 3', important:false },
  { id:'st04', cat:'Statuts Régie', titre:'Conseil d\'administration',
    texte:'9 membres : 8 élus désignés par l\'organe délibérant de la CCIRB + 1 représentant du personnel. Président et vice-président élus pour 3 ans renouvelables. Réunion au moins tous les 3 mois.',
    ref:'Statuts Art. 5 et 6', important:false },
  { id:'st05', cat:'Statuts Régie', titre:'Présidente du CA',
    texte:'Présidente en exercice : Marie-Josèphe CAPINIELLI. Elue au scrutin secret à la majorité absolue. Mandat 3 ans renouvelables. En cas d\'empêchement : le vice-président assure l\'intérim.',
    ref:'Statuts Art. 5.2 – Art. 6.3', important:false },
  { id:'st06', cat:'Statuts Régie', titre:'Directeur',
    texte:'Nommé par le conseil d\'administration. Représente la régie en justice. Dispose d\'une délégation de signature. Peut être remplacé par un directeur par intérim en cas de vacance. Incompatibilité avec toute fonction dans les entreprises concurrentes.',
    ref:'Statuts Art. 8 à 13', important:false },
  { id:'st07', cat:'Statuts Régie', titre:'Régime financier',
    texte:'Opérations de trésorerie, dispositions budgétaires et comptables selon les règles EPIC. Contribution financière de l\'AOM = compensation de service public. Comptable nommé par le Trésorier payeur général. Contrôle de légalité par la Préfecture.',
    ref:'Statuts Art. 19 à 23 – Art. 26 et 27', important:false },
  { id:'st08', cat:'Statuts Régie', titre:'Personnel – CCN applicable',
    texte:'Le personnel de la régie relève de la CCN des transports publics urbains (IDCC 1424). Le directeur gère les ressources humaines dans le cadre défini par le conseil d\'administration.',
    ref:'Statuts Art. 24', important:true },
  { id:'st09', cat:'Statuts Régie', titre:'Dissolution et modification des statuts',
    texte:'La dissolution est prononcée par l\'organe délibérant de la collectivité. Modification des statuts possible par délibération du conseil communautaire.',
    ref:'Statuts Art. 28 – Art. 29', important:false },
];

// Fusion des règles dans CCN_KEY_RULES
CCN_KEY_RULES = CCN_KEY_RULES.concat(OSP_KEY_RULES).concat(AVENANT_RULES).concat(STATUTS_RULES);

// ── CATÉGORIES ─────────────────────────────────────────────────────
var DOC_CATS = ['Tous','Convention collective','Contrat OSP','Statuts Régie','Durée du travail','Repos','Congés',
  'Maladie','Licenciement','Retraite','Permis','Classification','Ancienneté',
  'Heure supplémentaires','Interne','Procédures','Autre'];
var DOC_CAT_COLORS = {
  'Convention collective':'#1A6B3C','Durée du travail':'#2563EB',
  'Repos':'#7C3AED','Congés':'#059669','Maladie':'#DC2626',
  'Licenciement':'#EA580C','Retraite':'#B45309','Permis':'#0891B2',
  'Classification':'#374151','Ancienneté':'#9333EA',
  'Heure supplémentaires':'#BE185D','Contrat OSP':'#1A6B3C','Statuts Régie':'#155230','Interne':'#E8622A',
  'Procédures':'#64748B','Autre':'#9CA3AF'
};

var docsSearchQ    = '';
var docsActiveCat  = 'Tous';
var docsEditId     = null;

function saveAll_docs() { S.set('userDocs', userDocs); }

// ── RENDER ─────────────────────────────────────────────────────────
function renderDocs() {
  var el = document.getElementById('docs-content'); if (!el) return;

  var allDocs = CCN_KEY_RULES.map(function(r) {
    return { id:r.id, cat:r.cat, titre:r.titre, texte:r.texte,
             ref:r.ref, important:r.important, source:'CCN', builtin:true };
  }).concat(userDocs.map(function(d) {
    return Object.assign({}, d, { source:'Document', builtin:false });
  }));

  var filtered = allDocs.filter(function(d) {
    var matchCat = docsActiveCat === 'Tous' || d.cat === docsActiveCat;
    var matchQ   = !docsSearchQ || [d.titre, d.texte, d.cat, d.ref||''].join(' ').toLowerCase().includes(docsSearchQ.toLowerCase());
    return matchCat && matchQ;
  });

  var html = '';

  // Toolbar
  html += '<div style="display:flex;gap:10px;margin-bottom:14px;flex-wrap:wrap;align-items:center">';
  html += '<input class="search-inp" style="margin:0;flex:1;min-width:200px" id="docs-search" placeholder="🔍 Rechercher dans la documentation..." value="' + docsSearchQ.replace(/"/g,'&quot;') + '" oninput="docsSearchQ=this.value;renderDocs()">';
  html += '<button class="btn-primary" onclick="openDocModal()">+ Ajouter un document</button>';
  html += '</div>';

  // Filtres par catégorie
  html += '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:16px">';
  DOC_CATS.forEach(function(cat) {
    var cnt = cat === 'Tous' ? allDocs.length : allDocs.filter(function(d){ return d.cat===cat; }).length;
    if (cnt === 0 && cat !== 'Tous') return;
    var active = docsActiveCat === cat;
    var cc = DOC_CAT_COLORS[cat] || 'var(--green)';
    html += '<button style="padding:5px 12px;border-radius:20px;border:2px solid '+(active?cc:'var(--border)')
      +';background:'+(active?cc:'#fff')+';color:'+(active?'#fff':'var(--text2)')
      +';font-size:11px;font-weight:700;cursor:pointer;font-family:Nunito,sans-serif;transition:all .2s"'
      +' onclick="docsActiveCat=\''+cat+'\';renderDocs()">'+cat+(cnt?' ('+cnt+')':'')+'</button>';
  });
  html += '</div>';

  if (!filtered.length) {
    html += '<div class="empty-state"><div class="empty-icon">📭</div><b>Aucun document trouvé</b></div>';
    el.innerHTML = html; return;
  }

  // Bandeau CCN
  var hasCCN = filtered.some(function(d){ return d.builtin; });
  if (hasCCN && ['Interne','Procédures','Autre'].indexOf(docsActiveCat) < 0) {
    html += '<div style="background:linear-gradient(135deg,#1A6B3C,#2D8A54);border-radius:var(--r);padding:13px 16px;margin-bottom:14px;color:#fff;display:flex;align-items:center;gap:12px">'
      + '<div style="font-size:28px">⚖️</div>'
      + '<div><div style="font-weight:900;font-size:14px">Convention Collective Nationale</div>'
      + '<div style="font-size:11px;opacity:.85">CCN IDCC 1424 · Contrat OSP 28/04/2022 · Avenant n°01 (01/2026) · Statuts révisés juin 2024</div>'
      + '<div style="font-size:10px;opacity:.7;margin-top:3px">IDCC 1424 · Brochure JO 3099</div></div>'
      + '<div style="margin-left:auto;background:rgba(255,255,255,.15);border-radius:var(--r2);padding:8px 14px;text-align:center">'
      + '<div style="font-size:20px;font-weight:900">' + CCN_KEY_RULES.length + '</div>'
      + '<div style="font-size:10px;opacity:.8">articles indexés</div></div></div>';
  }

  // Grouper par catégorie
  var byCategory = {};
  filtered.forEach(function(d) { if (!byCategory[d.cat]) byCategory[d.cat]=[]; byCategory[d.cat].push(d); });
  Object.keys(byCategory).sort().forEach(function(cat) {
    var docs = byCategory[cat];
    var cc   = DOC_CAT_COLORS[cat] || 'var(--green)';
    html += '<div style="margin-bottom:18px">'
      + '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">'
      + '<span style="width:12px;height:12px;border-radius:3px;background:' + cc + ';display:inline-block"></span>'
      + '<span style="font-weight:900;font-size:12px;color:var(--text);text-transform:uppercase;letter-spacing:.5px">' + cat + '</span>'
      + '<span style="font-size:10px;color:var(--text3)">' + docs.length + ' article' + (docs.length>1?'s':'') + '</span>'
      + '</div>';
    docs.forEach(function(d) {
      html += '<div style="background:#fff;border:1px solid var(--border);border-radius:var(--r);padding:13px 15px;margin-bottom:7px;box-shadow:var(--shadow);border-left:4px solid ' + cc + '">'
        + '<div style="display:flex;align-items:flex-start;gap:10px">'
        + '<div style="flex:1">'
        + '<div style="display:flex;align-items:center;gap:7px;margin-bottom:5px;flex-wrap:wrap">'
        + '<span style="font-weight:900;font-size:13px;color:var(--text)">' + d.titre + '</span>'
        + (d.important ? '<span class="tag err" style="font-size:9px">⚠️ Important</span>' : '')
        + (d.builtin ? '<span class="tag ok" style="font-size:9px">CCN</span>' : '<span class="tag info" style="font-size:9px">' + d.source + '</span>')
        + '</div>'
        + '<div style="font-size:12px;color:var(--text);line-height:1.55;margin-bottom:6px">' + d.texte + '</div>'
        + (d.ref ? '<div style="font-size:10px;color:var(--text3);font-style:italic">📎 ' + d.ref + '</div>' : '')
        + (d.url ? '<a href="' + d.url + '" target="_blank" style="font-size:11px;color:var(--blue);font-weight:700;margin-top:4px;display:inline-block">🔗 Consulter le document</a>' : '')
        + (d.date ? '<div style="font-size:10px;color:var(--text3);margin-top:3px">Ajouté le ' + fmtISO(d.date) + '</div>' : '')
        + '</div>'
        + (!d.builtin ? '<div style="display:flex;flex-direction:column;gap:4px">'
            + '<button class="btn-sm blu" style="font-size:10px;padding:3px 8px" onclick="openDocModal(\'' + d.id + '\')">✏️</button>'
            + '<button class="btn-sm red" style="font-size:10px;padding:3px 8px" onclick="deleteDoc(\'' + d.id + '\')">🗑</button>'
            + '</div>' : '')
        + '</div></div>';
    });
    html += '</div>';
  });

  // Rappel règles CCN planning
  if (docsActiveCat === 'Tous' || docsActiveCat === 'Durée du travail') {
    html += '<div style="background:var(--blue-bg);border:1px solid rgba(37,99,235,.2);border-radius:var(--r);padding:13px 15px;margin-top:4px">'
      + '<div style="font-weight:900;font-size:12px;color:var(--blue);margin-bottom:8px">⚙️ Règles CCN applicables à la composition des plannings</div>'
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:11px">';
    [
      ['Durée max/semaine','46h (42h sur 12 sem.)'],
      ['Amplitude max/jour','11h (13h dérogatoire)'],
      ['Coupures/service','Max 2 (≤30min comptée travail)'],
      ['Repas midi','Min 45 min de coupure'],
      ['Repos journalier','Min 11h (10h dérogatoire)'],
      ['Repos hebdo','Min 35h consécutives'],
      ['Jours consécutifs max','6 jours (7 avec accord)'],
      ['HS contingent annuel','115 heures'],
    ].forEach(function(r) {
      html += '<div style="display:flex;justify-content:space-between;padding:5px 8px;background:#fff;border-radius:5px;border:1px solid rgba(37,99,235,.15)">'
        + '<span style="color:var(--text2);font-weight:600">' + r[0] + '</span>'
        + '<span style="color:var(--blue);font-weight:800">' + r[1] + '</span></div>';
    });
    html += '</div></div>';
  }

  el.innerHTML = html;
}

// ── MODAL AJOUT / MODIFICATION ─────────────────────────────────────
function openDocModal(id) {
  docsEditId = id || null;
  var d    = id ? userDocs.find(function(x){ return x.id===id; }) : null;
  var cats = DOC_CATS.filter(function(c){ return c!=='Tous'&&c!=='Convention collective'; });

  document.getElementById('line-chooser-body').innerHTML = '<div style="padding:16px 20px">'
    + '<div style="font-weight:900;font-size:15px;margin-bottom:14px">' + (id?'Modifier le document':'Ajouter un document') + '</div>'
    + '<div class="fg"><label>Titre</label><input type="text" id="doc-titre" value="' + (d?d.titre.replace(/"/g,'&quot;'):'') + '" placeholder="Ex: Note interne réorganisation horaires"></div>'
    + '<div class="fg"><label>Catégorie</label><select id="doc-cat">'
    + cats.map(function(cat){ return '<option value="'+cat+'" '+(d&&d.cat===cat?'selected':'')+'>'+cat+'</option>'; }).join('')
    + '</select></div>'
    + '<div class="fg"><label>Contenu / Description</label><textarea id="doc-texte" style="height:120px;font-size:12px;line-height:1.5">' + (d?d.texte:'') + '</textarea></div>'
    + '<div class="fg"><label>Référence / Source</label><input type="text" id="doc-ref" value="' + (d&&d.ref?d.ref.replace(/"/g,'&quot;'):'') + '" placeholder="Ex: Note RH du 15/01/2026"></div>'
    + '<div class="fg"><label>Lien URL (facultatif)</label><input type="url" id="doc-url" value="' + (d&&d.url?d.url:'') + '" placeholder="https://..."></div>'
    + '<div class="chk-row" style="margin-bottom:14px"><input type="checkbox" id="doc-important" ' + (d&&d.important?'checked':'') + ' style="accent-color:var(--red)"><label for="doc-important" style="font-weight:700;color:var(--red)">⚠️ Document important</label></div>'
    + '<button class="btn-primary" style="width:100%" onclick="saveDoc()">' + (id?'Enregistrer les modifications':'Ajouter le document') + '</button>'
    + '</div>';
  openModal('line-chooser-modal');
}

function saveDoc() {
  var titre     = document.getElementById('doc-titre').value.trim();
  var cat       = document.getElementById('doc-cat').value;
  var texte     = document.getElementById('doc-texte').value.trim();
  var ref       = document.getElementById('doc-ref').value.trim();
  var url       = document.getElementById('doc-url').value.trim();
  var important = document.getElementById('doc-important').checked;
  if (!titre || !texte) { toast('Titre et contenu requis', 'error'); return; }

  if (docsEditId) {
    var idx = userDocs.findIndex(function(d){ return d.id===docsEditId; });
    if (idx >= 0) userDocs[idx] = Object.assign(userDocs[idx], {titre:titre,cat:cat,texte:texte,ref:ref,url:url,important:important});
  } else {
    userDocs.push({ id:'doc_'+Date.now(), titre:titre, cat:cat, texte:texte, ref:ref, url:url, important:important, date:localISO(), source:'Document' });
  }
  saveAll_docs();
  renderDocs();
  closeModal('line-chooser-modal');
  toast(docsEditId ? 'Document modifié ✓' : 'Document ajouté ✓', 'success');
}

function deleteDoc(id) {
  userDocs = userDocs.filter(function(d){ return d.id !== id; });
  saveAll_docs();
  renderDocs();
  toast('Document supprimé', 'success');
}
