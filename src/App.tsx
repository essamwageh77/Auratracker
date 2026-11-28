import { useState, useEffect } from 'react';
import { AuthSession, Habit, HabitLog, HABITS_STORAGE_KEY, HABITS_CUSTOMIZED_KEY, getLocalDateString } from './types';
import LoginForm from './components/LoginForm';
import HabitChecklist from './components/HabitChecklist';
import HabitStats from './components/HabitStats';
import WellnessInsights from './components/WellnessInsights';
import FloatingAssistant from './components/FloatingAssistant';
import { Sparkles, Power, Award, AlertTriangle, RefreshCw, Copy, Check } from 'lucide-react';
import { collection, getDocs, doc, setDoc } from 'firebase/firestore';
import { db, isFirestorePermissionError, getFirestoreErrorMessage } from './firebase';

const DEFAULT_STARTER_HABITS: Habit[] = [
  {
    id: 'hb_1',
    name: 'Morning Yoga Flow',
    category: 'fitness',
    icon: '🧘‍♀️',
    points: 15,
    targetFrequencyDays: 7,
    createdAt: '2026-06-17T00:00:00.000Z',
  },
  {
    id: 'hb_2',
    name: 'Dancing & Zumba',
    category: 'fitness',
    icon: '💃',
    points: 20,
    targetFrequencyDays: 3,
    createdAt: '2026-06-17T00:01:00.000Z',
  },
  {
    id: 'hb_3',
    name: 'Hydration (Drink 2L Water)',
    category: 'hydration',
    icon: '💧',
    points: 10,
    targetFrequencyDays: 7,
    createdAt: '2026-06-17T00:02:00.000Z',
  },
  {
    id: 'hb_4',
    name: 'Mindful Breathing',
    category: 'mindfulness',
    icon: '🧘',
    points: 15,
    targetFrequencyDays: 7,
    createdAt: '2026-06-17T00:03:00.000Z',
  },
  {
    id: 'hb_5',
    name: 'Glow Skin Care Routine',
    category: 'skin Care',
    icon: '✨',
    points: 15,
    targetFrequencyDays: 7,
    createdAt: '2026-06-17T00:04:00.000Z',
  },
  {
    id: 'hb_6',
    name: 'Read a motivating book',
    category: 'wellness',
    icon: '📖',
    points: 10,
    targetFrequencyDays: 5,
    createdAt: '2026-06-17T00:05:00.000Z',
  },
];

