export interface Habit {
  id: string;
  name: string;
  category: 'fitness' | 'mindfulness' | 'wellness' | 'hydration' | 'skin Care' | 'custom';
  icon: string;
  points: number; // weight of the activity
  targetFrequencyDays: number; // e.g. 7 means daily, 3 means 3 times a week
  createdAt: string;
}

export interface HabitLog {
  id: string;
  date: string; // YYYY-MM-DD
  completedHabitIds: string[]; // List of habit IDs checked off
  mood: string;
  notes?: string;
  score: number; // Completion percentage, e.g., 80
}

export interface TrendReport {
  id: string;
  dateGenerated: string;
  title: string;
  averageScorePercentage: number;
  energyLevels: string;
  summary: string;
  recommendations: string[];
  insights: string[];
}

export interface AuthSession {
  username: string;
  isAuthenticated: boolean;
  loginTime: string;
}

export const CATEGORY_METADATA: Record<
  string,
  { label: string; color: string; bg: string; text: string }
> = {
  fitness: { label: 'Fitness & Dance', color: '#f472b6', bg: 'bg-pink-100/50', text: 'text-pink-800' },
  mindfulness: { label: 'Mindfulness & Zen', color: '#fbcfe8', bg: 'bg-rose-100/40', text: 'text-rose-800' },
  hydration: { label: 'Hydration Refresh', color: '#38bdf8', bg: 'bg-sky-100/50', text: 'text-sky-800' },
  wellness: { label: 'Self Love & Study', color: '#c084fc', bg: 'bg-purple-100/50', text: 'text-purple-800' },
  'skin Care': { label: 'Skin Care & Sparkle', color: '#fbbf24', bg: 'bg-amber-100/50', text: 'text-amber-800' },
  custom: { label: 'Habits Custom', color: '#94a3b8', bg: 'bg-slate-100/50', text: 'text-slate-800' },
};
