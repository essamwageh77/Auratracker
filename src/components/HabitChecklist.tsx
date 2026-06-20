import React, { useState, useEffect } from 'react';
import { Habit, HabitLog, CATEGORY_METADATA } from '../types';
import { Check, Plus, Trash2, Heart, Award, Sparkles, Smile, MessageSquare, Calendar } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

interface HabitChecklistProps {
  habits: Habit[];
  onRefreshHabits: () => void;
  onRefreshLogs: () => void;
  logs: HabitLog[];
}

export default function HabitChecklist({ habits, onRefreshHabits, onRefreshLogs, logs }: HabitChecklistProps) {
  // Selector for current date
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [selectedHabitIds, setSelectedHabitIds] = useState<string[]>([]);
  const [mood, setMood] = useState('✨ Glowy');
  const [notes, setNotes] = useState('');
  
  // Custom habit creation form states
  const [isAddingHabit, setIsAddingHabit] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitCategory, setNewHabitCategory] = useState<'fitness' | 'mindfulness' | 'wellness' | 'hydration' | 'skin Care' | 'custom'>('fitness');
  const [newHabitIcon, setNewHabitIcon] = useState('🌸');
  const [newHabitPoints, setNewHabitPoints] = useState(15);
  
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load existing checks whenever date or logs list changes
  useEffect(() => {
    const existingLog = logs.find((l) => l.date === selectedDate);
    if (existingLog) {
      setSelectedHabitIds(existingLog.completedHabitIds || []);
      setMood(existingLog.mood || '✨ Glowy');
      setNotes(existingLog.notes || '');
    } else {
      setSelectedHabitIds([]);
      setMood('✨ Glowy');
      setNotes('');
    }
  }, [selectedDate, logs]);

  const toggleHabit = (id: string) => {
    setSelectedHabitIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSaveLogs = async () => {
    setIsSaving(true);
    setSaveSuccess(false);
    setError(null);

    const totalWeight = habits.reduce((acc, h) => acc + h.points, 0) || 1;
    const currentWeightCompleted = habits
      .filter((h) => selectedHabitIds.includes(h.id))
      .reduce((acc, h) => acc + h.points, 0);
    const score = Math.round((currentWeightCompleted / totalWeight) * 100);

    try {
      const docRef = doc(db, 'habitLogs', selectedDate);
      await setDoc(docRef, {
        date: selectedDate,
        completedHabitIds: selectedHabitIds,
        mood,
        notes,
        score,
      });

      setSaveSuccess(true);
      onRefreshLogs();
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (e: any) {
      console.error('Failed to log habits to Firestore:', e);
      setError(e?.message || 'Failed to save logs to Firestore.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitName.trim()) return;
    setError(null);

    const newId = 'hb_' + Math.random().toString(36).substr(2, 9);

    try {
      const docRef = doc(db, 'habits', newId);
      await setDoc(docRef, {
        name: newHabitName.trim(),
        category: newHabitCategory,
        icon: newHabitIcon,
        points: Number(newHabitPoints),
        targetFrequencyDays: 7,
        createdAt: new Date().toISOString(),
      });

      setNewHabitName('');
      setIsAddingHabit(false);
      onRefreshHabits();
    } catch (e: any) {
      console.error('Failed to create custom habit in Firestore:', e);
      setError(e?.message || 'Failed to create habit in Firestore.');
    }
  };

  const handleDeleteHabit = async (id: string) => {
    if (!confirm('Are you sure you want to remove this habit option?')) return;
    setError(null);
    try {
      const docRef = doc(db, 'habits', id);
      await deleteDoc(docRef);
      onRefreshHabits();
    } catch (e: any) {
      console.error('Failed to delete habit from Firestore:', e);
      setError(e?.message || 'Failed to delete habit. Check Firebase security rules or connectivity.');
    }
  };

  // Compute calculated metrics for selected habits
  const totalWeight = habits.reduce((acc, h) => acc + h.points, 0) || 1;
  const currentWeightCompleted = habits
    .filter((h) => selectedHabitIds.includes(h.id))
    .reduce((acc, h) => acc + h.points, 0);
  const currentScore = Math.round((currentWeightCompleted / totalWeight) * 100);

  const moodEmojis = ['✨ Glowy', '🧘‍♀️ Peaceful', '💃 Joyful', '🔥 Enerized', '🦄 Dreaming', '🌸 Content', '🍵 Warm', '💧 Crisp'];

  return (
    <div className="space-y-6">
      {/* Upper Date selector & Quick Score Ring */}
      <div className="glass-panel p-6 rounded-3xl grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Date Selector */}
        <div className="md:col-span-8 space-y-2">
          <label className="text-xs uppercase font-bold tracking-wider text-pink-800 flex items-center space-x-1">
            <Calendar className="w-3.5 h-3.5 text-pink-600" />
            <span>Select Checklist Date</span>
          </label>
          <input
            id="tracker-date-picker"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-full max-w-sm py-2.5 px-4 glass-input text-pink-950 font-bold"
          />
          <p className="text-xs text-pink-600/80 font-medium">
            Checking off items on this day tracks your daily wellness scores automatically.
          </p>
        </div>

        {/* Aura Ring Score */}
        <div className="md:col-span-4 flex items-center justify-center space-x-4 border-t md:border-t-0 md:border-l border-pink-100/50 pt-4 md:pt-0 md:pl-6">
          <div className="relative w-20 h-20 flex items-center justify-center font-display">
            {/* SVG circle */}
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="40"
                cy="40"
                r="34"
                className="stroke-pink-100/30"
                strokeWidth="6"
                fill="transparent"
              />
              <circle
                cx="40"
                cy="40"
                r="34"
                className="stroke-pink-400 transition-all duration-500 ease-out"
                strokeWidth="6"
                fill="transparent"
                strokeDasharray={2 * Math.PI * 34}
                strokeDashoffset={2 * Math.PI * 34 * (1 - currentScore / 100)}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="text-xl font-extrabold text-pink-900 leading-none">{currentScore}%</span>
              <span className="text-[9px] uppercase font-bold tracking-wider text-pink-500 mt-1">Aura</span>
            </div>
          </div>
          <div>
            <h4 className="text-xs font-bold text-pink-950 uppercase tracking-wide">Daily Alignment</h4>
            <p className="text-[11px] text-pink-700 font-medium leading-relaxed mt-0.5">
              {currentScore >= 80 ? '🌟 High Aura Vibrations!' : currentScore >= 40 ? '🌸 Growing Beautifully' : '🍵 Time to rest & nurture'}
            </p>
          </div>
        </div>
      </div>

      {/* Main Checklist Card */}
      <div className="glass-panel p-6 rounded-3xl relative overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold font-display text-pink-950 uppercase tracking-wide">
              Habits & Rituals List
            </h3>
            <p className="text-xs text-pink-700 font-medium">Click to check off completed activities for Asmaa</p>
          </div>
          
          <button
            id="btn-add-habit-toggle"
            onClick={() => setIsAddingHabit(!isAddingHabit)}
            className="py-1.5 px-3 rounded-xl text-xs font-bold bg-white/70 hover:bg-white text-pink-800 border border-pink-100 cursor-pointer flex items-center space-x-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Customize</span>
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3.5 bg-red-50/50 border border-red-200/50 rounded-2xl text-xs text-red-900 flex items-center justify-between font-medium">
            <span>⚠️ {error}</span>
            <button 
              type="button"
              onClick={() => setError(null)} 
              className="ml-2 text-red-600 hover:text-red-850 text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Close
            </button>
          </div>
        )}

        {/* Create Habit panel expand */}
        <AnimatePresence>
          {isAddingHabit && (
            <motion.form
              id="form-add-habit"
              onSubmit={handleCreateHabit}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="p-4 mb-4 bg-white/40 border border-pink-100/60 rounded-2xl space-y-3 overflow-hidden text-xs"
            >
              <h4 className="font-bold text-pink-950 font-display">Log a New Custom Activity / Habit Option</h4>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-pink-800 font-semibold mb-1">Activity Name</label>
                  <input
                    id="new-habit-name"
                    type="text"
                    required
                    placeholder="e.g. Lavender Sleep Mist"
                    value={newHabitName}
                    onChange={(e) => setNewHabitName(e.target.value)}
                    className="w-full py-1.5 px-3 glass-input text-pink-950"
                  />
                </div>

                <div>
                  <label className="block text-pink-800 font-semibold mb-1">Aesthetic Category</label>
                  <select
                    id="new-habit-category"
                    value={newHabitCategory}
                    onChange={(e) => setNewHabitCategory(e.target.value as any)}
                    className="w-full py-1.5 px-3 glass-input"
                  >
                    <option value="fitness">Fitness & Dance 💃</option>
                    <option value="mindfulness">Mindfulness & Zen 🧘</option>
                    <option value="hydration">Hydration 💧</option>
                    <option value="skin Care">Skin Care & Sparkle ✨</option>
                    <option value="wellness">Self Care & Study 📖</option>
                    <option value="custom">Other 🌟</option>
                  </select>
                </div>

                <div>
                  <label className="block text-pink-800 font-semibold mb-1">Point weight (1-50)</label>
                  <input
                    id="new-habit-points"
                    type="number"
                    min="1"
                    max="50"
                    value={newHabitPoints}
                    onChange={(e) => setNewHabitPoints(Number(e.target.value))}
                    className="w-full py-1.5 px-3 glass-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-end pt-1">
                <div>
                  <label className="block text-pink-800 font-semibold mb-1">Select Icon Emoji</label>
                  <div className="flex space-x-1.5">
                    {['🌸', '🧘‍♀️', '💃', '💧', '✨', '📖', '🍵', '🍎', '💤'].map((emoji) => (
                      <button
                        type="button"
                        key={emoji}
                        onClick={() => setNewHabitIcon(emoji)}
                        className={`text-base p-1 rounded-md transition ${newHabitIcon === emoji ? 'bg-pink-100 border border-pink-300' : 'hover:bg-white/40'}`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex space-x-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setIsAddingHabit(false)}
                    className="py-1.5 px-3 rounded-lg bg-pink-100 text-pink-800 font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    id="btn-confirm-add-habit"
                    type="submit"
                    className="py-1.5 px-4 rounded-lg bg-pink-400 text-white font-bold shadow-xs hover:bg-pink-500"
                  >
                    Add Option
                  </button>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Habit items collection */}
        <div className="space-y-2.5">
          {habits.map((habit) => {
            const isCompleted = selectedHabitIds.includes(habit.id);
            const meta = CATEGORY_METADATA[habit.category] || CATEGORY_METADATA.custom;
            
            return (
              <motion.div
                id={`habit-row-${habit.id}`}
                key={habit.id}
                whileHover={{ scale: 1.005 }}
                className={`p-3.5 rounded-2xl border flex items-center justify-between transition-all duration-300 ${
                  isCompleted
                    ? 'bg-rose-50/50 border-pink-200/60 shadow-inner-pink'
                    : 'bg-white/30 border-white/40'
                }`}
              >
                <div
                  id={`habit-check-click-${habit.id}`}
                  onClick={() => toggleHabit(habit.id)}
                  className="flex items-center space-x-3.5 flex-1 cursor-pointer select-none"
                >
                  {/* Glassy Checkbox element */}
                  <div className={`w-6 h-6 rounded-lg flex items-center justify-center border transition-all duration-200 ${
                    isCompleted
                      ? 'bg-pink-400 border-pink-400 text-white shadow-xs scale-95'
                      : 'border-pink-300 bg-white/40 hover:bg-white/70'
                  }`}>
                    <Check className={`w-4 h-4 transition ${isCompleted ? 'opacity-100 scale-100' : 'opacity-0 scale-50'}`} />
                  </div>

                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="text-base select-none">{habit.icon}</span>
                      <p className={`text-sm font-bold ${isCompleted ? 'text-pink-950 font-semibold' : 'text-pink-900/80'}`}>
                        {habit.name}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2 mt-1">
                      <span className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded-md ${meta.bg} ${meta.text}`}>
                        {meta.label}
                      </span>
                      <span className="text-[10px] text-pink-600 font-medium">
                        ✦ {habit.points} Aura Points
                      </span>
                    </div>
                  </div>
                </div>

                {/* Delete button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteHabit(habit.id);
                  }}
                  className="p-1.5 text-pink-400 hover:text-red-500 rounded-lg hover:bg-red-50/60 transition cursor-pointer"
                  title="Remove activity"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            );
          })}
        </div>

        {/* Bottom checklist parameters */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6 pt-4 border-t border-pink-100/50">
          <div>
            <label className="text-[10px] uppercase font-bold tracking-wider text-pink-800 flex items-center space-x-1 mb-1.5">
              <Smile className="w-3.5 h-3.5 text-pink-600" />
              <span>Aura & Mood Vibes</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {moodEmojis.map((emoji) => (
                <button
                  id={`btn-mood-select-${emoji.replace(/\s+/g, '')}`}
                  type="button"
                  key={emoji}
                  onClick={() => setMood(emoji)}
                  className={`py-1 px-2.5 rounded-xl text-xs font-semibold border cursor-pointer transition ${
                    mood === emoji
                      ? 'bg-gradient-to-tr from-pink-300 to-rose-400 text-white border-transparent shadow-xs scale-95'
                      : 'bg-white/40 text-pink-900/85 border-white/40 hover:bg-white/70'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] uppercase font-bold tracking-wider text-pink-800 flex items-center space-x-1 mb-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-pink-600" />
              <span>Glow Comments / Notes</span>
            </label>
            <input
              id="checklist-notes-input"
              type="text"
              placeholder="e.g. Felt outstanding, drank lots of chamomile! 🍵"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full py-2 px-3 text-xs glass-input font-medium"
            />
          </div>
        </div>

        {/* Submit Save block */}
        <div className="mt-6 flex flex-col sm:flex-row justify-between items-center gap-3">
          <p className="text-xs text-pink-600/70 font-semibold">
            {selectedHabitIds.length} of {habits.length} habits completed for {selectedDate}.
          </p>

          <div className="flex items-center space-x-3 w-full sm:w-auto">
            {saveSuccess && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-xs text-pink-800 font-bold bg-pink-100 py-1.5 px-3 rounded-lg border border-pink-200"
              >
                Rituals Saved for {selectedDate}!
              </motion.div>
            )}

            <button
              id="btn-save-rituals"
              onClick={handleSaveLogs}
              disabled={isSaving}
              className="w-full sm:w-auto py-2.5 px-6 rounded-2xl glass-button font-bold text-sm tracking-wide shadow flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <span className="border-2 border-white/20 border-t-white rounded-full w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Award className="w-4 h-4" />
                  <span>Secure Daily Habits Log</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