const FIRESTORE_RULES_SNIPPET = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }
    function isValidId(id) {
      return id is string && id.size() > 0 && id.size() <= 128 && id.matches('^[a-zA-Z0-9_\\\\-]+$');
    }
    function isValidHabit(data) {
      return data.keys().hasAll(['name', 'category', 'icon', 'points', 'targetFrequencyDays', 'createdAt'])
        && data.keys().hasOnly(['id', 'name', 'category', 'icon', 'points', 'targetFrequencyDays', 'createdAt', 'subTasks'])
        && data.name is string && data.name.size() > 0 && data.name.size() <= 120
        && data.category in ['fitness', 'mindfulness', 'wellness', 'hydration', 'skin Care', 'custom']
        && data.icon is string && data.icon.size() > 0 && data.icon.size() <= 16
        && data.points is number && data.points >= 1 && data.points <= 50
        && data.targetFrequencyDays is number && data.targetFrequencyDays >= 1 && data.targetFrequencyDays <= 31
        && data.createdAt is string && data.createdAt.size() > 0 && data.createdAt.size() <= 64
        && (!('subTasks' in data) || (data.subTasks is list && data.subTasks.size() <= 30));
    }
    function isValidHabitLog(data) {
      return data.keys().hasAll(['date', 'completedHabitIds', 'mood', 'score'])
        && data.keys().hasOnly(['id', 'date', 'completedHabitIds', 'completedSubTasks', 'mood', 'notes', 'score'])
        && data.date is string && data.date.size() == 10
        && data.completedHabitIds is list && data.completedHabitIds.size() <= 100
        && (!('completedSubTasks' in data) || data.completedSubTasks is map)
        && data.mood is string && data.mood.size() > 0 && data.mood.size() <= 64
        && (!('notes' in data) || (data.notes is string && data.notes.size() <= 1000))
        && data.score is number && data.score >= 0 && data.score <= 100;
    }
    function isValidReport(data) {
      return data.keys().hasAll(['id', 'dateGenerated', 'title', 'averageScorePercentage', 'energyLevels', 'summary', 'recommendations', 'insights'])
        && data.keys().hasOnly(['id', 'dateGenerated', 'title', 'averageScorePercentage', 'energyLevels', 'summary', 'recommendations', 'insights'])
        && data.id is string && data.id.size() > 0 && data.id.size() <= 128
        && data.dateGenerated is string && data.dateGenerated.size() > 0 && data.dateGenerated.size() <= 64
        && data.title is string && data.title.size() > 0 && data.title.size() <= 200
        && data.averageScorePercentage is number && data.averageScorePercentage >= 0 && data.averageScorePercentage <= 100
        && data.energyLevels is string && data.energyLevels.size() > 0 && data.energyLevels.size() <= 150
        && data.summary is string && data.summary.size() > 0 && data.summary.size() <= 4000
        && data.recommendations is list && data.recommendations.size() <= 20
        && data.insights is list && data.insights.size() <= 20;
    }
    match /test/connection {
      allow get: if true;
    }
    match /habits/{habitId} {
      allow read: if true;
      allow create, update: if isValidId(habitId) && isValidHabit(request.resource.data);
      allow delete: if isValidId(habitId);
    }
    match /habitLogs/{logDate} {
      allow read: if true;
      allow create, update: if isValidId(logDate) && isValidHabitLog(request.resource.data);
      allow delete: if isValidId(logDate);
    }
    match /reports/{reportId} {
      allow read: if true;
      allow create, update: if isValidId(reportId) && isValidReport(request.resource.data);
      allow delete: if isValidId(reportId);
    }
  }
}`;

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [activeTab, setActiveTab] = useState<'checklist' | 'insights'>('checklist');
  const [loading, setLoading] = useState(true);
  const [firestoreWarning, setFirestoreWarning] = useState<string | null>(null);
  const [usingLocalFallback, setUsingLocalFallback] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);

  // Helper for floating assistant (tracks local day and updates automatically when a new day starts)
  const [todayStr, setTodayStr] = useState<string>(() => getLocalDateString());

  useEffect(() => {
    const syncToday = () => {
      const current = getLocalDateString();
      setTodayStr((prev) => (prev !== current ? current : prev));
    };

    const interval = setInterval(syncToday, 60000);
    window.addEventListener('focus', syncToday);
    document.addEventListener('visibilitychange', syncToday);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', syncToday);
      document.removeEventListener('visibilitychange', syncToday);
    };
  }, []);

  const fetchHabits = async () => {
    try {
      const q = collection(db, 'habits');
      const querySnapshot = await getDocs(q);
      const items: Habit[] = [];
      querySnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        items.push({
          id: docSnap.id,
          name: data.name,
          category: data.category,
          icon: data.icon,
          points: Number(data.points) || 0,
          targetFrequencyDays: Number(data.targetFrequencyDays) || 7,
          createdAt: data.createdAt,
          ...(Array.isArray(data.subTasks) ? { subTasks: data.subTasks } : {}),
        } as Habit);
      });
      if (items.length === 0 && !localStorage.getItem('auratrack_firestore_seeded')) {
        let seedSource: Habit[] = DEFAULT_STARTER_HABITS;
        const localSaved = localStorage.getItem(HABITS_STORAGE_KEY);
        if (localSaved) {
          try {
            const parsed = JSON.parse(localSaved);
            if (Array.isArray(parsed) && parsed.length > 0) {
              seedSource = parsed;
            }
          } catch {
            // Fall back to default habits
          }
        } else {
          try {
            const res = await fetch('/api/habits');
            const apiData = await res.json();
            if (res.ok && apiData.success && Array.isArray(apiData.habits) && apiData.habits.length > 0) {
              seedSource = apiData.habits;
            }
          } catch {
            // Use DEFAULT_STARTER_HABITS
          }
        }

        for (const h of seedSource) {
          const { id, ...rest } = h;
          const safeId = id || 'hb_' + Math.random().toString(36).substr(2, 9);
          await setDoc(doc(db, 'habits', safeId), {
            name: rest.name,
            category: rest.category,
            icon: rest.icon,
            points: Number(rest.points) || 10,
            targetFrequencyDays: Number(rest.targetFrequencyDays) || 7,
            createdAt: rest.createdAt || new Date().toISOString(),
            ...(Array.isArray(rest.subTasks) && rest.subTasks.length > 0 ? { subTasks: rest.subTasks } : {}),
          });
          items.push({ ...rest, id: safeId });
        }
        localStorage.setItem('auratrack_firestore_seeded', 'true');
      }

      items.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateA - dateB;
      });
      setHabits(items);
      localStorage.setItem(HABITS_STORAGE_KEY, JSON.stringify(items));
      setFirestoreWarning(null);
      setUsingLocalFallback(false);
    } catch (err) {
      if (isFirestorePermissionError(err)) {
        console.warn('Firestore permission denied while loading habits; using local storage fallback.', err);
        setFirestoreWarning(getFirestoreErrorMessage(err, 'Firestore permission denied.'));
        setUsingLocalFallback(true);

        const isCustomized = localStorage.getItem(HABITS_CUSTOMIZED_KEY) === 'true';
        const saved = localStorage.getItem(HABITS_STORAGE_KEY);
        if (isCustomized && saved) {
          try {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
              setHabits(parsed);
              return;
            }
          } catch {
            // Fall through to server fetch if local cache is corrupted
          }
        }

        try {
          const res = await fetch('/api/habits');
          const data = await res.json();
          if (res.ok && data.success && Array.isArray(data.habits)) {
            setHabits(data.habits);
            localStorage.setItem(HABITS_STORAGE_KEY, JSON.stringify(data.habits));
            return;
          }
        } catch {
          // Static hosting fallback via localStorage
        }
        if (saved) {
          setHabits(JSON.parse(saved));
        }
      } else {
        console.warn('Could not load habits from Firestore:', err);
        setFirestoreWarning(getFirestoreErrorMessage(err, 'Unable to load habits from Firestore.'));
      }
    }
  };

  const fetchLogs = async () => {
    try {
      const q = collection(db, 'habitLogs');
      const querySnapshot = await getDocs(q);
      const items: HabitLog[] = [];
      querySnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        items.push({
          id: docSnap.id,
          date: data.date,
          completedHabitIds: data.completedHabitIds || [],
          completedSubTasks: data.completedSubTasks || {},
          mood: data.mood,
          notes: data.notes || '',
          score: Number(data.score) || 0,
        } as HabitLog);
      });
      items.sort((a, b) => b.date.localeCompare(a.date));
      setLogs(items);
    } catch (err) {
      if (isFirestorePermissionError(err)) {
        console.warn('Firestore permission denied while loading habit logs; using local server storage fallback.', err);
        setFirestoreWarning(getFirestoreErrorMessage(err, 'Firestore permission denied.'));
        setUsingLocalFallback(true);
        try {
          const res = await fetch('/api/habit-logs');
          const data = await res.json();
          if (res.ok && data.success && Array.isArray(data.habitLogs)) {
            const items: HabitLog[] = [...data.habitLogs].sort((a: HabitLog, b: HabitLog) =>
              b.date.localeCompare(a.date)
            );
            setLogs(items);
            return;
          }
        } catch {
          // Static hosting fallback via localStorage
        }
        const saved = localStorage.getItem('auratrack_local_logs');
        if (saved) {
          setLogs(JSON.parse(saved));
        }
      } else {
        console.warn('Could not load habit logs from Firestore:', err);
      }
    }
  };

  const loadAllData = async () => {
    setLoading(true);
    await fetchHabits();
    await fetchLogs();
    setLoading(false);
  };

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(FIRESTORE_RULES_SNIPPET);
      setCopiedRules(true);
      setTimeout(() => setCopiedRules(false), 2500);
    } catch {
      // Clipboard API unavailable
    }
  };

  useEffect(() => {
    // Persistent sessions
    const stored = localStorage.getItem('auratrack_session');
    if (stored) {
      try {
        setSession(JSON.parse(stored));
      } catch (e) {
        // Safe skip
      }
    } else {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session?.isAuthenticated) {
      loadAllData();
    } else {
      setLoading(false);
    }
  }, [session]);

  const handleLoginSuccess = (newSession: AuthSession) => {
    setSession(newSession);
    localStorage.setItem('auratrack_session', JSON.stringify(newSession));
  };

  const handleLogout = () => {
    setSession(null);
    localStorage.removeItem('auratrack_session');
  };

  if (!session?.isAuthenticated) {
    return <LoginForm onSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen pb-16 relative">
      <FloatingAssistant habits={habits} logs={logs} selectedDate={todayStr} />
      {/* Dynamic Background Glass Bubble details */}
      <div className="absolute top-20 left-[10%] w-72 h-72 bg-pink-200/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-20 right-[10%] w-96 h-96 bg-purple-200/20 rounded-full blur-3xl pointer-events-none" />

      {/* Header element */}
      <header id="app-main-header" className="max-w-7xl mx-auto px-4 py-4 md:py-6">
        <div className="glass-panel p-4 rounded-3xl flex items-center justify-between shadow-xs">
          {/* Logo brand */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-tr from-pink-300 to-rose-400 rounded-2xl flex items-center justify-center text-white shadow-md font-bold text-lg">
              ✨
            </div>
            <div>
              <h2 className="text-xl font-bold font-display tracking-tight text-pink-900 leading-none">
                AuraTrack
              </h2>
              <span className="text-[10px] text-pink-600/80 uppercase font-semibold tracking-widest mt-0.5 block">
                Chic Activities & Habits Tracker
              </span>
            </div>
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center space-x-2 md:space-x-4">
            <div className="hidden sm:flex bg-white/40 border border-white/60 p-1.5 rounded-2xl space-x-1">
              <button
                id="btn-tab-checklist"
                onClick={() => setActiveTab('checklist')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition duration-200 cursor-pointer ${
                  activeTab === 'checklist'
                    ? 'bg-white text-pink-900 shadow-xs'
                    : 'text-pink-700 hover:text-pink-900 hover:bg-white/30'
                }`}
              >
                Habit Daily Checklists
              </button>
              <button
                id="btn-tab-insights"
                onClick={() => setActiveTab('insights')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition duration-200 cursor-pointer ${
                  activeTab === 'insights'
                    ? 'bg-white text-pink-900 shadow-xs'
                    : 'text-pink-700 hover:text-pink-900 hover:bg-white/30'
                }`}
              >
                AI Insights & Reflections ({logs.length})
              </button>
            </div>

            {/* Profile Pill & Secure logout button */}
            <div className="flex items-center space-x-2">
              <div className="bg-gradient-to-tr from-pink-100 to-rose-200/60 border border-pink-200/50 py-1.5 px-3.5 rounded-2xl text-xs font-bold text-pink-900 flex items-center space-x-1.5 shadow-2xs">
                <span className="w-2 h-2 bg-pink-500 rounded-full animate-ping" />
                <span>Hi, {session.username}!</span>
              </div>
              <button
                id="btn-action-logout"
                onClick={handleLogout}
                className="p-2.5 bg-white/50 hover:bg-rose-100 text-pink-800 hover:text-rose-600 border border-pink-100 rounded-2xl transition cursor-pointer shadow-3xs"
                title="Logout of prototype access"
              >
                <Power className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Tab switcher */}
        <div className="sm:hidden flex bg-white/40 border border-white/50 p-1.5 mt-3 rounded-2xl space-x-1">
          <button
            id="btn-mobile-tab-checklist"
            onClick={() => setActiveTab('checklist')}
            className={`flex-1 py-2.5 rounded-xl text-xs font-bold text-center transition cursor-pointer ${
              activeTab === 'checklist'
                ? 'bg-white text-pink-900'
                : 'text-pink-700 hover:text-pink-900'
            }`}
          >
            Daily Checklists
          </button>
          <button
            id="btn-mobile-tab-insights"
            onClick={() => setActiveTab('insights')}
            className={`flex-1 py-2.5 rounded-xl text-xs font-bold text-center transition cursor-pointer ${
              activeTab === 'insights'
                ? 'bg-white text-pink-900'
                : 'text-pink-700 hover:text-pink-900'
            }`}
          >
            AI Insights ({logs.length})
          </button>
        </div>
      </header>

      {/* Main Container Grid */}
      <main className="max-w-7xl mx-auto px-4 mt-2">
        {loading ? (
          <div className="py-24 text-center">
            <span className="border-4 border-pink-200 border-t-pink-600 rounded-full w-10 h-10 animate-spin inline-block mb-3" />
            <p className="text-pink-900 font-display font-medium text-sm">Aligning your universe...</p>
          </div>
        ) : (
          <div className="space-y-6">
            {firestoreWarning && (
              <div className="glass-panel p-4 rounded-2xl border border-amber-200/80 bg-amber-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start space-x-2.5 text-xs text-amber-950">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Cloud Sync Paused — Using Local Backup Mode</p>
                    <p className="text-amber-800/90 mt-0.5 leading-relaxed">
                      {firestoreWarning} Your changes are saved locally in the meantime.
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyRules}
                    className="py-1.5 px-3 rounded-xl bg-white/80 hover:bg-white border border-amber-200 text-[11px] font-bold text-amber-900 flex items-center space-x-1 cursor-pointer transition"
                  >
                    {copiedRules ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedRules ? 'Rules Copied' : 'Copy Rules'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={loadAllData}
                    className="py-1.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold flex items-center space-x-1 cursor-pointer transition shadow-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retry Sync</span>
                  </button>
                </div>
              </div>
            )}

            {/* 1. Global Habits Metrics / Interactive Dashboard is always rendering on top for high visual energy */}
            <section id="section-global-stats">
              <HabitStats logs={logs} habits={habits} />
            </section>

            {/* 2. Primary Tabs views */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {activeTab === 'checklist' ? (
                <>
                  {/* Left segment - Checklist daily logger */}
                  <section id="checklist-logger-area" className="lg:col-span-8">
                    <HabitChecklist
                      habits={habits}
                      logs={logs}
                      onRefreshHabits={fetchHabits}
                      onRefreshLogs={fetchLogs}
                      useLocalFallback={usingLocalFallback}
                    />
                  </section>

                  {/* Right segment - Cute Guide / Activity score definitions */}
                  <section id="info-side-card" className="lg:col-span-4 space-y-4">
                    <div className="glass-panel p-6 rounded-3xl relative overflow-hidden">
                      <div className="absolute top-0 right-0 w-16 h-16 bg-pink-100/40 rounded-full blur-xl" />
                      <h4 className="font-bold text-pink-950 font-display text-sm uppercase tracking-wide flex items-center space-x-1">
                        <Award className="w-4 h-4 text-pink-500" />
                        <span>Aura Level Guide</span>
                      </h4>
                      <p className="text-xs text-pink-700 leading-relaxed mt-1 font-medium">
                        Each habit is assigned custom "Aura Points" representing physical, mental, or wellness investment. 
                        Completing weighted habits pushes today's Aura index closer to 100%!
                      </p>

                      <div className="mt-4 space-y-2.5">
                        <div className="flex items-center space-x-2 text-xs">
                          <span className="text-base">🧘‍♀️</span>
                          <span className="text-pink-900 font-bold">Fitness & Dance (20 pts)</span>
                        </div>
                        <div className="flex items-center space-x-2 text-xs">
                          <span className="text-base">✨</span>
                          <span className="text-pink-900 font-bold">Self-Love & Skin Care (15 pts)</span>
                        </div>
                        <div className="flex items-center space-x-2 text-xs">
                          <span className="text-base">🧘</span>
                          <span className="text-pink-900 font-bold">Mindfulness & Zen (15 pts)</span>
                        </div>
                        <div className="flex items-center space-x-2 text-xs">
                          <span className="text-base">💧</span>
                          <span className="text-pink-900 font-bold">Hydration Refresh (10 pts)</span>
                        </div>
                      </div>
                    </div>

                    <div className="glass-panel p-6 rounded-3xl">
                      <h4 className="font-bold text-pink-950 font-display text-sm uppercase tracking-wide flex items-center space-x-1">
                        <Sparkles className="w-4 h-4 text-pink-500" />
                        <span>Chic Sparkle Tips</span>
                      </h4>
                      <p className="text-xs text-pink-700/90 leading-relaxed mt-1.5 font-medium">
                        "Your consistency is your superpower, Asmaa. Small micro-habits spark the absolute highest and most gorgeous glow." 🌸
                      </p>
                    </div>
                  </section>
                </>
              ) : (
                /* Gemini AI Trend report view */
                <section id="insights-report-area" className="lg:col-span-12">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-8">
                      <WellnessInsights logs={logs} habits={habits} />
                    </div>
                    
                    <div className="lg:col-span-4 space-y-4">
                      <div className="glass-panel p-6 rounded-3xl bg-pink-50/50">
                        <h4 className="font-bold text-pink-950 font-display text-sm uppercase tracking-wide">
                          How AI Insights work
                        </h4>
                        <p className="text-xs text-pink-800 leading-relaxed mt-1.5 font-semibold">
                          The AuraTrack smart model assesses completed checklists, self-care comments, and mood variables. It then synthesizes customized feminine wellness, dance, and mindfulness alignment strategies!
                        </p>
                      </div>
                      
                      <div className="glass-panel p-6 rounded-3xl border-purple-100">
                        <h5 className="font-bold text-pink-950 text-xs uppercase tracking-wide">Consistency Badges</h5>
                        <div className="flex flex-wrap gap-2 mt-3">
                          <span className="py-1 px-3 bg-white/60 border border-pink-100 rounded-lg text-[10px] font-bold text-pink-900 text-center flex items-center space-x-1">
                            <span>🧘‍♀️</span> <span>Vinyasa Flow</span>
                          </span>
                          <span className="py-1 px-3 bg-white/60 border border-pink-100 rounded-lg text-[10px] font-bold text-pink-900 text-center flex items-center space-x-1">
                            <span>💃</span> <span>Zumba Queen</span>
                          </span>
                          <span className="py-1 px-3 bg-white/60 border border-pink-100 rounded-lg text-[10px] font-bold text-pink-900 text-center flex items-center space-x-1">
                            <span>💧</span> <span>Hydrated Bloom</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Styled Footer */}
      <footer className="mt-16 text-center text-[11px] text-pink-600/75 font-semibold">
        <p>AuraTrack Project • Designed beautifully with responsive glassmorphism for Asmaa</p>
      </footer>
    </div>
  );
}
