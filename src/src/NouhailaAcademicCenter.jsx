// ... existing code ...
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  LayoutDashboard, BookOpen, Award, Calendar, Timer, Target,
  GraduationCap, Library, BarChart3, FileText, CheckSquare, Settings,
  Plus, Trash2, Edit3, Check, X, Search, Download, Upload,
  RotateCcw, Play, Pause, Maximize2, Minimize2, ExternalLink, Pin,
  Flame, Sparkles, ChevronRight, Menu, Globe, Clock, AlertCircle,
  TrendingUp, ArrowLeft, Database, Info, CheckCircle2, Circle, Star,
  Brain, Layers, Sigma, Cloud, CloudOff, Copy, RefreshCw, ShieldCheck,
  SlidersHorizontal, Zap, ChevronDown, ChevronUp
} from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis,
  Tooltip, CartesianGrid, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';

// ===========================================================================
// MODULE 1: CONSTANTS, TRANSLATIONS (FR / AR) & INITIAL STATE
// ===========================================================================

const STORAGE_KEY = 'nouhaila_academic_os_v2';
const SCHEMA_VERSION = 2;

const SUPABASE_URL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL) || '';
const SUPABASE_ANON_KEY = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_ANON_KEY) || '';
const AUTH_SESSION_KEY = 'nouhaila_supabase_session_v1';

