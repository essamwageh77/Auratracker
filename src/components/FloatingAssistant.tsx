import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Heart } from 'lucide-react';
import { Habit, HabitLog } from '../types';

interface FloatingAssistantProps {
  habits: Habit[];
  logs: HabitLog[];
  selectedDate: string;
}

const AnimatedCat = () => {
  return (
    <div className="relative w-16 h-16 pointer-events-none">
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-md"
      >
        {/* Shadow */}
        <circle cx="50" cy="85" r="30" fill="black" fillOpacity="0.05" />
        
        {/* Tail */}
        <motion.path
          d="M75 75C85 75 90 65 90 55"
          stroke="#ff85a1"
          strokeWidth="8"
          strokeLinecap="round"
          animate={{ rotate: [0, 10, 0, -10, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          style={{ originX: "75px", originY: "75px" }}
        />

        {/* Ears */}
        <motion.path
          d="M30 35L20 15L45 30"
          fill="#ff85a1"
          animate={{ rotate: [0, -5, 0] }}
          transition={{ duration: 4, repeat: Infinity }}
          style={{ originX: "40px", originY: "30px" }}
        />
        <motion.path
          d="M70 35L80 15L55 30"
          fill="#ff85a1"
          animate={{ rotate: [0, 5, 0] }}
          transition={{ duration: 4, repeat: Infinity, delay: 0.5 }}
          style={{ originX: "60px", originY: "30px" }}
        />

        {/* Body/Head */}
        <path
          d="M50 85C70 85 85 70 85 50C85 30 70 15 50 15C30 15 15 30 15 50C15 70 30 85 50 85Z"
          fill="white"
        />
        <path
          d="M50 85C70 85 85 70 85 50C85 30 70 15 50 15C30 15 15 30 15 50C15 70 30 85 50 85Z"
          fill="#fff1f4"
          fillOpacity="0.5"
        />

        {/* Face markings */}
        <ellipse cx="50" cy="50" rx="35" ry="32" fill="white" />

        {/* Eyes */}
        <g>
          <motion.circle
            cx="35"
            cy="45"
            r="4"
            fill="#475569"
            animate={{ scaleY: [1, 0.1, 1] }}
            transition={{ duration: 3, repeat: Infinity, repeatDelay: 4 }}
          />
          <motion.circle
            cx="65"
            cy="45"
            r="4"
            fill="#475569"
            animate={{ scaleY: [1, 0.1, 1] }}
            transition={{ duration: 3, repeat: Infinity, repeatDelay: 4 }}
          />
        </g>

        {/* Nose & Mouth */}
        <path
          d="M48 55L52 55L50 58Z"
          fill="#ff85a1"
        />
        <path
          d="M45 62C45 62 47 65 50 65C53 65 55 62 55 62"
          stroke="#ff85a1"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Blush */}
        <circle cx="28" cy="55" r="4" fill="#ff85a1" fillOpacity="0.2" />
        <circle cx="72" cy="55" r="4" fill="#ff85a1" fillOpacity="0.2" />

        {/* Whiskers */}
        <line x1="25" y1="50" x2="10" y2="48" stroke="#ff85a1" strokeWidth="1" strokeOpacity="0.5" />
        <line x1="25" y1="55" x2="10" y2="58" stroke="#ff85a1" strokeWidth="1" strokeOpacity="0.5" />
        <line x1="75" y1="50" x2="90" y2="48" stroke="#ff85a1" strokeWidth="1" strokeOpacity="0.5" />
        <line x1="75" y1="55" x2="90" y2="58" stroke="#ff85a1" strokeWidth="1" strokeOpacity="0.5" />
      </svg>
      
      {/* Floating Sparkles around the cat */}
      <motion.div
        animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 2, repeat: Infinity }}
        className="absolute -top-2 left-0 text-yellow-400"
      >
        <Sparkle size={12} />
      </motion.div>
    </div>
  );
};

const Sparkle = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 0L14.59 9.41L24 12L14.59 14.59L12 24L9.41 14.59L0 12L9.41 9.41L12 0Z" />
  </svg>
);

