import { useState, useEffect } from 'react';
import { AuthSession, Habit, HabitLog } from './types';
import LoginForm from './components/LoginForm';
import HabitChecklist from './components/HabitChecklist';
import HabitStats from './components/HabitStats';
import WellnessInsights from './components/WellnessInsights';
import FloatingAssistant from './components/FloatingAssistant';
import { Sparkles, Power, Award, Calendar, Layers, Activity } from 'lucide-react';
import { motion } from 'motion/react';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [activeTab, setActiveTab] = useState<'checklist' | 'insights'>('checklist');
  const [loading, setLoading] = useState(true);

  // Helper for floating assistant
  const todayStr = new Date().toISOString().split('T')[0];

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
        } as Habit);
      });
      // Sort in-memory safely to avoid Firestore indexing or missing property filtering issues
      items.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateA - dateB;
      });
      setHabits(items);
    } catch (err) {
      console.error('Error loading habits from Firestore:', err);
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
          mood: data.mood,
          notes: data.notes || '',
          score: Number(data.score) || 0,
        } as HabitLog);
      });
      // Sort in-memory descending by date
      items.sort((a, b) => b.date.localeCompare(a.date));
      setLogs(items);
    } catch (err) {
      console.error('Error loading habit logs from Firestore:', err);
    }
  };

  const loadAllData = async () => {
    setLoading(true);
    await fetchHabits();
    await fetchLogs();
    setLoading(false);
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