// Minimal, zero-dependency Supabase Auth + PostgREST client for reliable single-file & Vite/Vercel deployment
function createSupabaseClient(url, anonKey) {
  const cleanUrl = (url || '').replace(/\/+$/, '');
  const enabled = Boolean(cleanUrl && anonKey);

  const authHeaders = (token) => ({
    apikey: anonKey,
    Authorization: `Bearer ${token || anonKey}`,
    'Content-Type': 'application/json',
  });

  const parseError = async (res) => {
    try {
      const json = await res.json();
      return json.error_description || json.msg || json.message || `HTTP ${res.status}`;
    } catch {
      return `HTTP ${res.status}`;
    }
  };

  return {
    enabled,
    async signUp(email, password) {
      const res = await fetch(`${cleanUrl}/auth/v1/signup`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) throw new Error(await parseError(res));
      return res.json();
    },
    async signIn(email, password) {
      const res = await fetch(`${cleanUrl}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) throw new Error(await parseError(res));
      return res.json();
    },
    async signOut(accessToken) {
      if (!accessToken) return;
      await fetch(`${cleanUrl}/auth/v1/logout`, {
        method: 'POST',
        headers: authHeaders(accessToken),
      }).catch(() => {});
    },
    async fetchBackup(userId, accessToken) {
      const res = await fetch(
        `${cleanUrl}/rest/v1/academic_backups?user_id=eq.${encodeURIComponent(userId)}&select=payload,updated_at,schema_version&limit=1`,
        { headers: authHeaders(accessToken) }
      );
      if (!res.ok) throw new Error(await parseError(res));
      const rows = await res.json();
      return rows?.[0] || null;
    },
    async upsertBackup(userId, accessToken, payload) {
      const res = await fetch(`${cleanUrl}/rest/v1/academic_backups?on_conflict=user_id`, {
        method: 'POST',
        headers: {
          ...authHeaders(accessToken),
          Prefer: 'resolution=merge-duplicates,return=representation',
        },
        body: JSON.stringify({
          user_id: userId,
          schema_version: SCHEMA_VERSION,
          payload,
          updated_at: new Date().toISOString(),
        }),
      });
      if (!res.ok) throw new Error(await parseError(res));
      const rows = await res.json();
      return rows?.[0] || null;
    },
  };
}

const DEFAULT_SUBJECTS = [
  { id: 'math', category: 'sciences', nameFr: 'Mathématiques', nameAr: 'الرياضيات', coeff: 9, color: '#6366F1', teacherComment: '', difficulties: '', lessonNotes: '' },
  { id: 'pc', category: 'sciences', nameFr: 'Physique-Chimie', nameAr: 'الفيزياء والكيمياء', coeff: 7, color: '#4F46E5', teacherComment: '', difficulties: '', lessonNotes: '' },
  { id: 'svt', category: 'sciences', nameFr: 'Sciences de la Vie et de la Terre (SVT)', nameAr: 'علوم الحياة والأرض', coeff: 3, color: '#10B981', teacherComment: '', difficulties: '', lessonNotes: '' },
  { id: 'fr', category: 'languages', nameFr: 'Français', nameAr: 'اللغة الفرنسية', coeff: 4, color: '#8B5CF6', teacherComment: '', difficulties: '', lessonNotes: '' },
  { id: 'en', category: 'languages', nameFr: 'Anglais', nameAr: 'اللغة الإنجليزية', coeff: 2, color: '#0EA5E9', teacherComment: '', difficulties: '', lessonNotes: '' },
  { id: 'ar', category: 'languages', nameFr: 'Arabe', nameAr: 'اللغة العربية', coeff: 2, color: '#F59E0B', teacherComment: '', difficulties: '', lessonNotes: '' },
  { id: 'philo', category: 'other', nameFr: 'Philosophie', nameAr: 'الفلسفة', coeff: 2, color: '#EC4899', teacherComment: '', difficulties: '', lessonNotes: '' },
  { id: 'ei', category: 'other', nameFr: 'Éducation Islamique', nameAr: 'التربية الإسلامية', coeff: 2, color: '#14B8A6', teacherComment: '', difficulties: '', lessonNotes: '' },
  { id: 'hg', category: 'other', nameFr: 'Histoire-Géographie', nameAr: 'التاريخ والجغرافيا', coeff: 2, color: '#F97316', teacherComment: '', difficulties: '', lessonNotes: '' },
  { id: 'eps', category: 'other', nameFr: 'Éducation Physique et Sportive', nameAr: 'التربية البدنية', coeff: 1, color: '#64748B', teacherComment: '', difficulties: '', lessonNotes: '' },
];

const DEFAULT_HABITS = [
  { id: 'h1', nameFr: 'Se réveiller tôt', nameAr: 'الاستيقاظ باكراً', completedDates: {} },
  { id: 'h2', nameFr: "Terminer mes sessions d'étude", nameAr: 'إتمام حصص المراجعة', completedDates: {} },
  { id: 'h3', nameFr: 'Réviser les leçons du jour', nameAr: 'مراجعة دروس اليوم', completedDates: {} },
  { id: 'h4', nameFr: 'Faire les devoirs', nameAr: 'إنجاز الواجبات المنزلية', completedDates: {} },
  { id: 'h5', nameFr: 'Lire (15-20 min)', nameAr: 'المطالعة (15-20 دقيقة)', completedDates: {} },
  { id: 'h6', nameFr: 'Faire du sport / bouger', nameAr: 'ممارسة الرياضة', completedDates: {} },
  { id: 'h7', nameFr: "Dormir à l'heure", nameAr: 'النوم في الوقت المناسب', completedDates: {} },
];

const INITIAL_STATE = {
  schemaVersion: SCHEMA_VERSION,
  lang: 'fr',
  isDemoData: false,
  gradingConfig: {
    methodology: 'weighted', // 'simple' | 'weighted'
    targetAverage: 17,
  },
  cloudConfig: {
    supabaseUrl: '',
    supabaseAnonKey: '',
    aiProxyUrl: '',
    lastSyncedAt: null,
  },
  profile: {
    fullName: 'Nouhaila Selman',
    arabicName: 'نهيلة سلمان',
    level: '1ère année Baccalauréat (1 BAC)',
    stream: 'Sciences Mathématiques (SM)',
    school: 'Lycée — Maroc',
    semester: 'Semestre 1',
    officialAverageS1: '',
    officialAverageS2: '',
    dailyStudyGoalMins: 150,
    weeklyStudyGoalHours: 14,
  },
  subjects: DEFAULT_SUBJECTS,
  chapters: [],
  grades: [],
  tasks: [],
  pomodoroSessions: [],
  goals: [],
  exams: [],
  flashcards: [],
  formulas: [],
  resources: [
    {
      id: 'res_moutamadris_default',
      title: 'Moutamadris — 1 BAC Sciences Mathématiques',
      subjectId: 'all',
      type: 'Lien',
      url: 'https://moutamadris.ma/%D8%A7%D9%88%D9%84%D9%89-%D8%A8%D8%A7%D9%83/',
      comment: 'Portail marocain de cours, exercices et examens 1 BAC.',
      date: new Date().toISOString().split('T')[0],
    }
  ],
  notes: [],
  habits: DEFAULT_HABITS,
};

const QUOTES = {
  fr: [
    "Chaque jour, un pas vers l'excellence.",
    "La régularité bat le talent quand le talent ne travaille pas régulièrement.",
    "Les grandes réussites commencent par de petites habitudes quotidiennes.",
    "Concentre-toi sur le progrès, pas sur la perfection.",
  ],
  ar: [
    "كل يوم، خطوة نحو التميز.",
    "الاستمرارية والمثابرة هما سر النجاح الحقيقي.",
    "الإنجازات العظيمة تبدأ بعادات يومية صغيرة.",
    "ركّزي على التقدم المستمر، وليس على الكمال.",
  ]
};

const CHAPTER_STATUSES = [
  { id: 'not_started', fr: 'Non commencé', ar: 'لم يبدأ', color: 'bg-slate-100 text-slate-600' },
  { id: 'in_progress', fr: 'En cours', ar: 'قيد الدراسة', color: 'bg-indigo-50 text-indigo-700' },
  { id: 'completed', fr: 'Terminé', ar: 'مكتمل', color: 'bg-sky-50 text-sky-700' },
  { id: 'needs_revision', fr: 'À réviser', ar: 'يحتاج مراجعة', color: 'bg-amber-50 text-amber-700' },
  { id: 'mastered', fr: 'Maîtrisé', ar: 'متقن', color: 'bg-emerald-50 text-emerald-700' },
];

const PRIORITIES = [
  { id: 'high', fr: 'Haute', ar: 'عالية', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  { id: 'medium', fr: 'Moyenne', ar: 'متوسطة', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { id: 'low', fr: 'Basse', ar: 'منخفضة', color: 'bg-slate-100 text-slate-600 border-slate-200' },
];

const TASK_STATUSES = [
  { id: 'todo', fr: 'À faire', ar: 'للإنجاز' },
  { id: 'doing', fr: 'En cours', ar: 'قيد الإنجاز' },
  { id: 'done', fr: 'Terminé', ar: 'مكتمل' },
];

const WEEKDAYS = [
  { id: 1, fr: 'Lundi', ar: 'الإثنين' },
  { id: 2, fr: 'Mardi', ar: 'الثلاثاء' },
  { id: 3, fr: 'Mercredi', ar: 'الأربعاء' },
  { id: 4, fr: 'Jeudi', ar: 'الخميس' },
  { id: 5, fr: 'Vendredi', ar: 'الجمعة' },
  { id: 6, fr: 'Samedi', ar: 'السبت' },
  { id: 0, fr: 'Dimanche', ar: 'الأحد' },
];

const NOTE_TAGS = ['Cours', 'Formule', 'Résumé', 'Astuce'];

const T = {
  fr: {
    brandSub: "Chaque jour, un pas vers l'excellence.",
    nav: {
      dashboard: 'Tableau de bord',
      ai: 'Nouhaila AI',
      subjects: 'Matières',
      grades: 'Notes & Moyennes',
      revision: 'Révision & Flashcards',
      planner: "Planning d'étude",
      pomodoro: 'Minuteur Focus',
      goals: 'Objectifs',
      exams: "Centre d'examens",
      moutamadris: 'Moutamadris',
      resources: 'Bibliothèque Scolaire',
      stats: 'Statistiques',
      notebook: 'Cahier numérique',
      habits: 'Habitudes',
      settings: 'Profil & Cloud Sync',
    },
    greeting: 'Bonjour, Nouhaila.',
    demoBanner: 'Mode démonstration actif — Les données affichées sont des exemples fictifs.',
    loadDemo: 'Charger des données de démonstration',
    resetData: 'Réinitialiser',
    exportJson: 'Exporter (JSON)',
    importJson: 'Importer (JSON)',
    save: 'Enregistrer',
    cancel: 'Annuler',
    add: 'Ajouter',
    edit: 'Modifier',
    delete: 'Supprimer',
    search: 'Rechercher...',
    all: 'Tout',
    noData: 'Aucune donnée pour le moment',
    emptyHint: 'Commencez par ajouter vos propres éléments ou chargez les données de démonstration pour explorer la plateforme.',
    categories: {
      sciences: 'Sciences',
      languages: 'Langues',
      other: 'Autres matières',
    },
    kpi: {
      overallAvg: 'Moyenne estimée',
      semester: 'Semestre actuel',
      completedTasks: 'Tâches terminées',
      upcomingExams: 'Examens à venir',
      studyHours: 'Heures cette semaine',
      productivity: 'Productivité',
      goalsProgress: 'Objectifs',
      dueCards: 'Cartes à réviser',
    },
    estimatedAvg: 'Moyenne estimée (calculée)',
    officialAvg: 'Moyenne officielle (bulletin)',
    bestSubject: 'Meilleure matière',
    weakestSubject: 'À renforcer',
    todayPriorities: "Priorités d'aujourd'hui",
    upcomingDeadlines: 'Échéances à venir',
    moutamadrisNote: "Par mesure de sécurité, Moutamadris bloque l'affichage intégré (iframe). Utilisez le bouton direct pour ouvrir la page 1 BAC dans un nouvel onglet.",
    openMoutamadris: 'Ouvrir Moutamadris 1 BAC',
    coeffNote: 'Personnalisables / Non officiels',
  },
  ar: {
    brandSub: 'كل يوم، خطوة نحو التميز.',
    nav: {
      dashboard: 'لوحة القيادة',
      ai: 'مساعد نهيلة الذكي',
      subjects: 'المواد الدراسية',
      grades: 'النقط والمعدلات',
      revision: 'المراجعة والبطاقات',
      planner: 'برنامج الدراسة',
      pomodoro: 'مؤقت التركيز',
      goals: 'الأهداف الدراسية',
      exams: 'مركز الامتحانات',
      moutamadris: 'متمدرس',
      resources: 'المكتبة المدرسية',
      stats: 'الإحصائيات',
      notebook: 'الدفتر الرقمي',
      habits: 'تتبع العادات',
      settings: 'الملف والمزامنة',
    },
    greeting: 'مرحباً، نهيلة.',
    demoBanner: 'وضع العرض التجريبي مفعّل — البيانات المعروضة هي أمثلة تجريبية فقط.',
    loadDemo: 'تحميل بيانات تجريبية',
    resetData: 'إعادة تعيين',
    exportJson: 'تصدير (JSON)',
    importJson: 'استيراد (JSON)',
    save: 'حفظ',
    cancel: 'إلغاء',
    add: 'إضافة',
    edit: 'تعديل',
    delete: 'حذف',
    search: 'بحث...',
    all: 'الكل',
    noData: 'لا توجد بيانات حالياً',
    emptyHint: 'ابدئي بإضافة بياناتك الخاصة أو قومي بتحميل البيانات التجريبية لاستكشاف جميع الميزات.',
    categories: {
      sciences: 'المواد العلمية',
      languages: 'اللغات',
      other: 'مواد أخرى',
    },
    kpi: {
      overallAvg: 'المعدل التقديري',
      semester: 'الدورة الحالية',
      completedTasks: 'مهام مكتملة',
      upcomingExams: 'امتحانات قادمة',
      studyHours: 'ساعات هذا الأسبوع',
      productivity: 'الإنتاجية',
      goalsProgress: 'تقدم الأهداف',
      dueCards: 'بطاقات للمراجعة',
    },
    estimatedAvg: 'المعدل التقديري (محسوب)',
    officialAvg: 'المعدل الرسمي (بيان النقط)',
    bestSubject: 'أفضل مادة',
    weakestSubject: 'تحتاج تركيزاً',
    todayPriorities: 'أولويات اليوم',
    upcomingDeadlines: 'المواعيد القادمة',
    moutamadrisNote: 'لأسباب أمنية، يمنع موقع متمدرس عرضه داخل إطار (iframe). استخدمي الزر المباشر لفتح صفحة الأولى باك في نافذة جديدة.',
    openMoutamadris: 'فتح متمدرس (أولى باك)',
    coeffNote: 'قابلة للتعديل / غير رسمية',
  }
};

// ===========================================================================
// MODULE 2: DATE HELPERS & DATA MIGRATION
// ===========================================================================

const getTodayStr = () => new Date().toISOString().split('T')[0];

const addDaysStr = (dateStr, days) => {
  const d = new Date((dateStr || getTodayStr()) + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

const getLast7Days = () => {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().split('T')[0]);
  }
  return days;
};

const daysUntil = (dateStr) => {
  if (!dateStr) return 0;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + 'T00:00:00');
  return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
};

function migrateState(raw) {
  if (!raw || typeof raw !== 'object') return INITIAL_STATE;
  const merged = {
    ...INITIAL_STATE,
    ...raw,
    schemaVersion: SCHEMA_VERSION,
    gradingConfig: { ...INITIAL_STATE.gradingConfig, ...(raw.gradingConfig || {}) },
    cloudConfig: { ...INITIAL_STATE.cloudConfig, ...(raw.cloudConfig || {}) },
    profile: {
      ...INITIAL_STATE.profile,
      ...(raw.profile || {}),
      officialAverageS1: raw.profile?.officialAverageS1 ?? raw.profile?.officialAverage ?? '',
      officialAverageS2: raw.profile?.officialAverageS2 ?? '',
    },
    grades: (raw.grades || []).map((g) => ({
      ...g,
      semester: g.semester || 'Semestre 1',
      assessmentCoeff: Number(g.assessmentCoeff) > 0 ? Number(g.assessmentCoeff) : 1,
      maxScore: Number(g.maxScore) > 0 ? Number(g.maxScore) : 20,
    })),
    tasks: (raw.tasks || []).map((tk) => ({
      ...tk,
      actualDuration: Number(tk.actualDuration) >= 0 ? Number(tk.actualDuration) : 0,
    })),
    flashcards: raw.flashcards || [],
    formulas: raw.formulas || [],
  };
  return merged;
}

// ===========================================================================
// MODULE 3: ACADEMIC CALCULATION ENGINE (PRIORITY 1)
// ===========================================================================

function validateGradeInput({ name, score, maxScore, assessmentCoeff }) {
  const errors = [];
  const s = Number(score);
  const m = Number(maxScore);
  const c = Number(assessmentCoeff);
  if (!name || !name.trim()) errors.push('Le nom de l\'évaluation est requis.');
  if (score === '' || Number.isNaN(s)) errors.push('La note doit être un nombre valide.');
  if (Number.isNaN(m) || m <= 0) errors.push('Le barème (note max) doit être supérieur à 0.');
  if (!Number.isNaN(s) && !Number.isNaN(m) && (s < 0 || s > m)) {
    errors.push(`La note doit être comprise entre 0 et ${m}.`);
  }
  if (Number.isNaN(c) || c <= 0) errors.push('Le coefficient de l\'évaluation doit être supérieur à 0.');
  return errors;
}

function computeAcademicAnalytics(data, semesterFilter = 'all') {
  const methodology = data.gradingConfig?.methodology || 'weighted';
  const gradesPool = semesterFilter === 'all'
    ? data.grades
    : data.grades.filter((g) => (g.semester || 'Semestre 1') === semesterFilter);

  const computeAvgForGrades = (list) => {
    if (!list.length) return null;
    if (methodology === 'simple') {
      const sum = list.reduce((acc, g) => acc + ((g.score / (g.maxScore || 20)) * 20), 0);
      return Number((sum / list.length).toFixed(2));
    }
    let wSum = 0;
    let wTotal = 0;
    list.forEach((g) => {
      const norm = (g.score / (g.maxScore || 20)) * 20;
      const c = Number(g.assessmentCoeff) > 0 ? Number(g.assessmentCoeff) : 1;
      wSum += norm * c;
      wTotal += c;
    });
    return wTotal > 0 ? Number((wSum / wTotal).toFixed(2)) : null;
  };

  const subjectAverages = data.subjects.map((sub) => {
    const subGrades = gradesPool.filter((g) => g.subjectId === sub.id);
    const s1Avg = computeAvgForGrades(data.grades.filter((g) => g.subjectId === sub.id && (g.semester || 'Semestre 1') === 'Semestre 1'));
    const s2Avg = computeAvgForGrades(data.grades.filter((g) => g.subjectId === sub.id && g.semester === 'Semestre 2'));
    return {
      ...sub,
      avg: computeAvgForGrades(subGrades),
      s1Avg,
      s2Avg,
      count: subGrades.length,
    };
  });

  const calcOverall = (subs, key = 'avg') => {
    const graded = subs.filter((s) => s[key] !== null);
    if (!graded.length) return null;
    let wSum = 0;
    let cTot = 0;
    graded.forEach((s) => {
      const c = Number(s.coeff) > 0 ? Number(s.coeff) : 1;
      wSum += s[key] * c;
      cTot += c;
    });
    return cTot > 0 ? Number((wSum / cTot).toFixed(2)) : null;
  };

  const gradedSubjects = subjectAverages.filter((s) => s.avg !== null);
  const overallAvg = calcOverall(subjectAverages, 'avg');
  const s1Overall = calcOverall(subjectAverages, 's1Avg');
  const s2Overall = calcOverall(subjectAverages, 's2Avg');

  const sortedGraded = [...gradedSubjects].sort((a, b) => b.avg - a.avg);
  const bestSubject = sortedGraded[0] || null;
  const weakestSubject = sortedGraded.length > 1 ? sortedGraded[sortedGraded.length - 1] : null;

  const completedTasks = data.tasks.filter((tk) => tk.status === 'done').length;
  const totalTasks = data.tasks.length;
  const productivityPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const last7 = getLast7Days();
  const minutesThisWeek = data.pomodoroSessions
    .filter((p) => last7.includes(p.date))
    .reduce((acc, p) => acc + (Number(p.duration) || 0), 0);
  const hoursThisWeek = Number((minutesThisWeek / 60).toFixed(1));

  const weeklyStudyChart = last7.map((d) => {
    const mins = data.pomodoroSessions.filter((p) => p.date === d).reduce((acc, p) => acc + Number(p.duration || 0), 0);
    return { date: d.slice(5), hours: Number((mins / 60).toFixed(1)) };
  });

  const upcomingExams = data.exams
    .filter((e) => daysUntil(e.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  const goalsAvg = data.goals.length > 0
    ? Math.round(data.goals.reduce((acc, g) => acc + Math.min(100, (g.current / (g.target || 1)) * 100), 0) / data.goals.length)
    : 0;

  const gradesEvolution = [...gradesPool]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((g) => ({
      date: g.date.slice(5),
      name: g.name,
      score: Number(((g.score / (g.maxScore || 20)) * 20).toFixed(2)),
    }));

  const dueFlashcardsCount = (data.flashcards || []).filter((fc) => !fc.nextReview || fc.nextReview <= getTodayStr()).length;

  return {
    subjectAverages,
    gradedSubjects,
    overallAvg,
    s1Overall,
    s2Overall,
    bestSubject,
    weakestSubject,
    completedTasks,
    totalTasks,
    productivityPct,
    hoursThisWeek,
    weeklyStudyChart,
    upcomingExams,
    goalsAvg,
    gradesEvolution,
    dueFlashcardsCount,
  };
}

// ===========================================================================
// MODULE 4: SM-2 SPACED REPETITION ENGINE (PRIORITY 3)
// ===========================================================================

function sm2Review(card, quality) {
  // quality: 0 (Again), 3 (Hard), 4 (Good), 5 (Easy)
  let { ease = 2.5, interval = 0, reps = 0 } = card;
  if (quality < 3) {
    reps = 0;
    interval = 1;
  } else {
    if (reps === 0) interval = 1;
    else if (reps === 1) interval = 3;
    else interval = Math.round(interval * ease);
    reps += 1;
  }
  ease = Math.max(1.3, Number((ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))).toFixed(2)));
  if (quality === 3) interval = Math.max(1, Math.round(interval * 0.8));
  if (quality === 5) interval = Math.round(interval * 1.3);

  return {
    ...card,
    ease,
    interval,
    reps,
    lastReviewed: getTodayStr(),
    nextReview: addDaysStr(getTodayStr(), interval),
  };
}

// ===========================================================================
// MODULE 5: NOUHAILA AI RULE-BASED ACADEMIC COACH (PRIORITY 2)
// ===========================================================================

function generateRuleBasedAIReport(data, analytics, lang) {
  const target = Number(data.gradingConfig?.targetAverage) || 17;
  const subName = (id) => {
    const s = data.subjects.find((x) => x.id === id);
    return s ? (lang === 'ar' ? s.nameAr : s.nameFr) : id;
  };

  // Weak subjects ranked by gap to target * coeff
  const weakRanked = analytics.gradedSubjects
    .map((s) => {
      const gap = Math.max(0, target - s.avg);
      return { ...s, gap: Number(gap.toFixed(2)), impactScore: Number((gap * (Number(s.coeff) || 1)).toFixed(2)) };
    })
    .filter((s) => s.gap > 0)
    .sort((a, b) => b.impactScore - a.impactScore);

  // Chapters needing revision or not started
  const priorityChapters = data.chapters
    .filter((c) => c.status === 'needs_revision' || c.status === 'not_started')
    .map((c) => {
      const sub = data.subjects.find((s) => s.id === c.subjectId);
      const upcomingExam = analytics.upcomingExams.find((e) => e.subjectId === c.subjectId);
      const urgency = (c.status === 'needs_revision' ? 2 : 1) + (upcomingExam ? Math.max(0, 30 - daysUntil(upcomingExam.date)) / 10 : 0) + ((sub?.coeff || 1) / 5);
      return { ...c, urgency: Number(urgency.toFixed(2)), examInDays: upcomingExam ? daysUntil(upcomingExam.date) : null };
    })
    .sort((a, b) => b.urgency - a.urgency)
    .slice(0, 6);

  // Smart weekly study plan distribution
  const weeklyGoalHours = Number(data.profile?.weeklyStudyGoalHours) || 14;
  const totalWeight = data.subjects.reduce((acc, s) => {
    const graded = analytics.subjectAverages.find((x) => x.id === s.id);
    const weaknessBoost = graded && graded.avg !== null && graded.avg < target ? 1.5 : 1;
    return acc + (Number(s.coeff) || 1) * weaknessBoost;
  }, 0);

  const weeklyPlan = data.subjects
    .map((s) => {
      const graded = analytics.subjectAverages.find((x) => x.id === s.id);
      const weaknessBoost = graded && graded.avg !== null && graded.avg < target ? 1.5 : 1;
      const share = totalWeight > 0 ? ((Number(s.coeff) || 1) * weaknessBoost) / totalWeight : 0;
      return { id: s.id, name: subName(s.id), color: s.color, hours: Number((share * weeklyGoalHours).toFixed(1)) };
    })
    .filter((x) => x.hours >= 0.5)
    .sort((a, b) => b.hours - a.hours);

  // Exam strategies
  const examStrategies = analytics.upcomingExams.slice(0, 4).map((ex) => {
    const d = daysUntil(ex.date);
    let strategy = '';
    if (d <= 3) {
      strategy = lang === 'ar'
        ? 'مرحلة التثبيت: راجعي البطاقات والقواعد فقط وحلّي تمريناً نموذجياً واحداً دون سهر.'
        : 'Phase de consolidation : relisez fiches & formules clés, faites 1 sujet type et privilégiez le sommeil.';
    } else if (d <= 10) {
      strategy = lang === 'ar'
        ? 'مرحلة التدريب: خصصي جلسات يومية لتمارين الامتحانات السابقة وتدربي على إدارة الوقت.'
        : 'Phase d\'entraînement intensif : sessions quotidiennes d\'exercices type contrôle en temps limité.';
    } else {
      strategy = lang === 'ar'
        ? 'مرحلة البناء: أتقني الدروس التي لم تبدأ بعد واعملي ببطاقات التكرار المتباعد.'
        : 'Phase de fond : terminez les chapitres en cours et ancrez la mémoire via les flashcards SM-2.';
    }
    return { ...ex, daysLeft: d, subjectName: subName(ex.subjectId), strategy };
  });

  // Executive summary
  const summary = lang === 'ar'
    ? analytics.overallAvg !== null
      ? `معدلك التقديري الحالي هو ${analytics.overallAvg}/20 مقارنة بهدفك ${target}/20. أنجزتِ ${analytics.hoursThisWeek} ساعة مراجعة هذا الأسبوع بإنتاجية ${analytics.productivityPct}%.`
      : 'أضيفي نقطك ودروسك لتفعيل التحليل الذكي المخصص لأدائك.'
    : analytics.overallAvg !== null
      ? `Votre moyenne estimée actuelle est de ${analytics.overallAvg}/20 face à votre objectif de ${target}/20. Vous avez accumulé ${analytics.hoursThisWeek}h d'étude cette semaine (${analytics.productivityPct}% de tâches complétées).`
      : 'Ajoutez vos notes et chapitres pour activer le diagnostic académique personnalisé.';

  return { summary, weakRanked, priorityChapters, weeklyPlan, examStrategies, target };
}

// ===========================================================================
// MODULE 6: DEMO DATA & SUPABASE SQL MIGRATION TEMPLATE
// ===========================================================================

function createDemoData(currentLang) {
  const fmt = (offsetDays) => addDaysStr(getTodayStr(), offsetDays);
  return {
    schemaVersion: SCHEMA_VERSION,
    lang: currentLang,
    isDemoData: true,
    gradingConfig: { methodology: 'weighted', targetAverage: 17 },
    cloudConfig: { supabaseUrl: '', supabaseAnonKey: '', aiProxyUrl: '', lastSyncedAt: null },
    profile: {
      fullName: 'Nouhaila Selman',
      arabicName: 'نهيلة سلمان',
      level: '1ère année Baccalauréat (1 BAC)',
      stream: 'Sciences Mathématiques (SM)',
      school: "Lycée d'Excellence — Maroc",
      semester: 'Semestre 1',
      officialAverageS1: '16.45',
      officialAverageS2: '',
      dailyStudyGoalMins: 150,
      weeklyStudyGoalHours: 14,
    },
    subjects: DEFAULT_SUBJECTS.map((s) => ({
      ...s,
      teacherComment: s.id === 'math' ? 'Très bon niveau analytique, continuez ainsi.' : s.id === 'pc' ? 'Attention aux unités et à la rédaction.' : '',
      difficulties: s.id === 'pc' ? 'Quelques confusions sur les exercices de cinétique.' : '',
      lessonNotes: s.id === 'math' ? "Revoir les théorèmes clés et faire 3 exercices d'approfondissement par semaine." : '',
    })),
    chapters: [
      { id: 'c1', subjectId: 'math', title: 'Logique mathématique (Exemple)', status: 'mastered', note: 'Bien compris' },
      { id: 'c2', subjectId: 'math', title: 'Ensembles et applications (Exemple)', status: 'completed', note: 'Exercices faits' },
      { id: 'c3', subjectId: 'math', title: 'Généralités sur les fonctions (Exemple)', status: 'in_progress', note: 'En cours' },
      { id: 'c4', subjectId: 'math', title: 'Suites numériques (Exemple)', status: 'needs_revision', note: 'Revoir récurrence' },
      { id: 'c5', subjectId: 'pc', title: 'Mouvement de rotation (Exemple)', status: 'completed', note: '' },
      { id: 'c6', subjectId: 'pc', title: 'Travail et puissance (Exemple)', status: 'needs_revision', note: 'Revoir formules' },
      { id: 'c7', subjectId: 'pc', title: 'Quantité de matière (Exemple)', status: 'not_started', note: '' },
      { id: 'c8', subjectId: 'svt', title: 'Carte paléogéographique (Exemple)', status: 'mastered', note: '' },
      { id: 'c9', subjectId: 'fr', title: 'La Boîte à Merveilles (Exemple)', status: 'in_progress', note: 'Lecture ch. 6' },
    ],
    grades: [
      { id: 'g1', subjectId: 'math', name: 'Devoir surveillé 1', score: 17.5, maxScore: 20, assessmentCoeff: 2, semester: 'Semestre 1', date: fmt(-28), comment: 'Excellent' },
      { id: 'g2', subjectId: 'math', name: 'Devoir surveillé 2', score: 18, maxScore: 20, assessmentCoeff: 3, semester: 'Semestre 1', date: fmt(-10), comment: 'Très rigoureux' },
      { id: 'g3', subjectId: 'pc', name: 'Contrôle 1', score: 15.5, maxScore: 20, assessmentCoeff: 2, semester: 'Semestre 1', date: fmt(-24), comment: 'Bon travail' },
      { id: 'g4', subjectId: 'pc', name: 'Contrôle 2', score: 16, maxScore: 20, assessmentCoeff: 2, semester: 'Semestre 1', date: fmt(-7), comment: 'En progrès' },
      { id: 'g5', subjectId: 'svt', name: 'Contrôle 1', score: 16.5, maxScore: 20, assessmentCoeff: 1, semester: 'Semestre 1', date: fmt(-20), comment: '' },
      { id: 'g6', subjectId: 'fr', name: 'Production écrite 1', score: 15, maxScore: 20, assessmentCoeff: 2, semester: 'Semestre 1', date: fmt(-18), comment: 'Style fluide' },
      { id: 'g7', subjectId: 'en', name: 'Test 1', score: 18.5, maxScore: 20, assessmentCoeff: 1, semester: 'Semestre 1', date: fmt(-15), comment: 'Great!' },
      { id: 'g8', subjectId: 'ar', name: 'فرض محروس 1', score: 16, maxScore: 20, assessmentCoeff: 1, semester: 'Semestre 1', date: fmt(-12), comment: 'جيد جداً' },
      { id: 'g9', subjectId: 'ei', name: 'فرض 1', score: 17, maxScore: 20, assessmentCoeff: 1, semester: 'Semestre 1', date: fmt(-8), comment: '' },
    ],
    tasks: [
      { id: 't1', title: "Série d'exercices : Suites", subjectId: 'math', description: 'Exercices 1 à 5 fiche prof', deadline: fmt(0), duration: 90, actualDuration: 45, priority: 'high', status: 'todo' },
      { id: 't2', title: 'Fiche résumé Travail & Puissance', subjectId: 'pc', description: 'Revoir toutes les formules', deadline: fmt(0), duration: 45, actualDuration: 30, priority: 'high', status: 'doing' },
      { id: 't3', title: 'Lire chapitre 7 La Boîte à Merveilles', subjectId: 'fr', description: 'Prendre des notes', deadline: fmt(1), duration: 40, actualDuration: 0, priority: 'medium', status: 'todo' },
      { id: 't4', title: 'Vocabulaire Unit 3', subjectId: 'en', description: 'Mémoriser 20 mots', deadline: fmt(2), duration: 25, actualDuration: 25, priority: 'low', status: 'done' },
      { id: 't5', title: 'Révision Histoire-Géo', subjectId: 'hg', description: 'Carte mentale', deadline: fmt(3), duration: 60, actualDuration: 55, priority: 'medium', status: 'done' },
    ],
    pomodoroSessions: [
      { id: 'p1', subjectId: 'math', duration: 50, date: fmt(-4) },
      { id: 'p2', subjectId: 'pc', duration: 50, date: fmt(-3) },
      { id: 'p3', subjectId: 'math', duration: 75, date: fmt(-2) },
      { id: 'p4', subjectId: 'fr', duration: 25, date: fmt(-1) },
      { id: 'p5', subjectId: 'pc', duration: 50, date: fmt(-1) },
      { id: 'p6', subjectId: 'math', duration: 50, date: fmt(0) },
    ],
    goals: [
      { id: 'go1', title: 'Atteindre 17/20 en Mathématiques', target: 17, current: 17.8, unit: '/20', deadline: fmt(45), category: 'Notes' },
      { id: 'go2', title: 'Améliorer la moyenne en Physique-Chimie', target: 17, current: 15.75, unit: '/20', deadline: fmt(60), category: 'Notes' },
      { id: 'go3', title: 'Étudier 14h cette semaine', target: 14, current: 5, unit: 'h', deadline: fmt(4), category: 'Habitudes' },
    ],
    exams: [
      { id: 'e1', subjectId: 'math', title: 'Contrôle continu n°3', type: 'Contrôle continu', date: fmt(5) },
      { id: 'e2', subjectId: 'pc', title: 'Contrôle continu n°3', type: 'Contrôle continu', date: fmt(9) },
      { id: 'e3', subjectId: 'fr', title: 'Examen blanc Régional', type: 'Examen blanc', date: fmt(24) },
      { id: 'e4', subjectId: 'ar', title: 'Examen régional (Simulation)', type: 'Examen régional', date: fmt(60) },
    ],
    flashcards: [
      { id: 'fc1', subjectId: 'math', front: 'Somme des n premiers termes d\'une suite arithmétique ?', back: 'S = n × (u₁ + uₙ) / 2', ease: 2.5, interval: 1, reps: 0, nextReview: fmt(0) },
      { id: 'fc2', subjectId: 'pc', front: 'Relation travail d\'une force constante W(F) ?', back: 'W_AB(F) = F · AB = F × AB × cos(α)', ease: 2.5, interval: 1, reps: 0, nextReview: fmt(0) },
      { id: 'fc3', subjectId: 'fr', front: 'Auteur et année de "La Boîte à Merveilles" ?', back: 'Ahmed Sefrioui — 1954', ease: 2.5, interval: 2, reps: 1, nextReview: fmt(1) },
    ],
    formulas: [
      { id: 'fm1', subjectId: 'math', title: 'Identité trigonométrique', expression: 'cos²(x) + sin²(x) = 1', note: 'Valable pour tout x ∈ ℝ' },
      { id: 'fm2', subjectId: 'math', title: 'Terme général suite géométrique', expression: 'uₙ = uₚ × q^(n−p)', note: 'q = raison' },
      { id: 'fm3', subjectId: 'pc', title: 'Énergie cinétique de rotation', expression: 'E_c = ½ · J_Δ · ω²', note: 'J_Δ en kg·m², ω en rad/s' },
    ],
    resources: [
      {
        id: 'res_moutamadris_default',
        title: 'Moutamadris — 1 BAC Sciences Mathématiques',
        subjectId: 'all',
        type: 'Lien',
        url: 'https://moutamadris.ma/%D8%A7%D9%88%D9%84%D9%89-%D8%A8%D8%A7%D9%83/',
        comment: 'Portail marocain de cours, exercices et examens 1 BAC.',
        date: fmt(-30),
      },
    ],
    notes: [
      { id: 'n1', title: 'Formules Trigonométriques essentielles', subjectId: 'math', tag: 'Formule', content: 'cos²(x) + sin²(x) = 1\ncos(2x) = cos²(x) - sin²(x)\nsin(2x) = 2sin(x)cos(x)', pinned: true, date: fmt(-6) },
    ],
    habits: DEFAULT_HABITS.map((h, i) => ({
      ...h,
      completedDates: {
        [fmt(-6)]: i % 2 === 0, [fmt(-5)]: true, [fmt(-4)]: i !== 5,
        [fmt(-3)]: true, [fmt(-2)]: i < 5, [fmt(-1)]: true, [fmt(0)]: i < 3,
      }
    })),
  };
}

const SUPABASE_SQL_SCHEMA = `-- NOUHAILA Academic Excellence Platform — Supabase SQL Schema
-- Run this in your Supabase SQL Editor with Row Level Security (RLS) enabled.

create table if not exists public.academic_backups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  schema_version int not null default 2,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.academic_backups enable row level security;

create policy "Users can manage own academic backup"
  on public.academic_backups
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
`;

// ===========================================================================
// MODULE 7: REUSABLE UI PRIMITIVES
// ===========================================================================

function Card({ children, className = '' }) {
  return (
    <div className={`bg-white border border-[#E8EAF0] rounded-2xl shadow-[0_2px_12px_rgba(15,23,42,0.03)] ${className}`}>
      {children}
    </div>
  );
}

function Badge({ children, variant = 'slate' }) {
  const styles = {
    slate: 'bg-slate-100 text-slate-600',
    indigo: 'bg-indigo-50 text-indigo-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-semibold ${styles[variant] || styles.slate}`}>
      {children}
    </span>
  );
}

function ErrorBanner({ errors }) {
  if (!errors || errors.length === 0) return null;
  return (
    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-1">
      {errors.map((err, i) => (
        <p key={i} className="flex items-center gap-1.5 font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {err}
        </p>
      ))}
    </div>
  );
}

function EmptyState({ title, subtitle, actionLabel, onAction, icon: Icon = Info }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50/50">
      <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
        <Icon className="w-5 h-5" />
      </div>
      <h4 className="text-sm font-semibold text-slate-800">{title}</h4>
      <p className="text-xs text-slate-500 max-w-md mt-1">{subtitle}</p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 transition"
        >
          <Plus className="w-3.5 h-3.5" />
          {actionLabel}
        </button>
      )}
    </div>
  );
}

