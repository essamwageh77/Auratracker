import { useState, useEffect } from 'react';
import { TrendReport, HabitLog, Habit } from '../types';
import { Sparkles, RefreshCw, Feather, Heart, Compass, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, getDocs, doc, setDoc, query, orderBy } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

interface WellnessInsightsProps {
  logs: HabitLog[];
  habits: Habit[];
}

export default function WellnessInsights({ logs, habits }: WellnessInsightsProps) {
  const [report, setReport] = useState<TrendReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<TrendReport[]>([]);

  const fetchHistoryAndCurrent = async () => {
    try {
      const q = collection(db, 'reports');
      const querySnapshot = await getDocs(q);
      const items: TrendReport[] = [];
      querySnapshot.forEach((docSnap) => {
        items.push(docSnap.data() as TrendReport);
      });

      // Sort in-memory descending by dateGenerated
      items.sort((a, b) => new Date(b.dateGenerated).getTime() - new Date(a.dateGenerated).getTime());

      if (items.length > 0) {
        setReport(items[0]);
        setHistory(items);
      } else {
        setReport(null);
        setHistory([]);
      }
    } catch (err) {
      console.warn('Could not load insights history from Firestore:', err);
    }
  };

  useEffect(() => {
    fetchHistoryAndCurrent();
  }, [logs]);

  const generateReport = async () => {
    setIsLoading(true);
    setError('');
    try {
      const response = await fetch('/api/trends/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          habitLogs: logs,
          habits: habits,
        }),
      });
      const data = await response.json();
      if (response.ok && data.success) {
        const docRef = doc(db, 'reports', data.report.id);
        await setDoc(docRef, data.report);

        setReport(data.report);
        setHistory((prev) => [data.report, ...prev]);
      } else {
        setError(data.message || 'Analytics model could not run. Please verify your GEMINI_API_KEY.');
      }
    } catch (err) {
      console.error('Error generating and saving report:', err);
      setError('An error occurred while generating or saving the report. Check if your GEMINI_API_KEY is configured in Secrets.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="glass-panel p-6 rounded-3xl relative overflow-hidden flex flex-col justify-between">
      {/* Glow balls */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-pink-100/50 rounded-full blur-2xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-32 h-32 bg-peach-100/50 rounded-full blur-2xl pointer-events-none" />

      <div className="relative">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 id="insights-heading" className="text-lg font-bold font-display text-pink-950 uppercase tracking-wide">
              Weekly Harmony & AI Insights
            </h3>
            <p className="text-xs text-pink-700 font-medium">Smart holistic analysis customized for you</p>
          </div>
          
          <button
            id="btn-reanalyze"
            onClick={generateReport}
            disabled={isLoading}
            className="p-2 bg-white/60 hover:bg-white/80 border border-pink-100 rounded-xl text-pink-700 hover:text-pink-900 transition flex items-center justify-center cursor-pointer shadow-sm disabled:opacity-50"
            title="Generate custom weekly reflection report with Gemini"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {error && (
          <div className="p-3 mb-4 bg-red-100/60 border border-red-200 text-red-700 text-xs rounded-xl font-medium">
            <p className="font-bold mb-1">Failed to analyze:</p>
            <p>{error}</p>
            <p className="text-[10px] text-red-600 mt-2">
              Note: This utility utilizes the Gemini API. Please make sure <code className="bg-white/40 px-1 py-0.5 rounded text-red-800">GEMINI_API_KEY</code> is correctly supplied in the Secrets panel.
            </p>
          </div>
        )}

        <AnimatePresence mode="wait">
          {isLoading ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="py-12 flex flex-col items-center justify-center text-center space-y-4"
            >
              <div className="relative w-16 h-16">
                <span className="absolute inset-0 border-4 border-pink-100 border-t-pink-500 rounded-full animate-spin" />
                <Sparkles className="w-6 h-6 text-pink-500 absolute inset-0 m-auto animate-pulse" />
              </div>
              <div>
                <p className="text-pink-900 font-display font-semibold text-sm">Polishing your aura logs...</p>
                <p className="text-pink-600/70 text-xs mt-1">Gemini model is assembling modern wellness trends</p>
              </div>
            </motion.div>
          ) : report ? (
            <motion.div
              key="report-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              {/* Header metrics card */}
              <div className="bg-gradient-to-tr from-pink-100/60 to-rose-100/60 p-4 rounded-2xl border border-white/60">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs bg-white/70 py-1 px-2.5 rounded-full border border-pink-200 text-pink-900 font-semibold tracking-wide uppercase">
                    Aura: {report.energyLevels || 'Sparkling Zen'}
                  </span>
                  <span className="text-[10px] text-pink-600 font-bold">
                    Generated: {report.dateGenerated}
                  </span>
                </div>
                <h4 className="text-base font-bold font-display text-pink-950">
                  {report.title || 'Your Glowing Reflection'}
                </h4>
                <p className="text-xs text-pink-800/90 leading-relaxed mt-1 font-medium">
                  {report.summary}
                </p>
              </div>

              {/* Reflective insights */}
              <div>
                <h5 className="text-[11px] font-bold uppercase tracking-wider text-pink-900 mb-2 flex items-center space-x-1.5">
                  <Compass className="w-3.5 h-3.5 text-pink-600" />
                  <span>Aura Reflections ({report.insights?.length || 0})</span>
                </h5>
                <div className="space-y-1.5">
                  {report.insights?.map((ins, idx) => (
                    <div key={idx} className="p-2.5 bg-white/30 rounded-xl border border-white/40 flex items-start space-x-2 text-xs">
                      <span className="text-pink-500 mt-0.5">✦</span>
                      <p className="text-pink-950 font-medium leading-relaxed">{ins}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Actionable recommendations */}
              <div>
                <h5 className="text-[11px] font-bold uppercase tracking-wider text-pink-900 mb-2 flex items-center space-x-1.5">
                  <Heart className="w-3.5 h-3.5 text-pink-600" />
                  <span>Nurture & Custom Glow Recommendations</span>
                </h5>
                <div className="space-y-1.5">
                  {report.recommendations?.map((rec, idx) => (
                    <div key={idx} className="p-2.5 bg-pink-50/40 rounded-xl border border-pink-100/50 flex items-start space-x-2 text-xs">
                      <CheckCircle2 className="w-4 h-4 text-pink-500 shrink-0 mt-0.5" />
                      <p className="text-pink-950 font-medium leading-relaxed">{rec}</p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="empty-state"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-12 text-center space-y-4"
            >
              <div className="mx-auto w-12 h-12 bg-pink-50 rounded-full flex items-center justify-center text-pink-400">
                <Feather className="w-6 h-6 animate-pulse" />
              </div>
              <div className="max-w-[280px] mx-auto">
                <p className="text-pink-900 font-display font-semibold text-sm">No Smart Report Yet</p>
                <p className="text-pink-700/70 text-xs mt-1">
                  Once Asmaa checks off several rituals, click re-analyze to activate high energy Gemini predictions!
                </p>
              </div>

              <button
                id="btn-trigger-ai"
                onClick={generateReport}
                className="py-2.5 px-4 rounded-xl font-bold text-xs bg-white/70 hover:bg-white text-pink-900 border border-pink-200/80 shadow-xs cursor-pointer inline-flex items-center space-x-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Initialize AI Analysis</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {history.length > 1 && (
        <div className="mt-4 pt-3 border-t border-pink-100/50">
          <p className="text-[10px] font-bold uppercase tracking-wider text-pink-700/60 mb-2">
            History of Reports ({history.length})
          </p>
          <div className="flex space-x-2 overflow-x-auto pb-1">
            {history.map((hist, idx) => (
              <button
                id={`btn-history-${hist.id}`}
                key={hist.id}
                onClick={() => setReport(hist)}
                className={`py-1 px-2.5 rounded-lg text-[10px] font-semibold whitespace-nowrap border cursor-pointer shrink-0 transition ${
                  report?.id === hist.id
                    ? 'bg-pink-100/60 text-pink-900 border-pink-300'
                    : 'bg-white/40 text-pink-700/70 border-white/20'
                }`}
              >
                {hist.dateGenerated} - {hist.energyLevels || 'Sparkle'}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
