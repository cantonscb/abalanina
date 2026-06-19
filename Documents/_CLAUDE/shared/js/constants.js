// ── shared/js/constants.js ────────────────────────────────────────
// Constantes partagées entre usager, directeur, chauffeur
// ─────────────────────────────────────────────────────────────────

// ── Couleurs des lignes ───────────────────────────────────────────
// Utilisées par usager (badges) et directeur/chauffeur (planning, chips)
var COLORS = {
  SAM: '#1E40AF',
  L1:  '#B8860B',
  L2:  '#059669',
  L3:  '#D97706',
  L4:  '#7C3AED',
  L11: '#475569',
  L12: '#BE185D',
  L14: '#E8622A',
  L5:  '#0891B2',
  L6:  '#DC2626',
  L7:  '#9333EA',
  L8:  '#EA580C',
  L9:  '#16A34A',
  L10: '#06B6D4'
};

// Alias pour le directeur (plus vives, usage planning grid + timeline)
var LINE_COLORS = {
  L1:  '#2563EB',
  L2:  '#059669',
  L3:  '#D97706',
  L4:  '#7C3AED',
  L5:  '#0891B2',
  L6:  '#DC2626',
  L7:  '#9333EA',
  L8:  '#EA580C',
  L9:  '#16A34A',
  L10: '#06B6D4',
  L11: '#475569',
  L12: '#BE185D',
  L14: '#E8622A',
  SAM: '#1E40AF'
};

// ── Libellés des lignes ───────────────────────────────────────────
var LABELS = {
  SAM: 'Horaires du Samedi (toutes lignes)',
  L1:  'Zone Commerciale de Lozari – Ile-Rousse',
  L2:  'Tre Padule – Ile-Rousse',
  L3:  'Monticello – Ile-Rousse',
  L4:  'Poggio – Ile-Rousse',
  L5:  'TAD Corbara',
  L6:  'TAD Aregno',
  L7:  'TAD Lavatoggio',
  L8:  'TAD Cateri',
  L9:  'TAD Sant Antonio',
  L10: 'TAD Belgodere',
  L11: 'Santa Reparata – Ile-Rousse',
  L12: 'Olmi Cappella – Ile-Rousse',
  L14: 'Feliceto – Ile-Rousse'
};

// ── Identifiants lignes régulières et TAD ────────────────────────
var REG     = ['L1','L2','L3','L4','L11','L12','L14','SAM'];
var TAD_IDS = ['L5','L6','L7','L8','L9','L10'];

// ── Jours de la semaine ───────────────────────────────────────────
var DAYS = ['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];

// ── Jours fériés 2025/2026 ────────────────────────────────────────
var JOURS_FERIES = [
  '2025-01-01','2025-04-21','2025-05-01','2025-05-08',
  '2025-05-29','2025-06-09','2025-07-14','2025-08-15',
  '2025-11-01','2025-11-11','2025-12-25',
  '2026-01-01','2026-04-06','2026-05-01','2026-05-08',
  '2026-05-14','2026-05-25','2026-07-14','2026-08-15',
  '2026-11-01','2026-11-11','2026-12-25'
];

// ── Données dynamiques (chargées depuis Supabase au démarrage) ────
// Ces variables sont remplies par loadAllFromSupabase() / initApp()
var LINE_DETAILS    = {};   // clés app_line_L1…L14 depuis config
var STOP_NORMALIZE  = {};   // clés normalisées depuis config app_stop_aliases
var STOP_ALIASES    = {};   // alias inversés
var SAISON_CONFIG   = null; // config saisonnière depuis Supabase