// ===========================================================================
// MODULE 8: MAIN APPLICATION SHELL
// ===========================================================================

export default function App() {
  const [data, setData] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('nouhaila_academic_os_v1');
      if (saved) return migrateState(JSON.parse(saved));
    } catch (e) {
      console.error('Failed to load localStorage', e);
    }
    return INITIAL_STATE;
  });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedSubjectId, setSelectedSubjectId] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Supabase Auth & Cloud Sync state
  const [session, setSession] = useState(() => {
    try {
      const raw = localStorage.getItem(AUTH_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle' | 'loading' | 'saving' | 'synced' | 'error'
  const [syncError, setSyncError] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const skipNextAutoSaveRef = useRef(false);

  const effectiveUrl = SUPABASE_URL || data.cloudConfig?.supabaseUrl || '';
  const effectiveAnonKey = SUPABASE_ANON_KEY || data.cloudConfig?.supabaseAnonKey || '';
  const sb = useMemo(() => createSupabaseClient(effectiveUrl, effectiveAnonKey), [effectiveUrl, effectiveAnonKey]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('Failed to save localStorage', e);
    }
  }, [data]);

  useEffect(() => {
    try {
      if (session) localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(AUTH_SESSION_KEY);
    } catch (e) {
      console.error('Failed to persist session', e);
    }
  }, [session]);

  const loadCloudData = useCallback(async (activeSession) => {
    if (!sb.enabled || !activeSession?.access_token || !activeSession?.user?.id) return;
    setSyncStatus('loading');
    setSyncError('');
    try {
      const remote = await sb.fetchBackup(activeSession.user.id, activeSession.access_token);
      if (remote && remote.payload) {
        // Never overwrite existing cloud data with localStorage automatically
        skipNextAutoSaveRef.current = true;
        setData((prev) => migrateState({ ...remote.payload, cloudConfig: prev.cloudConfig }));
        setLastSyncedAt(remote.updated_at || new Date().toISOString());
        setSyncStatus('synced');
      } else {
        // No cloud backup yet -> safely migrate current localStorage data to cloud
        const saved = await sb.upsertBackup(activeSession.user.id, activeSession.access_token, data);
        setLastSyncedAt(saved?.updated_at || new Date().toISOString());
        setSyncStatus('synced');
      }
    } catch (err) {
      setSyncError(err.message || 'Cloud sync failed');
      setSyncStatus('error');
    }
  }, [sb, data]);

  // Automatic debounced cloud save when authenticated
  useEffect(() => {
    if (!sb.enabled || !session?.access_token || !session?.user?.id) return;
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }
    const timer = setTimeout(async () => {
      setSyncStatus('saving');
      setSyncError('');
      try {
        const res = await sb.upsertBackup(session.user.id, session.access_token, data);
        setLastSyncedAt(res?.updated_at || new Date().toISOString());
        setSyncStatus('synced');
      } catch (err) {
        setSyncError(err.message || 'Auto-save failed');
        setSyncStatus('error');
      }
    }, 1200);
    return () => clearTimeout(timer);
  }, [data, sb, session]);

  const handleLogout = async () => {
    if (sb.enabled && session?.access_token) {
      await sb.signOut(session.access_token);
    }
    setSession(null);
    setSyncStatus('idle');
    setSyncError('');
  };

  const lang = data.lang || 'fr';
  const isRtl = lang === 'ar';
  const t = T[lang];

  const getSubjectName = useCallback((id) => {
    if (id === 'all') return lang === 'ar' ? 'جميع المواد' : 'Toutes matières';
    const s = data.subjects.find((sub) => sub.id === id);
    return s ? (lang === 'ar' ? s.nameAr : s.nameFr) : id;
  }, [data.subjects, lang]);

  const analytics = useMemo(() => computeAcademicAnalytics(data, 'all'), [data]);

  const toggleLang = () => setData((prev) => ({ ...prev, lang: prev.lang === 'fr' ? 'ar' : 'fr' }));
  const handleLoadDemo = () => setData(createDemoData(lang));
  const handleResetData = () => {
    setData({ ...INITIAL_STATE, lang });
    setSelectedSubjectId(null);
  };

  const navItems = [
    { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { id: 'ai', label: t.nav.ai, icon: Brain },
    { id: 'subjects', label: t.nav.subjects, icon: BookOpen },
    { id: 'grades', label: t.nav.grades, icon: Award },
    { id: 'revision', label: t.nav.revision, icon: Layers, badge: analytics.dueFlashcardsCount > 0 ? analytics.dueFlashcardsCount : null },
    { id: 'planner', label: t.nav.planner, icon: Calendar },
    { id: 'pomodoro', label: t.nav.pomodoro, icon: Timer },
    { id: 'goals', label: t.nav.goals, icon: Target },
    { id: 'exams', label: t.nav.exams, icon: GraduationCap },
    { id: 'moutamadris', label: t.nav.moutamadris, icon: GraduationCap },
    { id: 'resources', label: t.nav.resources, icon: Library },
    { id: 'stats', label: t.nav.stats, icon: BarChart3 },
    { id: 'notebook', label: t.nav.notebook, icon: FileText },
    { id: 'habits', label: t.nav.habits, icon: CheckSquare },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const isCloudConfigured = Boolean(data.cloudConfig?.supabaseUrl && data.cloudConfig?.supabaseAnonKey);

  const renderView = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardView data={data} setData={setData} t={t} lang={lang} analytics={analytics} getSubjectName={getSubjectName} onNavigate={(tab) => { setActiveTab(tab); setSelectedSubjectId(null); }} onLoadDemo={handleLoadDemo} />;
      case 'ai':
        return <NouhailaAIView data={data} t={t} lang={lang} analytics={analytics} getSubjectName={getSubjectName} onNavigate={(tab) => setActiveTab(tab)} />;
      case 'subjects':
        return <SubjectsView data={data} setData={setData} t={t} lang={lang} isRtl={isRtl} selectedSubjectId={selectedSubjectId} setSelectedSubjectId={setSelectedSubjectId} getSubjectName={getSubjectName} />;
      case 'grades':
        return <GradesView data={data} setData={setData} t={t} lang={lang} getSubjectName={getSubjectName} />;
      case 'revision':
        return <RevisionView data={data} setData={setData} t={t} lang={lang} getSubjectName={getSubjectName} />;
      case 'planner':
        return <PlannerView data={data} setData={setData} t={t} lang={lang} getSubjectName={getSubjectName} />;
      case 'pomodoro':
        return <PomodoroView data={data} setData={setData} t={t} lang={lang} getSubjectName={getSubjectName} />;
      case 'goals':
        return <GoalsView data={data} setData={setData} t={t} lang={lang} />;
      case 'exams':
        return <ExamsView data={data} setData={setData} t={t} lang={lang} analytics={analytics} getSubjectName={getSubjectName} />;
      case 'moutamadris':
        return <MoutamadrisView data={data} setData={setData} t={t} lang={lang} onOpenSubject={(id) => { setSelectedSubjectId(id); setActiveTab('subjects'); }} onNavigate={(tab) => setActiveTab(tab)} />;
      case 'resources':
        return <ResourcesView data={data} setData={setData} t={t} lang={lang} getSubjectName={getSubjectName} />;
      case 'stats':
        return <StatsView data={data} t={t} lang={lang} analytics={analytics} getSubjectName={getSubjectName} />;
      case 'notebook':
        return <NotebookView data={data} setData={setData} t={t} lang={lang} getSubjectName={getSubjectName} />;
      case 'habits':
        return <HabitsView data={data} setData={setData} t={t} lang={lang} />;
      case 'settings':
        return (
          <SettingsView
            data={data}
            setData={setData}
            t={t}
            lang={lang}
            onLoadDemo={handleLoadDemo}
            onResetData={handleResetData}
            toggleLang={toggleLang}
            isCloudConfigured={sb.enabled}
            session={session}
            syncStatus={syncStatus}
            syncError={syncError}
            lastSyncedAt={lastSyncedAt}
            onOpenAuth={() => setAuthModalOpen(true)}
            onLogout={handleLogout}
            onManualSync={() => loadCloudData(session)}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="min-h-screen bg-[#FAF9F6] text-[#0F172A] flex font-sans antialiased">
      {mobileMenuOpen && (
        <div className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs z-40 lg:hidden" onClick={() => setMobileMenuOpen(false)} />
      )}

      <aside
        className={`fixed lg:sticky top-0 z-50 h-screen w-68 bg-white border-[#E8EAF0] flex flex-col transition-transform duration-200 ${
          isRtl ? 'right-0 border-l' : 'left-0 border-r'
        } ${mobileMenuOpen ? 'translate-x-0' : isRtl ? 'translate-x-full lg:translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="p-5 border-b border-[#E8EAF0] flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-indigo-400 text-white flex items-center justify-center font-bold text-sm shadow-sm">
                N
              </div>
              <span className="font-bold tracking-tight text-lg text-[#0F172A]">NOUHAILA</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1 font-medium">
              {isRtl ? 'منصة التميز الدراسي' : 'Academic Excellence Platform'}
            </p>
          </div>
          <button onClick={() => setMobileMenuOpen(false)} className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100" aria-label="Close menu">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id !== 'subjects') setSelectedSubjectId(null);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-indigo-50 text-indigo-700 shadow-[inset_0_0_0_1px_rgba(99,102,241,0.12)]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-4.5 h-4.5 shrink-0 ${active ? 'text-indigo-600' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && (
                  <span className="px-1.5 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-bold">{item.badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E8EAF0] space-y-2.5">
          <button
            onClick={() => (session ? setActiveTab('settings') : setAuthModalOpen(true))}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/70 text-[11px] font-medium text-slate-600 transition"
          >
            <span className="flex items-center gap-2 truncate">
              {session ? (
                <Cloud className={`w-3.5 h-3.5 shrink-0 ${syncStatus === 'error' ? 'text-rose-500' : 'text-emerald-600'}`} />
              ) : (
                <CloudOff className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              )}
              <span className="truncate">
                {session
                  ? syncStatus === 'saving'
                    ? (isRtl ? 'جاري الحفظ...' : 'Sauvegarde...')
                    : (isRtl ? 'مزامنة سحابية' : 'Cloud Synced')
                  : (isRtl ? 'تسجيل الدخول' : 'Connexion Cloud')}
              </span>
            </span>
          </button>
          <button
            onClick={toggleLang}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/70 text-xs font-medium text-slate-700 transition"
          >
            <span className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-indigo-600" />
              {lang === 'fr' ? 'العربية (RTL)' : 'Français (LTR)'}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold">
              {lang.toUpperCase()}
            </span>
          </button>
          <div className="flex items-center gap-2.5 px-2 pt-1">
            <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-semibold text-xs">
              NS
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-800 truncate">
                {lang === 'ar' ? data.profile.arabicName : data.profile.fullName}
              </p>
              <p className="text-[11px] text-slate-500 truncate">1 BAC SM</p>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-[#FAF9F6]/85 backdrop-blur-md border-b border-[#E8EAF0] px-4 lg:px-8 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileMenuOpen(true)} className="lg:hidden p-2 rounded-xl bg-white border border-[#E8EAF0]" aria-label="Open menu">
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs text-slate-500 font-medium">{t.brandSub}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!data.isDemoData ? (
              <button onClick={handleLoadDemo} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200/60 text-xs font-medium transition">
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.loadDemo}</span>
                <span className="sm:hidden">Demo</span>
              </button>
            ) : (
              <button onClick={handleResetData} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 text-xs font-medium transition">
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.resetData}</span>
              </button>
            )}
            <button onClick={toggleLang} className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E8EAF0] text-xs font-semibold text-slate-700 hover:bg-slate-50">
              {lang === 'fr' ? 'AR' : 'FR'}
            </button>
          </div>
        </header>

        {data.isDemoData && (
          <div className="bg-amber-50/90 border-b border-amber-200 px-4 lg:px-8 py-2 flex items-center justify-between text-xs text-amber-900">
            <span className="flex items-center gap-2 font-medium">
              <Database className="w-3.5 h-3.5 text-amber-600" />
              {t.demoBanner}
            </span>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {renderView()}
        </main>
      </div>

      {authModalOpen && (
        <AuthModal
          lang={lang}
          isRtl={isRtl}
          sb={sb}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={async (newSession) => {
            setSession(newSession);
            setAuthModalOpen(false);
            await loadCloudData(newSession);
          }}
          onConfigureCloud={() => {
            setAuthModalOpen(false);
            setActiveTab('settings');
          }}
        />
      )}
    </div>
  );
}

function AuthModal({ lang, isRtl, sb, onClose, onSuccess, onConfigureCloud }) {
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!sb.enabled) {
      setError(isRtl ? 'يرجى إعداد رابط ومفتاح Supabase أولاً في الإعدادات أو ملف .env.' : "Configurez d'abord VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY.");
      return;
    }
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await sb.signIn(email.trim(), password);
        if (!res?.access_token) throw new Error(isRtl ? 'تعذر تسجيل الدخول.' : 'Impossible de se connecter.');
        await onSuccess(res);
      } else {
        const res = await sb.signUp(email.trim(), password);
        if (res?.access_token) {
          await onSuccess(res);
        } else {
          setInfo(isRtl ? 'تم إنشاء الحساب! تحققي من بريدك الإلكتروني لتأكيد الحساب ثم سجلي الدخول.' : 'Compte créé ! Vérifiez votre e-mail pour confirmer puis connectez-vous.');
          setMode('login');
        }
      }
    } catch (err) {
      setError(err.message || (isRtl ? 'حدث خطأ.' : 'Une erreur est survenue.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4" dir={isRtl ? 'rtl' : 'ltr'}>
      <Card className="w-full max-w-md p-6 space-y-5 relative shadow-xl">
        <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 absolute top-4 end-4" aria-label="Close">
          <X className="w-5 h-5 text-slate-500" />
        </button>

        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm">N</div>
            <h2 className="text-lg font-bold text-[#0F172A]">
              {mode === 'login' ? (isRtl ? 'تسجيل الدخول' : 'Connexion Cloud') : (isRtl ? 'إنشاء حساب' : 'Créer un compte')}
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            {isRtl
              ? 'زامني نقطك ودروسك بأمان بين الهاتف والحاسوب.'
              : 'Synchronisez vos notes et tâches entre téléphone et ordinateur.'}
          </p>
        </div>

        <div className="flex gap-2 p-1 rounded-xl bg-slate-100">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); setInfo(''); }}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition ${mode === 'login' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'}`}
          >
            {isRtl ? 'دخول' : 'Se connecter'}
          </button>
          <button
            type="button"
            onClick={() => { setMode('signup'); setError(''); setInfo(''); }}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition ${mode === 'signup' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'}`}
          >
            {isRtl ? 'حساب جديد' : 'Créer un compte'}
          </button>
        </div>

        {!sb.enabled && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2">
            <p className="font-medium">
              {isRtl ? 'Supabase غير مفعّل بعد.' : 'Supabase n’est pas encore configuré.'}
            </p>
            <button onClick={onConfigureCloud} className="font-bold underline">
              {isRtl ? 'فتح إعدادات السحابة' : 'Configurer dans Paramètres'}
            </button>
          </div>
        )}

        <ErrorBanner errors={error ? [error] : []} />
        {info && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nouhaila@example.com"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">{isRtl ? 'كلمة المرور' : 'Mot de passe'}</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !sb.enabled}
            className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition"
          >
            {loading
              ? (isRtl ? 'جاري التحميل...' : 'Chargement...')
              : mode === 'login'
                ? (isRtl ? 'تسجيل الدخول' : 'Se connecter')
                : (isRtl ? 'إنشاء الحساب' : 'Créer le compte')}
          </button>
        </form>
      </Card>
    </div>
  );
}

// ===========================================================================
// MODULE 15: MOUTAMADRIS DEDICATED PORTAL
// ===========================================================================

function MoutamadrisView({ data, setData, t, lang, onOpenSubject, onNavigate }) {
  const MOUTAMADRIS_URL = 'https://moutamadris.ma/%D8%A7%D9%88%D9%84%D9%89-%D8%A8%D8%A7%D9%83/';
  const isRtl = lang === 'ar';
  const [savedFeedback, setSavedFeedback] = useState(false);

  const handleSaveToLibrary = () => {
    const exists = (data.resources || []).some((r) => r.url === MOUTAMADRIS_URL);
    if (!exists) {
      setData((prev) => ({
        ...prev,
        resources: [
          {
            id: 'res_moutamadris_' + Date.now(),
            title: 'Moutamadris — 1 BAC Sciences Mathématiques',
            subjectId: 'all',
            type: 'Lien',
            url: MOUTAMADRIS_URL,
            comment: isRtl
              ? 'بوابة متمدرس: دروس، تمارين وفروض السنة الأولى باكالوريا علوم رياضية.'
              : 'Portail Moutamadris : cours, exercices et examens 1 BAC SM.',
            date: getTodayStr(),
          },
          ...(prev.resources || []),
        ],
      }));
    }
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Top Bar: Return to Dashboard + Header */}
      <div className="space-y-3">
        <button
          onClick={() => onNavigate('dashboard')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition"
        >
          <ArrowLeft className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
          {isRtl ? 'العودة إلى لوحة القيادة' : 'Retour au tableau de bord'}
        </button>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
                {isRtl ? 'متمدرس' : 'Moutamadris'}
              </h1>
              <Badge variant="indigo">1 BAC SM</Badge>
            </div>
            <p className="text-sm text-slate-500 mt-1">
              {isRtl ? 'مواردك التعليمية المغربية.' : 'Vos ressources éducatives marocaines.'}
            </p>
          </div>
          <button
            onClick={handleSaveToLibrary}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#E8EAF0] text-slate-700 text-xs font-semibold hover:bg-slate-50 transition self-start sm:self-auto"
          >
            {savedFeedback ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Library className="w-3.5 h-3.5 text-indigo-600" />}
            {savedFeedback
              ? (isRtl ? 'تم الحفظ في المكتبة' : 'Enregistré dans la bibliothèque')
              : (isRtl ? 'حفظ في المكتبة' : 'Sauvegarder')}
          </button>
        </div>
      </div>

      {/* Prominent Branded Hero Card — 1 Primary CTA + 1 Secondary Shortcut */}
      <Card className="relative overflow-hidden p-6 sm:p-8 bg-gradient-to-br from-[#0F172A] via-indigo-900 to-indigo-700 text-white border-0 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-4 max-w-2xl">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <span className="text-xl font-extrabold tracking-tight text-white">M</span>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-200">
                  Moutamadris.ma
                </p>
                <p className="text-xs text-indigo-100/90">
                  {isRtl ? 'منصة الموارد الدراسية المغربية • 1 BAC' : 'Portail éducatif marocain • 1 BAC SM'}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                {isRtl
                  ? 'دروس، تمارين وامتحانات السنة الأولى باكالوريا'
                  : 'Cours, exercices et examens 1 BAC Sciences Mathématiques'}
              </h2>
              <p className="text-sm text-indigo-100/90 leading-relaxed">
                {isRtl
                  ? 'ينفتح الموقع الخارجي في نافذة متصفح جديدة لتسهيل القراءة وتحميل الملفات.'
                  : "Le site externe s'ouvre dans un nouvel onglet de votre navigateur pour une lecture et un téléchargement confortables."}
              </p>
            </div>

            <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <a
                href={MOUTAMADRIS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white text-indigo-900 text-sm font-bold hover:bg-indigo-50 shadow-sm transition"
              >
                <ExternalLink className="w-4 h-4" />
                {isRtl ? 'الدخول إلى متمدرس' : 'Accéder à Moutamadris'}
              </a>
              <button
                onClick={() => onNavigate('resources')}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/10 text-white border border-white/20 text-sm font-medium hover:bg-white/20 transition"
              >
                <Library className="w-4 h-4" />
                {t.nav.resources}
              </button>
            </div>

            <p className="text-[11px] text-indigo-200/80" dir="ltr">
              https://moutamadris.ma/اولى-باك/
            </p>
          </div>

          <div className="hidden md:flex w-28 h-28 rounded-3xl bg-white/10 border border-white/15 items-center justify-center shrink-0">
            <GraduationCap className="w-14 h-14 text-white/90" />
          </div>
        </div>
      </Card>

      {/* Quick-Reference 1 BAC SM Subjects Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-slate-800">
            {isRtl ? 'موادك الدراسية (1 BAC SM)' : 'Vos matières (1 BAC SM)'}
          </h3>
          <span className="text-xs text-slate-500">
            {isRtl ? 'افتحي صفحة المادة' : 'Ouvrir la fiche matière'}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {data.subjects.map((sub) => (
            <Card key={sub.id} className="p-4 flex items-center justify-between gap-3 hover:border-indigo-200 transition">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: sub.color }} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800 truncate">
                    {isRtl ? sub.nameAr : sub.nameFr}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Coeff. {sub.coeff} • {t.categories[sub.category]}
                  </p>
                </div>
              </div>
              <button
                onClick={() => onOpenSubject(sub.id)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 border border-slate-200/70 text-[11px] font-semibold transition shrink-0"
              >
                {isRtl ? 'فتح' : 'Ouvrir'}
              </button>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

// ===========================================================================
// MODULE 16: SUBJECTS, GOALS, EXAMS, RESOURCES, STATS, NOTEBOOK, HABITS
// ===========================================================================

function DashboardView({ data, setData, t, lang, analytics, getSubjectName, onNavigate, onLoadDemo }) {
  const quoteIdx = new Date().getDate() % QUOTES[lang].length;
  const quote = QUOTES[lang][quoteIdx];
  const dateStr = new Date().toLocaleDateString(lang === 'ar' ? 'ar-MA' : 'fr-FR', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
  const aiReport = useMemo(() => generateRuleBasedAIReport(data, analytics, lang), [data, analytics, lang]);

  const todayTasks = data.tasks.filter((tk) => tk.deadline === getTodayStr() || tk.priority === 'high').slice(0, 5);
  const toggleTaskDone = (id) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((tk) => (tk.id === id ? { ...tk, status: tk.status === 'done' ? 'todo' : 'done' } : tk)),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 mb-1">{dateStr}</p>
          <h1 className="text-3xl font-bold tracking-tight text-[#0F172A]">{t.greeting}</h1>
          <p className="text-sm text-slate-500 mt-1 italic">« {quote} »</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => onNavigate('ai')} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-indigo-200 text-indigo-700 text-sm font-medium hover:bg-indigo-50 transition">
            <Brain className="w-4 h-4" />
            Nouhaila AI
          </button>
          <button onClick={() => onNavigate('pomodoro')} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 shadow-sm transition">
            <Timer className="w-4 h-4" />
            {t.nav.pomodoro}
          </button>
        </div>
      </div>

      {/* Nouhaila AI Quick Insight Strip */}
      <Card className="p-4 bg-gradient-to-r from-indigo-50/80 via-white to-violet-50/60 border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-indigo-700 uppercase tracking-wide">Nouhaila AI • Insight</p>
            <p className="text-sm text-slate-700 mt-0.5">{aiReport.summary}</p>
          </div>
        </div>
        <button onClick={() => onNavigate('ai')} className="text-xs font-semibold text-indigo-700 hover:underline shrink-0">
          {lang === 'ar' ? 'عرض التقرير الكامل ←' : 'Voir le plan →'}
        </button>
      </Card>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs text-slate-500 font-medium">{t.kpi.overallAvg}</p>
          <p className="text-2xl font-bold text-[#0F172A] mt-1">
            {analytics.overallAvg !== null ? `${analytics.overallAvg} / 20` : '—'}
          </p>
          <p className="text-[11px] text-indigo-600 mt-1 font-medium">
            {data.gradingConfig?.methodology === 'weighted' ? (lang === 'ar' ? 'مرجح' : 'Pondérée') : (lang === 'ar' ? 'بسيط' : 'Simple')}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 font-medium">{t.kpi.studyHours}</p>
          <p className="text-2xl font-bold text-[#0F172A] mt-1">{analytics.hoursThisWeek}h</p>
          <p className="text-[11px] text-slate-500 mt-1">/ {data.profile.weeklyStudyGoalHours || 14}h {lang === 'ar' ? 'هدف' : 'objectif'}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 font-medium">{t.kpi.dueCards}</p>
          <p className="text-2xl font-bold text-[#0F172A] mt-1">{analytics.dueFlashcardsCount}</p>
          <button onClick={() => onNavigate('revision')} className="text-[11px] text-indigo-600 mt-1 font-medium hover:underline">
            {lang === 'ar' ? 'ابدئي المراجعة' : 'Réviser maintenant'}
          </button>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 font-medium">{t.kpi.upcomingExams}</p>
          <p className="text-2xl font-bold text-[#0F172A] mt-1">{analytics.upcomingExams.length}</p>
          <p className="text-[11px] text-emerald-600 mt-1 font-medium">{analytics.productivityPct}% {t.kpi.productivity}</p>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-800">{lang === 'ar' ? 'تطور النقط' : 'Évolution des notes'}</h3>
            <button onClick={() => onNavigate('grades')} className="text-xs text-indigo-600 font-medium hover:underline">{t.nav.grades}</button>
          </div>
          {analytics.gradesEvolution.length === 0 ? (
            <EmptyState title={t.noData} subtitle={t.emptyHint} actionLabel={t.loadDemo} onAction={onLoadDemo} icon={TrendingUp} />
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.gradesEvolution}>
                  <defs>
                    <linearGradient id="indigoGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366F1" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis domain={[0, 20]} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="score" stroke="#6366F1" strokeWidth={2.5} fill="url(#indigoGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-800">{lang === 'ar' ? 'ساعات المراجعة الأسبوعية' : "Heures d'étude (7 jours)"}</h3>
            <button onClick={() => onNavigate('stats')} className="text-xs text-indigo-600 font-medium hover:underline">{t.nav.stats}</button>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.weeklyStudyChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="hours" fill="#818CF8" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Priorities & Upcoming Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h3 className="font-semibold text-slate-800 mb-3">{t.todayPriorities}</h3>
          {todayTasks.length === 0 ? (
            <EmptyState title={t.noData} subtitle={lang === 'ar' ? 'أضيفي مهامك في برنامج الدراسة.' : "Ajoutez vos tâches dans le planning d'étude."} icon={CheckCircle2} />
          ) : (
            <div className="space-y-2.5">
              {todayTasks.map((tk) => (
                <div key={tk.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50/70 border border-slate-100">
                  <button onClick={() => toggleTaskDone(tk.id)} className="text-indigo-600">
                    {tk.status === 'done' ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : <Circle className="w-5 h-5 text-slate-300" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium truncate ${tk.status === 'done' ? 'line-through text-slate-400' : 'text-slate-800'}`}>{tk.title}</p>
                    <p className="text-xs text-slate-500">{getSubjectName(tk.subjectId)} • {tk.duration} min</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h3 className="font-semibold text-slate-800 mb-3">{t.upcomingDeadlines}</h3>
          {analytics.upcomingExams.length === 0 ? (
            <EmptyState title={t.noData} subtitle={lang === 'ar' ? 'أضيفي امتحاناتك القادمة في مركز الامتحانات.' : "Ajoutez vos examens dans le centre d'examens."} icon={Calendar} />
          ) : (
            <div className="space-y-2.5">
              {analytics.upcomingExams.slice(0, 4).map((ex) => {
                const d = daysUntil(ex.date);
                return (
                  <div key={ex.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50/70 border border-slate-100">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{ex.title}</p>
                      <p className="text-xs text-slate-500">{getSubjectName(ex.subjectId)} • {ex.date}</p>
                    </div>
                    <Badge variant={d <= 5 ? 'rose' : 'indigo'}>{d === 0 ? (lang === 'ar' ? 'اليوم' : "Auj.") : `J-${d}`}</Badge>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

// ===========================================================================
// MODULE 10: NOUHAILA AI VIEW (PRIORITY 2)
// ===========================================================================

function NouhailaAIView({ data, t, lang, analytics, getSubjectName, onNavigate }) {
  const [copied, setCopied] = useState(false);
  const report = useMemo(() => generateRuleBasedAIReport(data, analytics, lang), [data, analytics, lang]);
  const hasServerAI = Boolean(data.cloudConfig?.aiProxyUrl);

  const handleCopyReport = () => {
    const text = [
      `NOUHAILA AI — ${lang === 'ar' ? 'تقرير الأداء الشخصي' : 'Rapport Académique Personnalisé'}`,
      `Date: ${getTodayStr()}`,
      '',
      report.summary,
      '',
      lang === 'ar' ? 'المواد التي تحتاج تركيزاً:' : 'Matières prioritaires:',
      ...report.weakRanked.map((w) => `- ${lang === 'ar' ? w.nameAr : w.nameFr}: ${w.avg}/20 (Gap: -${w.gap})`),
      '',
      lang === 'ar' ? 'الخطة الأسبوعية المقترحة:' : 'Répartition hebdomadaire recommandée:',
      ...report.weeklyPlan.map((p) => `- ${p.name}: ${p.hours}h`),
    ].join('\n');
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[#0F172A]">Nouhaila AI</h1>
            <Badge variant={hasServerAI ? 'emerald' : 'indigo'}>
              {hasServerAI ? 'Proxy Server Configured' : (lang === 'ar' ? 'محرك تحليل ذكي محلي' : 'Moteur Rule-Based Actif')}
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {lang === 'ar'
              ? 'تحليل حقيقي لبياناتك دون إرسال مفاتيح API من المتصفح.'
              : 'Analyse déterministe de vos données réelles (aucune clé API exposée côté client).'}
          </p>
        </div>
        <button onClick={handleCopyReport} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition">
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copied ? (lang === 'ar' ? 'تم النسخ!' : 'Copié !') : (lang === 'ar' ? 'نسخ التقرير' : 'Copier le rapport')}
        </button>
      </div>

      {/* Executive Summary */}
      <Card className="p-6 bg-gradient-to-br from-indigo-600 to-indigo-800 text-white">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-200 mb-1">
          {lang === 'ar' ? 'الملخص التنفيذي' : 'Diagnostic Exécutif'}
        </p>
        <p className="text-lg font-medium leading-relaxed">{report.summary}</p>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weak Subject Identification */}
        <Card className="p-5">
          <h3 className="font-semibold text-slate-800 mb-3 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-500" />
            {lang === 'ar' ? 'المواد التي تحتاج تعزيزاً (حسب الفارق والمعامل)' : 'Matières prioritaires (écart × coeff)'}
          </h3>
          {report.weakRanked.length === 0 ? (
            <EmptyState
              title={lang === 'ar' ? 'أداء ممتاز!' : 'Aucun retard critique'}
              subtitle={analytics.gradedSubjects.length === 0
                ? (lang === 'ar' ? 'أضيفي نقطك ليبدأ التحليل.' : 'Ajoutez vos notes pour lancer l\'analyse.')
                : (lang === 'ar' ? `جميع المواد المسجلة تحقق هدف ${report.target}/20.` : `Toutes vos matières évaluées atteignent l'objectif de ${report.target}/20.`)}
              icon={CheckCircle2}
            />
          ) : (
            <div className="space-y-2.5">
              {report.weakRanked.map((s) => (
                <div key={s.id} className="p-3 rounded-xl bg-amber-50/50 border border-amber-100 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{lang === 'ar' ? s.nameAr : s.nameFr}</p>
                    <p className="text-xs text-slate-500">Coeff {s.coeff} • {lang === 'ar' ? 'الفارق عن الهدف' : 'Écart cible'}: -{s.gap}</p>
                  </div>
                  <Badge variant="amber">{s.avg} / 20</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Chapter-level Recommendations */}
        <Card className="p-5">
          <h3 className="font-semibold text-slate-800 mb-3 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-600" />
            {lang === 'ar' ? 'الفصول المقترحة للمراجعة الآن' : 'Chapitres à prioriser'}
          </h3>
          {report.priorityChapters.length === 0 ? (
            <EmptyState title={t.noData} subtitle={lang === 'ar' ? 'لا توجد فصول تحتاج مراجعة حالياً.' : 'Aucun chapitre marqué « À réviser » ou « Non commencé ».'} icon={BookOpen} />
          ) : (
            <div className="space-y-2.5">
              {report.priorityChapters.map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">{c.title}</p>
                    <p className="text-xs text-slate-500">
                      {getSubjectName(c.subjectId)}
                      {c.examInDays !== null ? ` • ${lang === 'ar' ? 'امتحان بعد' : 'Examen'} J-${c.examInDays}` : ''}
                    </p>
                  </div>
                  <Badge variant={c.status === 'needs_revision' ? 'amber' : 'slate'}>
                    {c.status === 'needs_revision' ? (lang === 'ar' ? 'مراجعة' : 'À réviser') : (lang === 'ar' ? 'لم يبدأ' : 'Non commencé')}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Automated Weekly Study Plan */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-slate-800 flex items-center gap-2">
            <Zap className="w-4 h-4 text-indigo-600" />
            {lang === 'ar' ? 'التوزيع الأسبوعي الذكي المقترح' : 'Plan d\'étude hebdomadaire recommandé'}
          </h3>
          <span className="text-xs text-slate-500">{data.profile.weeklyStudyGoalHours || 14}h / {lang === 'ar' ? 'أسبوع' : 'sem.'}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {report.weeklyPlan.map((item) => (
            <div key={item.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                <span className="text-sm font-medium text-slate-800 truncate">{item.name}</span>
              </div>
              <span className="text-sm font-bold text-indigo-700">{item.hours}h</span>
            </div>
          ))}
        </div>
      </Card>

      {/* Exam Prep Strategies */}
      {report.examStrategies.length > 0 && (
        <Card className="p-5">
          <h3 className="font-semibold text-slate-800 mb-3">{lang === 'ar' ? 'استراتيجيات التحضير للامتحانات القادمة' : 'Stratégies d\'examens'}</h3>
          <div className="space-y-3">
            {report.examStrategies.map((ex) => (
              <div key={ex.id} className="p-3.5 rounded-xl bg-indigo-50/40 border border-indigo-100">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-bold text-indigo-900">{ex.title} ({ex.subjectName})</span>
                  <Badge variant={ex.daysLeft <= 5 ? 'rose' : 'indigo'}>J-{ex.daysLeft}</Badge>
                </div>
                <p className="text-xs text-slate-700">{ex.strategy}</p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

// ===========================================================================
// MODULE 11: GRADES VIEW (PRIORITY 1 — ACCURACY & SEMESTER FILTER)
// ===========================================================================

function GradesView({ data, setData, t, lang, getSubjectName }) {
  const [semesterFilter, setSemesterFilter] = useState('all');
  const [errors, setErrors] = useState([]);
  const [form, setForm] = useState({
    subjectId: 'math', name: '', score: '', maxScore: 20,
    assessmentCoeff: 1, semester: 'Semestre 1', date: getTodayStr(), comment: ''
  });

  const analytics = useMemo(() => computeAcademicAnalytics(data, semesterFilter), [data, semesterFilter]);

  const addGrade = (e) => {
    e.preventDefault();
    const errs = validateGradeInput(form);
    if (errs.length > 0) {
      setErrors(errs);
      return;
    }
    setErrors([]);
    setData((prev) => ({
      ...prev,
      grades: [...prev.grades, {
        id: 'g_' + Date.now(),
        ...form,
        score: Number(form.score),
        maxScore: Number(form.maxScore),
        assessmentCoeff: Number(form.assessmentCoeff),
      }],
    }));
    setForm({ ...form, name: '', score: '', comment: '' });
  };

  const deleteGrade = (id) => {
    setData((prev) => ({ ...prev, grades: prev.grades.filter((g) => g.id !== id) }));
  };

  const updateCoeff = (subId, val) => {
    const n = Number(val);
    if (Number.isNaN(n) || n <= 0) return;
    setData((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => (s.id === subId ? { ...s, coeff: n } : s)),
    }));
  };

  const visibleGrades = semesterFilter === 'all'
    ? data.grades
    : data.grades.filter((g) => (g.semester || 'Semestre 1') === semesterFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">{t.nav.grades}</h1>
          <p className="text-sm text-slate-500">
            {lang === 'ar' ? 'تطبيع تلقائي إلى /20 وحساب دقيق حسب المنهجية المختارة' : 'Normalisation /20 automatique & méthodologie configurable'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {['all', 'Semestre 1', 'Semestre 2'].map((sem) => (
            <button
              key={sem}
              onClick={() => setSemesterFilter(sem)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${semesterFilter === sem ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}
            >
              {sem === 'all' ? t.all : sem}
            </button>
          ))}
        </div>
      </div>

      {/* Methodology & Summary */}
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
        <div className="flex items-center gap-2 text-xs text-slate-700 font-medium">
          <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
          <span>{lang === 'ar' ? 'منهجية الحساب:' : 'Méthodologie :'}</span>
          <select
            value={data.gradingConfig?.methodology || 'weighted'}
            onChange={(e) => setData((prev) => ({ ...prev, gradingConfig: { ...prev.gradingConfig, methodology: e.target.value } }))}
            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
          >
            <option value="weighted">{lang === 'ar' ? 'مرجح بمعامل الفرض' : 'Moyenne pondérée par coeff. évaluation'}</option>
            <option value="simple">{lang === 'ar' ? 'معدل بسيط للفروض' : 'Moyenne simple des évaluations'}</option>
          </select>
        </div>
        <div className="text-[11px] text-amber-700 font-medium flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5" />
          {t.coeffNote}
        </div>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 border-indigo-200 bg-indigo-50/40">
          <p className="text-xs text-indigo-700 font-semibold">{t.estimatedAvg}</p>
          <p className="text-2xl font-bold text-indigo-900 mt-1">{analytics.overallAvg !== null ? `${analytics.overallAvg} / 20` : '—'}</p>
          <p className="text-[11px] text-indigo-600 mt-1">S1: {analytics.s1Overall ?? '—'} • S2: {analytics.s2Overall ?? '—'}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 font-medium">{t.officialAvg} (S1)</p>
            <Badge variant="emerald">Officiel</Badge>
          </div>
          <input
            value={data.profile.officialAverageS1 || ''}
            onChange={(e) => setData((prev) => ({ ...prev, profile: { ...prev.profile, officialAverageS1: e.target.value } }))}
            placeholder="ex: 16.50"
            className="mt-1 w-full text-xl font-bold text-slate-800 bg-transparent border-b border-dashed border-slate-300 focus:outline-none focus:border-indigo-500"
          />
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 font-medium">{t.bestSubject}</p>
          <p className="text-base font-bold text-emerald-700 mt-1 truncate">
            {analytics.bestSubject ? `${lang === 'ar' ? analytics.bestSubject.nameAr : analytics.bestSubject.nameFr} (${analytics.bestSubject.avg})` : '—'}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 font-medium">{t.weakestSubject}</p>
          <p className="text-base font-bold text-amber-700 mt-1 truncate">
            {analytics.weakestSubject ? `${lang === 'ar' ? analytics.weakestSubject.nameAr : analytics.weakestSubject.nameFr} (${analytics.weakestSubject.avg})` : '—'}
          </p>
        </Card>
      </div>

      {/* Add Grade Form */}
      <Card className="p-5 space-y-3">
        <h3 className="font-semibold text-slate-800">{lang === 'ar' ? 'إضافة نقطة جديدة' : 'Ajouter une évaluation'}</h3>
        <ErrorBanner errors={errors} />
        <form onSubmit={addGrade} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-8 gap-3">
          <select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
            {data.subjects.map((s) => <option key={s.id} value={s.id}>{lang === 'ar' ? s.nameAr : s.nameFr}</option>)}
          </select>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={lang === 'ar' ? 'اسم الفرض' : 'Nom du contrôle'} className="lg:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <input type="number" step="0.25" value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} placeholder={lang === 'ar' ? 'النقطة' : 'Note'} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <input type="number" value={form.maxScore} onChange={(e) => setForm({ ...form, maxScore: e.target.value })} placeholder="/20" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <input type="number" step="0.5" min="0.5" value={form.assessmentCoeff} onChange={(e) => setForm({ ...form, assessmentCoeff: e.target.value })} placeholder="Coeff" title="Coefficient de l'évaluation" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <select value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
            <option>Semestre 1</option>
            <option>Semestre 2</option>
          </select>
          <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700">{t.add}</button>
        </form>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h3 className="font-semibold text-slate-800 mb-3">{lang === 'ar' ? 'المعدل حسب المادة' : 'Moyennes par matière'}</h3>
          {analytics.gradedSubjects.length === 0 ? (
            <EmptyState title={t.noData} subtitle={t.emptyHint} icon={Award} />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.gradedSubjects.map((s) => ({ name: (lang === 'ar' ? s.nameAr : s.nameFr).slice(0, 10), avg: s.avg }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 20]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="avg" fill="#6366F1" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5 overflow-x-auto">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-slate-800">{lang === 'ar' ? 'المعاملات القابلة للتعديل' : 'Coefficients des matières'}</h3>
            <Badge variant="amber">{lang === 'ar' ? 'غير رسمي' : 'Personnalisable'}</Badge>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {analytics.subjectAverages.map((s) => (
              <div key={s.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 text-sm">
                <span className="font-medium truncate flex-1">{lang === 'ar' ? s.nameAr : s.nameFr}</span>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-indigo-700">{s.avg !== null ? `${s.avg}/20` : '—'}</span>
                  <input type="number" min="0.5" step="0.5" value={s.coeff} onChange={(e) => updateCoeff(s.id, e.target.value)} className="w-16 px-2 py-1 rounded-lg border border-slate-200 text-center text-xs bg-white" />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="p-5 overflow-x-auto">
        <h3 className="font-semibold text-slate-800 mb-3">{lang === 'ar' ? 'سجل النقط' : 'Historique des notes'}</h3>
        {visibleGrades.length === 0 ? (
          <EmptyState title={t.noData} subtitle={lang === 'ar' ? 'أضيفي أول نقطة من النموذج أعلاه.' : 'Ajoutez votre première note via le formulaire ci-dessus.'} />
        ) : (
          <table className="w-full text-sm text-start">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-xs">
                <th className="py-2 text-start">{lang === 'ar' ? 'المادة' : 'Matière'}</th>
                <th className="py-2 text-start">{lang === 'ar' ? 'الفرض' : 'Évaluation'}</th>
                <th className="py-2 text-start">{lang === 'ar' ? 'النقطة (/20)' : 'Note (/20)'}</th>
                <th className="py-2 text-start">Coeff.</th>
                <th className="py-2 text-start">{lang === 'ar' ? 'الدورة' : 'Semestre'}</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleGrades.map((g) => {
                const norm = Number(((g.score / (g.maxScore || 20)) * 20).toFixed(2));
                return (
                  <tr key={g.id}>
                    <td className="py-2.5 font-medium">{getSubjectName(g.subjectId)}</td>
                    <td className="py-2.5">{g.name}</td>
                    <td className="py-2.5 font-bold text-indigo-700">{g.score}/{g.maxScore} <span className="text-xs font-normal text-slate-400">({norm}/20)</span></td>
                    <td className="py-2.5 text-slate-600">×{g.assessmentCoeff || 1}</td>
                    <td className="py-2.5"><Badge>{g.semester || 'Semestre 1'}</Badge></td>
                    <td className="py-2.5 text-end">
                      <button onClick={() => deleteGrade(g.id)} className="text-slate-400 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

function SettingsView({
  data, setData, t, lang, onLoadDemo, onResetData, toggleLang,
  isCloudConfigured, session, syncStatus, syncError, lastSyncedAt,
  onOpenAuth, onLogout, onManualSync
}) {
  const fileRef = useRef(null);
  const [copiedSql, setCopiedSql] = useState(false);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nouhaila-academic-backup-${getTodayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        setData(migrateState(parsed));
      } catch (err) {
        console.error('Invalid JSON backup', err);
      }
    };
    reader.readAsText(file);
  };

  const updateProfile = (field, val) => setData((prev) => ({ ...prev, profile: { ...prev.profile, [field]: val } }));
  const updateCloud = (field, val) => setData((prev) => ({ ...prev, cloudConfig: { ...prev.cloudConfig, [field]: val } }));

  const copySql = () => {
    navigator.clipboard?.writeText(SUPABASE_SQL_SCHEMA);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">{t.nav.settings}</h1>
        <p className="text-sm text-slate-500">{lang === 'ar' ? 'الملف الشخصي، إعدادات Supabase السحابية، والنسخ الاحتياطي' : 'Profil, Supabase Cloud Sync & sauvegarde sécurisée'}</p>
      </div>

      <Card className="p-6 space-y-4">
        <h3 className="font-semibold text-slate-800">{lang === 'ar' ? 'الملف الشخصي وأهداف الدراسة' : 'Profil de Nouhaila & Objectifs'}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Nom complet</label>
            <input value={data.profile.fullName} onChange={(e) => updateProfile('fullName', e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">الاسم بالعربية</label>
            <input value={data.profile.arabicName} onChange={(e) => updateProfile('arabicName', e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">{lang === 'ar' ? 'هدف الساعات الأسبوعي' : 'Objectif hebdomadaire (heures)'}</label>
            <input type="number" min="1" value={data.profile.weeklyStudyGoalHours || 14} onChange={(e) => updateProfile('weeklyStudyGoalHours', Number(e.target.value) || 14)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">{lang === 'ar' ? 'هدف المعدل العام (/20)' : 'Objectif moyenne (/20)'}</label>
            <input type="number" step="0.5" min="1" max="20" value={data.gradingConfig?.targetAverage || 17} onChange={(e) => setData((prev) => ({ ...prev, gradingConfig: { ...prev.gradingConfig, targetAverage: Number(e.target.value) || 17 } }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          </div>
        </div>
        <button onClick={toggleLang} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-medium text-slate-700">
          <Globe className="w-4 h-4" />
          {lang === 'fr' ? 'Passer en Arabe (RTL)' : 'التبديل إلى الفرنسية (LTR)'}
        </button>
      </Card>

      {/* Supabase Cloud Adapter */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-slate-800 flex items-center gap-2">
            <Cloud className="w-4 h-4 text-indigo-600" />
            {lang === 'ar' ? 'المزامنة السحابية (Supabase)' : 'Cloud Sync (Supabase Auth & RLS)'}
          </h3>
          <Badge variant={session ? (syncStatus === 'error' ? 'rose' : 'emerald') : (isCloudConfigured ? 'indigo' : 'slate')}>
            {session
              ? (syncStatus === 'saving' ? 'Sauvegarde...' : syncStatus === 'loading' ? 'Chargement...' : syncStatus === 'error' ? 'Erreur' : 'Connecté')
              : (isCloudConfigured ? 'Prêt à connecter' : 'LocalStorage')}
          </Badge>
        </div>

        {syncError && <ErrorBanner errors={[syncError]} />}

        {session ? (
          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-emerald-900">{session.user?.email}</p>
              <p className="text-[11px] text-emerald-700">
                {lastSyncedAt
                  ? `${lang === 'ar' ? 'آخر مزامنة:' : 'Dernière synchro :'} ${new Date(lastSyncedAt).toLocaleString()}`
                  : (lang === 'ar' ? 'الحفظ التلقائي مفعّل' : 'Sauvegarde automatique active')}
              </p>
            </div>
            <div className="flex gap-2">
              <button onClick={onManualSync} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-50">
                <RefreshCw className="w-3.5 h-3.5" />
                {lang === 'ar' ? 'مزامنة' : 'Synchroniser'}
              </button>
              <button onClick={onLogout} className="px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-100">
                {lang === 'ar' ? 'خروج' : 'Déconnexion'}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={onOpenAuth} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition">
              <Cloud className="w-3.5 h-3.5" />
              {lang === 'ar' ? 'تسجيل الدخول / إنشاء حساب' : 'Se connecter / Créer un compte'}
            </button>
          </div>
        )}

        <p className="text-xs text-slate-500">
          {lang === 'ar'
            ? 'لا يتم تخزين أي مفاتيح سرية داخل الكود. استعملي متغيرات البيئة VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY أو أدخليها محلياً.'
            : 'Aucune clé secrète hardcodée. Utilisez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY (Vercel) ou saisissez-les ci-dessous pour tester.'}
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input value={data.cloudConfig?.supabaseUrl || ''} onChange={(e) => updateCloud('supabaseUrl', e.target.value)} placeholder="https://your-project.supabase.co" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <input type="password" value={data.cloudConfig?.supabaseAnonKey || ''} onChange={(e) => updateCloud('supabaseAnonKey', e.target.value)} placeholder="Supabase Anon Public Key" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={copySql} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700">
            {copiedSql ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <ShieldCheck className="w-3.5 h-3.5" />}
            {copiedSql ? (lang === 'ar' ? 'تم نسخ SQL!' : 'SQL copié !') : (lang === 'ar' ? 'نسخ مخطط SQL + RLS' : 'Copier le script SQL (RLS)')}
          </button>
        </div>
      </Card>

      <Card className="p-6 space-y-4">
        <h3 className="font-semibold text-slate-800">{lang === 'ar' ? 'إدارة البيانات والنسخ الاحتياطي' : 'Gestion des données & Sauvegarde'}</h3>
        <div className="flex flex-wrap gap-3">
          <button onClick={onLoadDemo} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-sm font-medium hover:bg-indigo-100">
            <Sparkles className="w-4 h-4" /> {t.loadDemo}
          </button>
          <button onClick={exportJson} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50">
            <Download className="w-4 h-4" /> {t.exportJson}
          </button>
          <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50">
            <Upload className="w-4 h-4" /> {t.importJson}
          </button>
          <input ref={fileRef} type="file" accept=".json" onChange={importJson} className="hidden" />
          <button onClick={onResetData} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-sm font-medium hover:bg-rose-100">
            <RotateCcw className="w-4 h-4" /> {t.resetData}
          </button>
        </div>
      </Card>
    </div>
  );
}