export default function FloatingAssistant({ habits, logs, selectedDate }: FloatingAssistantProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [message, setMessage] = useState<string>("");
  const [showBubble, setShowBubble] = useState(false);
  const [mood, setMood] = useState<'sleepy' | 'focused' | 'radiant' | 'nudge'>('focused');

  // Calculate stats for advanced notifications
  const stats = useMemo(() => {
    const todayLog = logs.find(l => l.date === selectedDate);
    const completedCount = todayLog ? todayLog.completedHabitIds.length : 0;
    const totalCount = habits.length;
    const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
    const incomplete = habits.filter(h => !todayLog?.completedHabitIds.includes(h.id));
    
    return { completedCount, totalCount, percent, incomplete };
  }, [habits, logs, selectedDate]);

  useEffect(() => {
    const updateMessage = () => {
      const { percent, incomplete, totalCount } = stats;
      
      let newMsg = "";
      let newMood: typeof mood = 'focused';

      if (percent === 100) {
        newMsg = `Meow! 100% Alignment, Asmaa! You are absolutely radiant today. ✨`;
        newMood = 'radiant';
      } else if (percent >= 75) {
        newMsg = `Almost there! ${percent}% complete. Just ${incomplete.length} more petals to bloom! 🌸`;
        newMood = 'radiant';
      } else if (percent > 0) {
        const randomHabit = incomplete[Math.floor(Math.random() * incomplete.length)];
        newMsg = `You're ${percent}% of the way there. Shall we try "${randomHabit?.name}" next?`;
        newMood = 'focused';
      } else {
        const hour = new Date().getHours();
        if (hour < 10) {
          newMsg = "Good morning, Asmaa. Ready to start our petal path? I'm still a bit sleepy... 🐾";
          newMood = 'sleepy';
        } else {
          newMsg = "The day is blossoming! Let's log our first habit together. 🌿";
          newMood = 'nudge';
        }
      }

      setMessage(newMsg);
      setMood(newMood);
      setShowBubble(true);
      
      const timer = setTimeout(() => setShowBubble(false), 9000);
      return () => clearTimeout(timer);
    };

    const interval = setInterval(updateMessage, 45000);
    updateMessage();

    return () => clearInterval(interval);
  }, [stats]);

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 pointer-events-none">
      <AnimatePresence mode="wait">
        {showBubble && (
          <motion.div
            key={message}
            initial={{ opacity: 0, y: 20, scale: 0.8, x: 20 }}
            animate={{ opacity: 1, y: 0, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 10 }}
            className={`absolute bottom-24 right-0 w-56 p-4 bg-white border shadow-2xl rounded-3xl rounded-br-none pointer-events-auto
              ${mood === 'radiant' ? 'border-rose-200 bg-rose-50/30' : 'border-slate-100'}`}
          >
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-start">
                <span className={`text-[10px] font-bold uppercase tracking-wider ${mood === 'radiant' ? 'text-rose-400' : 'text-slate-400'}`}>
                  {mood === 'radiant' ? '✨ Celebration' : '🐾 Gentle Nudge'}
                </span>
                <button onClick={() => setShowBubble(false)} className="text-slate-300 hover:text-slate-500 transition-colors">
                  <X size={12} />
                </button>
              </div>
              
              <p className="text-xs text-slate-600 font-medium leading-relaxed italic">
                "{message}"
              </p>

              <div className="mt-2 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${stats.percent}%` }}
                  className={`h-full ${mood === 'radiant' ? 'bg-rose-400' : 'bg-rose-300'}`}
                />
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  setShowBubble(false);
                }}
                className="mt-1 py-1.5 px-3 bg-white border border-rose-100 text-[10px] font-bold text-rose-400 rounded-xl hover:bg-rose-50 transition-colors text-center shadow-sm"
              >
                Go to Checklist →
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        drag
        dragConstraints={{ left: -300, right: 0, top: -500, bottom: 0 }}
        whileHover={{ scale: 1.05 }}
        animate={{ 
          y: mood === 'sleepy' ? [0, -5, 0] : [0, -15, 0],
          filter: mood === 'radiant' ? 'drop-shadow(0 0 8px rgba(255,133,161,0.4))' : 'none'
        } as any}
        transition={{ 
          y: { duration: mood === 'sleepy' ? 6 : 3, repeat: Infinity, ease: "easeInOut" }
        }}
        onClick={() => setShowBubble(!showBubble)}
        className="relative cursor-grab active:cursor-grabbing pointer-events-auto flex items-center justify-center p-2"
      >
        <AnimatedCat />
        <AnimatePresence>
          {showBubble && (
            <motion.div
              initial={{ scale: 0, opacity: 0, y: 0 }}
              animate={{ scale: 1, opacity: 1, y: -45 }}
              exit={{ scale: 0, opacity: 0 }}
              className="absolute text-rose-400"
            >
              <Heart size={18} fill="currentColor" className={mood === 'radiant' ? 'animate-pulse' : ''} />
            </motion.div>
          )}
        </AnimatePresence>

        <div className="absolute top-0 right-0 w-5 h-5 bg-white rounded-full flex items-center justify-center border-2 border-rose-100 shadow-sm">
          <span className="text-[8px] font-bold text-rose-400">
            {stats.percent}%
          </span>
        </div>
      </motion.div>

      <div className="absolute -bottom-8 right-0 w-max text-[9px] font-bold text-rose-300 uppercase tracking-widest opacity-60">
        Guardian Petal • {mood}
      </div>
    </div>
  );
}
