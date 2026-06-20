import { useMemo } from 'react';
import { HabitLog, Habit, CATEGORY_METADATA } from '../types';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  Legend,
  PieChart,
  Pie,
} from 'recharts';
import { Heart, Award, Sparkles, Flame, CheckCircle, CalendarDays, TrendingUp } from 'lucide-react';
import { motion } from 'motion/react';

interface HabitStatsProps {
  logs: HabitLog[];
  habits: Habit[];
}

export default function HabitStats({ logs, habits }: HabitStatsProps) {
  // 1. Core Analytics calculation
  const metrics = useMemo(() => {
    if (logs.length === 0) {
      return {
        avgScore: 0,
        totalCompletions: 0,
        bestDay: 'None',
        perfectDaysCount: 0,
        currentStreak: 0,
      };
    }

    const totalLogsCount = logs.length;
    const totalScoreSum = logs.reduce((acc, log) => acc + log.score, 0);
    const avgScore = Math.round(totalScoreSum / totalLogsCount);
    
    let totalCompletions = 0;
    let perfectDaysCount = 0;
    let bestDayScore = -1;
    let bestDayDate = 'None';

    logs.forEach((log) => {
      totalCompletions += log.completedHabitIds.length;
      if (log.score === 100) {
        perfectDaysCount++;
      }
      if (log.score > bestDayScore) {
        bestDayScore = log.score;
        bestDayDate = log.date;
      }
    });

    // Calculate completion streaks
    const sortedLogs = [...logs].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    let streak = 0;
    const todayStr = new Date().toISOString().split('T')[0];
    let checkDateStr = todayStr;
    
    // Streaks can be simple counting back of consecutive active log dates
    let uniqueDateStreak = 0;
    while (true) {
      const foundIdx = logs.find((l) => l.date === checkDateStr && l.completedHabitIds.length > 0);
      if (foundIdx) {
        uniqueDateStreak++;
        // Go 1 day back
        const d = new Date(checkDateStr);
        d.setDate(d.getDate() - 1);
        checkDateStr = d.toISOString().split('T')[0];
      } else {
        // If streak was check-starting but today didn't log yet, check yesterday to persist streak
        if (checkDateStr === todayStr) {
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          checkDateStr = yesterday.toISOString().split('T')[0];
          const foundYes = logs.find((l) => l.date === checkDateStr && l.completedHabitIds.length > 0);
          if (foundYes) {
            uniqueDateStreak++;
            const d = new Date(checkDateStr);
            d.setDate(d.getDate() - 1);
            checkDateStr = d.toISOString().split('T')[0];
            continue;
          }
        }
        break;
      }
    }

    return {
      avgScore,
      totalCompletions,
      bestDay: bestDayDate !== 'None' ? new Date(bestDayDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'None',
      perfectDaysCount,
      currentStreak: uniqueDateStreak || logs.filter(l => l.completedHabitIds.length > 0).length,
    };
  }, [logs]);

  // 2. Generate Daily Trend Chart Data (Last 7 Days)
  const chartTrendData = useMemo(() => {
    const dataMap: Record<string, number> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const str = d.toISOString().split('T')[0];
      dataMap[str] = 0; // Default score
    }

    // Populate with existing logs
    logs.forEach((log) => {
      if (dataMap[log.date] !== undefined) {
        dataMap[log.date] = log.score;
      }
    });

    return Object.entries(dataMap).map(([date, score]) => {
      const parts = date.split('-');
      return {
        dateStr: date,
        label: `${parts[1]}/${parts[2]}`, // MM/DD
        score,
      };
    }).sort((a, b) => a.dateStr.localeCompare(b.dateStr));
  }, [logs]);

  // 3. Category completions analysis
  const categoryChartData = useMemo(() => {
    const categoryCounts: Record<string, number> = {
      fitness: 0,
      mindfulness: 0,
      hydration: 0,
      wellness: 0,
      'skin Care': 0,
    };

    logs.forEach((log) => {
      log.completedHabitIds.forEach((hId) => {
        const foundHabit = habits.find((h) => h.id === hId);
        if (foundHabit && categoryCounts[foundHabit.category] !== undefined) {
          categoryCounts[foundHabit.category]++;
        }
      });
    });

    return Object.entries(categoryCounts).map(([key, value]) => {
      const meta = CATEGORY_METADATA[key] || CATEGORY_METADATA.custom;
      return {
        name: meta.label,
        value,
        fill: meta.color,
      };
    });
  }, [logs, habits]);

  return (
    <div className="space-y-6">
      {/* Bento Grid Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div whileHover={{ y: -2 }} className="glass-panel p-5 rounded-3xl flex items-center space-x-4">
          <div className="p-3 bg-pink-100 rounded-2xl text-pink-500">
            <Heart className="w-6 h-6 fill-current" />
          </div>
          <div>
            <p className="text-[10px] text-pink-700 font-bold uppercase tracking-wider">Average Compliance</p>
            <h3 className="text-2xl font-bold font-display text-pink-950 mt-0.5">{metrics.avgScore}%</h3>
          </div>
        </motion.div>

        <motion.div whileHover={{ y: -2 }} className="glass-panel p-5 rounded-3xl flex items-center space-x-4">
          <div className="p-3 bg-purple-100 rounded-2xl text-purple-500">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] text-pink-700 font-bold uppercase tracking-wider">Total Checked</p>
            <h3 className="text-2xl font-bold font-display text-pink-950 mt-0.5">{metrics.totalCompletions}</h3>
          </div>
        </motion.div>

        <motion.div whileHover={{ y: -2 }} className="glass-panel p-5 rounded-3xl flex items-center space-x-4">
          <div className="p-3 bg-amber-100 rounded-2xl text-amber-500">
            <CalendarDays className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] text-pink-700 font-bold uppercase tracking-wider">Perfect Days</p>
            <h3 className="text-2xl font-bold font-display text-pink-950 mt-0.5">{metrics.perfectDaysCount}</h3>
          </div>
        </motion.div>

        <motion.div whileHover={{ y: -2 }} className="glass-panel p-5 rounded-3xl flex items-center space-x-4">
          <div className="p-3 bg-rose-100 rounded-2xl text-rose-500 animate-pulse">
            <Flame className="w-6 h-6 fill-current" />
          </div>
          <div>
            <p className="text-[10px] text-pink-700 font-bold uppercase tracking-wider">Habit Streak</p>
            <h3 className="text-2xl font-bold font-display text-pink-950 mt-0.5">{metrics.currentStreak} Days</h3>
          </div>
        </motion.div>
      </div>

      {logs.length === 0 ? (
        <div className="glass-panel p-10 rounded-3xl text-center space-y-4">
          <div className="mx-auto w-16 h-16 bg-pink-100 rounded-full flex items-center justify-center text-pink-500">
            <Sparkles className="w-7 h-7" />
          </div>
          <div>
            <h4 className="text-lg font-bold font-display text-pink-950 uppercase tracking-wide">Ready for Asmaa</h4>
            <p className="text-xs text-pink-700/80 max-w-md mx-auto mt-1 font-medium">
              Daily habit checking populates the charts instantly. Complete your checklist to see your self-love aura index!
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Daily Score Line (Trend) */}
          <div className="lg:col-span-8 glass-panel p-6 rounded-3xl flex flex-col justify-between">
            <div>
              <h4 className="text-sm font-bold tracking-tight text-pink-950 font-display uppercase flex items-center space-x-1.5">
                <TrendingUp className="w-4 h-4 text-pink-600" />
                <span>Weekly Self-Love Score Curve</span>
              </h4>
              <p className="text-xs text-pink-700 mb-4 font-medium">Avg progress rate mapping for the past 7 days</p>
            </div>

            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="scoreGlow" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f472b6" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#fbcfe8" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="label" stroke="#be185d" tickLine={false} style={{ fontSize: '10px', fontWeight: 'bold' }} />
                  <YAxis domain={[0, 100]} stroke="#be185d" tickLine={false} style={{ fontSize: '10px' }} />
                  <Tooltip
                    contentStyle={{
                      background: 'rgba(255, 255, 255, 0.95)',
                      border: '1px solid #fbcfe8',
                      borderRadius: '16px',
                      fontSize: '11px',
                    }}
                    formatter={(value) => [`${value}% Done`, 'Rituals Progress']}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#f472b6"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#scoreGlow)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Category Distribution Chart */}
          <div className="lg:col-span-4 glass-panel p-6 rounded-3xl flex flex-col justify-between">
            <div>
              <h4 className="text-sm font-bold tracking-tight text-pink-950 font-display uppercase">Ritual Category Focus</h4>
              <p className="text-xs text-pink-700 mb-4 font-medium">Distribution of checked activities by area</p>
            </div>

            <div className="h-[210px] w-full flex items-center justify-center relative">
              {categoryChartData.some((c) => c.value > 0) ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryChartData.filter((c) => c.value > 0)}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={75}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {categoryChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} stroke="rgba(255,255,255,0.5)" strokeWidth={1} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: 'rgba(255, 255, 255, 0.95)',
                        border: '1px solid #fbcfe8',
                        borderRadius: '12px',
                        fontSize: '11.5px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-center text-xs text-pink-600/60 font-semibold p-4">
                  Check off some habits to activate distribution analysis!
                </div>
              )}
            </div>

            <div className="space-y-1.5 mt-2 max-h-[100px] overflow-y-auto pr-1">
              {categoryChartData.map((cat, index) => (
                <div key={index} className="flex items-center justify-between text-xs font-semibold">
                  <div className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.fill }} />
                    <span className="text-pink-950 font-medium">{cat.name}</span>
                  </div>
                  <span className="text-pink-600">{cat.value} completions</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
