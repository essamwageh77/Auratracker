import React, { useState, useEffect, useRef } from 'react';
import { Habit, HabitLog, HabitSubTask, CATEGORY_METADATA, HABITS_STORAGE_KEY, HABITS_CUSTOMIZED_KEY, getLocalDateString } from '../types';
import { Check, Plus, Trash2, Award, Smile, MessageSquare, Calendar, Save, ChevronDown, X, ListPlus, Pencil, GripVertical } from 'lucide-react';
import { motion, AnimatePresence, Reorder, useDragControls } from 'motion/react';
import { doc, setDoc, deleteDoc, updateDoc } from 'firebase/firestore';
import { db, isFirestorePermissionError, getFirestoreErrorMessage } from '../firebase';

const DRAFTS_STORAGE_KEY = 'auratrack_progress_drafts';

interface ProgressDraft {
  completedHabitIds: string[];
  completedSubTasks?: Record<string, string[]>;
  mood: string;
  notes: string;
  savedAt: string;
}

function getSubTaskPercent(index: number, total: number): number {
  if (total <= 0) return 0;
  const base = Math.floor(100 / total);
  const remainder = 100 - base * total;
  return base + (index < remainder ? 1 : 0);
}

function readDrafts(): Record<string, ProgressDraft> {
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeDrafts(drafts: Record<string, ProgressDraft>) {
  localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
}

interface SubTaskReorderRowProps {
  sub: HabitSubTask;
  subDone: boolean;
  pctShare: number;
  onToggle: () => void;
  onRemove: () => void;
  onDragEnd: () => void;
}

const SubTaskReorderRow: React.FC<SubTaskReorderRowProps> = ({
  sub,
  subDone,
  pctShare,
  onToggle,
  onRemove,
  onDragEnd,
}) => {
  const dragControls = useDragControls();

  return (
    <Reorder.Item
      value={sub}
      dragListener={false}
      dragControls={dragControls}
      onDragEnd={onDragEnd}
      whileDrag={{ scale: 1.02, boxShadow: '0 8px 20px rgba(244, 114, 182, 0.2)' }}
      className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition ${
        subDone
          ? 'bg-pink-50/80 border-pink-200/70 text-pink-950'
          : 'bg-white/60 border-white/70 text-pink-900/80 hover:bg-white/85'
      }`}
    >
      <div className="flex items-center space-x-2 flex-1 min-w-0">
        <button
          type="button"
          onPointerDown={(e) => dragControls.start(e)}
          style={{ touchAction: 'none' }}
          className="p-0.5 text-pink-300 hover:text-pink-600 cursor-grab active:cursor-grabbing shrink-0"
          title="Drag to reorder"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </button>

        <div
          onClick={onToggle}
          className="flex items-center space-x-2.5 flex-1 min-w-0 cursor-pointer select-none"
        >
          <div
            className={`w-4 h-4 shrink-0 rounded-md flex items-center justify-center border transition ${
              subDone
                ? 'bg-pink-400 border-pink-400 text-white'
                : 'border-pink-300 bg-white/70'
            }`}
          >
            <Check className={`w-3 h-3 ${subDone ? 'opacity-100' : 'opacity-0'}`} />
          </div>
          <span className={`font-semibold truncate ${subDone ? 'line-through text-pink-900/60' : ''}`}>
            {sub.name}
          </span>
        </div>
      </div>

      <div className="flex items-center space-x-2 shrink-0 ml-2">
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-pink-100/80 text-pink-700">
          +{pctShare}%
        </span>
        <button
          type="button"
          onClick={onRemove}
          className="text-pink-300 hover:text-red-500 transition cursor-pointer"
          title="Remove element"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </Reorder.Item>
  );
}

interface HabitChecklistProps {
  habits: Habit[];
  onRefreshHabits: () => void;
  onRefreshLogs: () => void;
  logs: HabitLog[];
  useLocalFallback?: boolean;
}

export default function HabitChecklist({
  habits,
  onRefreshHabits,
  onRefreshLogs,
  logs,
  useLocalFallback = false,
}: HabitChecklistProps) {
  // Selector for current date (auto-advances when a new local day starts)
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateString());
  const lastTodayRef = useRef<string>(getLocalDateString());
  const [selectedHabitIds, setSelectedHabitIds] = useState<string[]>([]);
  const [selectedSubTasks, setSelectedSubTasks] = useState<Record<string, string[]>>({});
  const [expandedHabitIds, setExpandedHabitIds] = useState<string[]>([]);
  const [inlineSubInput, setInlineSubInput] = useState<Record<string, string>>({});
  const [reorderingSubTasks, setReorderingSubTasks] = useState<Record<string, HabitSubTask[]>>({});
  const latestReorderedSubTasksRef = useRef<Record<string, HabitSubTask[]>>({});
  const [mood, setMood] = useState('✨ Glowy');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    const checkDayRollover = () => {
      const currentToday = getLocalDateString();
      if (currentToday !== lastTodayRef.current) {
        const previousToday = lastTodayRef.current;
        lastTodayRef.current = currentToday;
        setSelectedDate((prev) => (prev === previousToday ? currentToday : prev));
      }
    };

    const interval = setInterval(checkDayRollover, 60000);
    window.addEventListener('focus', checkDayRollover);
    document.addEventListener('visibilitychange', checkDayRollover);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', checkDayRollover);
      document.removeEventListener('visibilitychange', checkDayRollover);
    };
  }, []);
  
  // Custom habit creation form states
  const [isAddingHabit, setIsAddingHabit] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitCategory, setNewHabitCategory] = useState<'fitness' | 'mindfulness' | 'wellness' | 'hydration' | 'skin Care' | 'custom'>('fitness');
  const [newHabitIcon, setNewHabitIcon] = useState('🌸');
  const [newHabitPoints, setNewHabitPoints] = useState(15);
  const [newHabitSubTasks, setNewHabitSubTasks] = useState<HabitSubTask[]>([]);
  const [newSubTaskInput, setNewSubTaskInput] = useState('');
  
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [progressSavedMessage, setProgressSavedMessage] = useState(false);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Habit edit states
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<Habit['category']>('fitness');
  const [editIcon, setEditIcon] = useState('🌸');
  const [editPoints, setEditPoints] = useState(15);

  // Load saved progress draft if present, otherwise load secured log for selectedDate
  useEffect(() => {
    const drafts = readDrafts();
    const draft = drafts[selectedDate];
    if (draft) {
      setSelectedHabitIds(draft.completedHabitIds || []);
      setSelectedSubTasks(draft.completedSubTasks || {});
      setMood(draft.mood || '✨ Glowy');
      setNotes(draft.notes || '');
      setHasSavedDraft(true);
      return;
    }

    setHasSavedDraft(false);
    const existingLog = logs.find((l) => l.date === selectedDate);
    if (existingLog) {
      setSelectedHabitIds(existingLog.completedHabitIds || []);
      setSelectedSubTasks(existingLog.completedSubTasks || {});
      setMood(existingLog.mood || '✨ Glowy');
      setNotes(existingLog.notes || '');
    } else {
      setSelectedHabitIds([]);
      setSelectedSubTasks({});
      setMood('✨ Glowy');
      setNotes('');
    }
  }, [selectedDate, logs]);

  const handleSaveProgress = () => {
    const drafts = readDrafts();
    drafts[selectedDate] = {
      completedHabitIds: selectedHabitIds,
      completedSubTasks: selectedSubTasks,
      mood,
      notes,
      savedAt: new Date().toISOString(),
    };
    writeDrafts(drafts);
    setHasSavedDraft(true);
    setSaveSuccess(false);
    setProgressSavedMessage(true);
    setTimeout(() => setProgressSavedMessage(false), 3000);
  };

  const clearDraftForDate = (date: string) => {
    const drafts = readDrafts();
    if (drafts[date]) {
      delete drafts[date];
      writeDrafts(drafts);
    }
    setHasSavedDraft(false);
  };

  const toggleExpandHabit = (id: string) => {
    setExpandedHabitIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleHabit = (habit: Habit) => {
    const subs = habit.subTasks || [];
    if (subs.length > 0) {
      const currentSubIds = selectedSubTasks[habit.id] || [];
      const allDone = currentSubIds.length === subs.length || selectedHabitIds.includes(habit.id);
      if (allDone) {
        setSelectedHabitIds((prev) => prev.filter((item) => item !== habit.id));
        setSelectedSubTasks((prev) => ({ ...prev, [habit.id]: [] }));
      } else {
        setSelectedHabitIds((prev) => (prev.includes(habit.id) ? prev : [...prev, habit.id]));
        setSelectedSubTasks((prev) => ({ ...prev, [habit.id]: subs.map((s) => s.id) }));
      }
      return;
    }

    setSelectedHabitIds((prev) =>
      prev.includes(habit.id) ? prev.filter((item) => item !== habit.id) : [...prev, habit.id]
    );
  };

  const toggleSubTask = (habit: Habit, subTaskId: string) => {
    const subs = habit.subTasks || [];
    const current = selectedSubTasks[habit.id] || (selectedHabitIds.includes(habit.id) ? subs.map((s) => s.id) : []);
    const nextSubIds = current.includes(subTaskId)
      ? current.filter((id) => id !== subTaskId)
      : [...current, subTaskId];

    setSelectedSubTasks((prev) => ({ ...prev, [habit.id]: nextSubIds }));

    if (subs.length > 0 && nextSubIds.length === subs.length) {
      setSelectedHabitIds((prev) => (prev.includes(habit.id) ? prev : [...prev, habit.id]));
    } else {
      setSelectedHabitIds((prev) => prev.filter((id) => id !== habit.id));
    }
  };

  const getHabitCompletionPercent = (habit: Habit): number => {
    const subs = habit.subTasks || [];
    if (subs.length === 0) {
      return selectedHabitIds.includes(habit.id) ? 100 : 0;
    }
    const doneIds = selectedSubTasks[habit.id];
    if (doneIds && doneIds.length > 0) {
      const totalDone = subs.reduce((acc, sub, idx) => {
        return acc + (doneIds.includes(sub.id) ? getSubTaskPercent(idx, subs.length) : 0);
      }, 0);
      return Math.min(100, totalDone);
    }
    return selectedHabitIds.includes(habit.id) ? 100 : 0;
  };

  const saveLogsLocally = async (score: number) => {
    try {
      const res = await fetch('/api/habit-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: selectedDate,
          completedHabitIds: selectedHabitIds,
          completedSubTasks: selectedSubTasks,
          mood,
          notes,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        clearDraftForDate(selectedDate);
        setSaveSuccess(true);
        onRefreshLogs();
        setTimeout(() => setSaveSuccess(false), 3000);
        return;
      }
    } catch {
      // Static hosting fallback
    }
    const existingRaw = localStorage.getItem('auratrack_local_logs');
    const existing: HabitLog[] = existingRaw ? JSON.parse(existingRaw) : [];
    const updatedLog: HabitLog = {
      id: selectedDate,
      date: selectedDate,
      completedHabitIds: selectedHabitIds,
      completedSubTasks: selectedSubTasks,
      mood,
      notes,
      score,
    };
    const next = existing.filter((l) => l.date !== selectedDate);
    next.unshift(updatedLog);
    localStorage.setItem('auratrack_local_logs', JSON.stringify(next));
    clearDraftForDate(selectedDate);
    setSaveSuccess(true);
    onRefreshLogs();
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const calculateDailyScore = () => {
    const totalWeight = habits.reduce((acc, h) => acc + h.points, 0) || 1;
    const currentWeightCompleted = habits.reduce((acc, h) => {
      const pct = getHabitCompletionPercent(h);
      return acc + (h.points * pct) / 100;
    }, 0);
    return Math.round((currentWeightCompleted / totalWeight) * 100);
  };

  const handleSaveLogs = async () => {
    setIsSaving(true);
    setSaveSuccess(false);
    setError(null);

    const score = calculateDailyScore();

    if (useLocalFallback) {
      await saveLogsLocally(score);
      setIsSaving(false);
      return;
    }

    try {
      const docRef = doc(db, 'habitLogs', selectedDate);
      await setDoc(docRef, {
        date: selectedDate,
        completedHabitIds: selectedHabitIds,
        completedSubTasks: selectedSubTasks,
        mood,
        notes,
        score,
      });

      clearDraftForDate(selectedDate);
      setSaveSuccess(true);
      onRefreshLogs();
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (e: any) {
      if (isFirestorePermissionError(e)) {
        console.warn('Firestore permission denied when logging habits; saving locally instead.', e);
        await saveLogsLocally(score);
      } else {
        console.warn('Failed to log habits to Firestore:', e);
        setError(getFirestoreErrorMessage(e, 'Failed to save logs to Firestore.'));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const persistCustomHabitsList = (updatedHabits: Habit[]) => {
    localStorage.setItem(HABITS_STORAGE_KEY, JSON.stringify(updatedHabits));
    localStorage.setItem(HABITS_CUSTOMIZED_KEY, 'true');
  };

  const createHabitLocally = async (habitData: Omit<Habit, 'id'>, newId: string) => {
    let createdHabit: Habit = { id: newId, ...habitData };
    try {
      const res = await fetch('/api/habits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(habitData),
      });
      const data = await res.json();
      if (res.ok && data.success && data.habit) {
        createdHabit = data.habit;
      }
    } catch {
      // Static hosting fallback
    }
    const nextHabits = [...habits, createdHabit];
    persistCustomHabitsList(nextHabits);
    setNewHabitName('');
    setNewHabitSubTasks([]);
    setNewSubTaskInput('');
    setIsAddingHabit(false);
    onRefreshHabits();
  };

  const handleAddFormSubTask = () => {
    const trimmed = newSubTaskInput.trim();
    if (!trimmed) return;
    setNewHabitSubTasks((prev) => [
      ...prev,
      { id: 'st_' + Math.random().toString(36).substr(2, 9), name: trimmed },
    ]);
    setNewSubTaskInput('');
  };

  const handleRemoveFormSubTask = (subId: string) => {
    setNewHabitSubTasks((prev) => prev.filter((s) => s.id !== subId));
  };

  const handleUpdateHabitSubTasks = async (habit: Habit, nextSubTasks: HabitSubTask[]) => {
    const updatedHabits = habits.map((h) =>
      h.id === habit.id
        ? { ...h, ...(nextSubTasks.length > 0 ? { subTasks: nextSubTasks } : { subTasks: undefined }) }
        : h
    );
    persistCustomHabitsList(updatedHabits);

    // Keep checked state consistent with edited sub-tasks
    if (nextSubTasks.length === 0) {
      setSelectedSubTasks((prev) => {
        const copy = { ...prev };
        delete copy[habit.id];
        return copy;
      });
    } else {
      const validIds = new Set(nextSubTasks.map((s) => s.id));
      const currentDone = (selectedSubTasks[habit.id] || []).filter((id) => validIds.has(id));
      setSelectedSubTasks((prev) => ({ ...prev, [habit.id]: currentDone }));
      if (currentDone.length === nextSubTasks.length) {
        setSelectedHabitIds((prev) => (prev.includes(habit.id) ? prev : [...prev, habit.id]));
      } else {
        setSelectedHabitIds((prev) => prev.filter((id) => id !== habit.id));
      }
    }

    if (useLocalFallback) {
      try {
        await fetch(`/api/habits/${encodeURIComponent(habit.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subTasks: nextSubTasks }),
        });
      } catch {
        // Static hosting fallback already persisted to localStorage
      }
      onRefreshHabits();
      return;
    }

    try {
      const docRef = doc(db, 'habits', habit.id);
      await updateDoc(docRef, { subTasks: nextSubTasks });
      onRefreshHabits();
    } catch (e: any) {
      if (isFirestorePermissionError(e)) {
        try {
          await fetch(`/api/habits/${encodeURIComponent(habit.id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ subTasks: nextSubTasks }),
          });
        } catch {
          // Static hosting fallback
        }
        onRefreshHabits();
      } else {
        console.warn('Failed to update habit steps in Firestore:', e);
        setError(getFirestoreErrorMessage(e, 'Failed to update habit steps.'));
      }
    }
  };

  const handleAddInlineSubTask = async (habit: Habit) => {
    const raw = (inlineSubInput[habit.id] || '').trim();
    if (!raw) return;
    const nextSubTasks: HabitSubTask[] = [
      ...(habit.subTasks || []),
      { id: 'st_' + Math.random().toString(36).substr(2, 9), name: raw },
    ];
    setInlineSubInput((prev) => ({ ...prev, [habit.id]: '' }));
    await handleUpdateHabitSubTasks(habit, nextSubTasks);
  };

  const handleRemoveInlineSubTask = async (habit: Habit, subId: string) => {
    const nextSubTasks = (habit.subTasks || []).filter((s) => s.id !== subId);
    await handleUpdateHabitSubTasks(habit, nextSubTasks);
  };

  const handleReorderSubTasks = (habitId: string, newOrder: HabitSubTask[]) => {
    latestReorderedSubTasksRef.current[habitId] = newOrder;
    setReorderingSubTasks((prev) => ({ ...prev, [habitId]: newOrder }));
  };

  const handleCommitSubTaskReorder = async (habit: Habit) => {
    const reordered = latestReorderedSubTasksRef.current[habit.id];
    if (!reordered) return;
    delete latestReorderedSubTasksRef.current[habit.id];
    setReorderingSubTasks((prev) => {
      const next = { ...prev };
      delete next[habit.id];
      return next;
    });
    await handleUpdateHabitSubTasks(habit, reordered);
  };

  const startEditHabit = (habit: Habit) => {
    if (editingHabitId === habit.id) {
      setEditingHabitId(null);
      return;
    }
    setConfirmDeleteId(null);
    setEditingHabitId(habit.id);
    setEditName(habit.name);
    setEditCategory(habit.category);
    setEditIcon(habit.icon);
    setEditPoints(habit.points);
  };

  const handleSaveEditHabit = async (e: React.FormEvent, habit: Habit) => {
    e.preventDefault();
    const trimmedName = editName.trim();
    if (!trimmedName) return;
    setError(null);

    const updatedFields = {
      name: trimmedName,
      category: editCategory,
      icon: editIcon,
      points: Math.min(50, Math.max(1, Number(editPoints) || 10)),
    };

    const updatedHabits = habits.map((h) =>
      h.id === habit.id ? { ...h, ...updatedFields } : h
    );
    persistCustomHabitsList(updatedHabits);

    if (useLocalFallback) {
      try {
        await fetch(`/api/habits/${encodeURIComponent(habit.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedFields),
        });
      } catch {
        // Static hosting fallback already persisted to localStorage
      }
      setEditingHabitId(null);
      onRefreshHabits();
      return;
    }

    try {
      const docRef = doc(db, 'habits', habit.id);
      await updateDoc(docRef, updatedFields);
      setEditingHabitId(null);
      onRefreshHabits();
    } catch (err: any) {
      if (isFirestorePermissionError(err)) {
        try {
          await fetch(`/api/habits/${encodeURIComponent(habit.id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedFields),
          });
        } catch {
          // Static hosting fallback
        }
        setEditingHabitId(null);
        onRefreshHabits();
      } else {
        console.warn('Failed to update habit in Firestore:', err);
        setError(getFirestoreErrorMessage(err, 'Failed to update habit.'));
      }
    }
  };

  const handleCreateHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitName.trim()) return;
    setError(null);

    const newId = 'hb_' + Math.random().toString(36).substr(2, 9);
    const habitPayload: Omit<Habit, 'id'> = {
      name: newHabitName.trim(),
      category: newHabitCategory,
      icon: newHabitIcon,
      points: Number(newHabitPoints),
      targetFrequencyDays: 7,
      createdAt: new Date().toISOString(),
      ...(newHabitSubTasks.length > 0 ? { subTasks: newHabitSubTasks } : {}),
    };

    if (useLocalFallback) {
      await createHabitLocally(habitPayload, newId);
      return;
    }

    try {
      const docRef = doc(db, 'habits', newId);
      await setDoc(docRef, habitPayload);

      persistCustomHabitsList([...habits, { id: newId, ...habitPayload }]);
      setNewHabitName('');
      setNewHabitSubTasks([]);
      setNewSubTaskInput('');
      setIsAddingHabit(false);
      onRefreshHabits();
    } catch (e: any) {
      if (isFirestorePermissionError(e)) {
        console.warn('Firestore permission denied when creating habit; saving locally instead.', e);
        await createHabitLocally(habitPayload, newId);
      } else {
        console.warn('Failed to create custom habit in Firestore:', e);
        setError(getFirestoreErrorMessage(e, 'Failed to create habit in Firestore.'));
      }
    }
  };

  const deleteHabitLocally = async (id: string) => {
    try {
      await fetch(`/api/habits/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch {
      // Static hosting fallback
    }
    const next = habits.filter((h) => h.id !== id);
    persistCustomHabitsList(next);
    setConfirmDeleteId(null);
    onRefreshHabits();
  };

  const handleDeleteHabit = async (id: string) => {
    setError(null);
    if (useLocalFallback) {
      await deleteHabitLocally(id);
      return;
    }

    try {
      const docRef = doc(db, 'habits', id);
      await deleteDoc(docRef);
      persistCustomHabitsList(habits.filter((h) => h.id !== id));
      setConfirmDeleteId(null);
      onRefreshHabits();
    } catch (e: any) {
      if (isFirestorePermissionError(e)) {
        console.warn('Firestore permission denied when deleting habit; removing locally instead.', e);
        await deleteHabitLocally(id);
      } else {
        console.warn('Failed to delete habit from Firestore:', e);
        setError(getFirestoreErrorMessage(e, 'Failed to delete habit.'));
      }
    }
  };

  // Compute calculated metrics for selected habits (with proportional sub-task progress)
  const currentScore = calculateDailyScore();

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

              {/* Optional Dropdown Elements inside the habit */}
              <div className="pt-2 border-t border-pink-100/60 space-y-2">
                <label className="block text-pink-800 font-semibold">
                  Dropdown Elements / Sub-Steps <span className="text-pink-500/80 font-normal">(Optional — splits habit into % steps)</span>
                </label>
                <div className="flex space-x-2">
                  <input
                    id="new-habit-subtask-input"
                    type="text"
                    placeholder="e.g. Cleanser, Toner, Moisturizer"
                    value={newSubTaskInput}
                    onChange={(e) => setNewSubTaskInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddFormSubTask();
                      }
                    }}
                    className="flex-1 py-1.5 px-3 glass-input text-pink-950"
                  />
                  <button
                    type="button"
                    onClick={handleAddFormSubTask}
                    className="py-1.5 px-3 rounded-lg bg-white/80 hover:bg-white border border-pink-200 text-pink-800 font-bold cursor-pointer"
                  >
                    + Add Step
                  </button>
                </div>

                {newHabitSubTasks.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {newHabitSubTasks.map((sub, idx) => (
                      <span
                        key={sub.id}
                        className="inline-flex items-center space-x-1.5 py-1 px-2.5 rounded-xl bg-white/75 border border-pink-200/80 text-pink-900 font-medium"
                      >
                        <span>{sub.name}</span>
                        <span className="text-[10px] text-pink-500 font-bold">
                          ({getSubTaskPercent(idx, newHabitSubTasks.length)}%)
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveFormSubTask(sub.id)}
                          className="text-pink-400 hover:text-red-500 cursor-pointer"
                          title="Remove step"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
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
                    onClick={() => {
                      setIsAddingHabit(false);
                      setNewHabitSubTasks([]);
                      setNewSubTaskInput('');
                    }}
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
            const subTasks = habit.subTasks || [];
            const hasSubTasks = subTasks.length > 0;
            const completionPct = getHabitCompletionPercent(habit);
            const isCompleted = completionPct === 100;
            const isPartial = completionPct > 0 && completionPct < 100;
            const isExpanded = expandedHabitIds.includes(habit.id);
            const checkedSubIds =
              selectedSubTasks[habit.id] ||
              (selectedHabitIds.includes(habit.id) ? subTasks.map((s) => s.id) : []);
            const meta = CATEGORY_METADATA[habit.category] || CATEGORY_METADATA.custom;
            
            return (
              <motion.div
                id={`habit-row-${habit.id}`}
                key={habit.id}
                whileHover={{ scale: 1.003 }}
                className={`rounded-2xl border transition-all duration-300 overflow-hidden ${
                  isCompleted
                    ? 'bg-rose-50/50 border-pink-200/60 shadow-inner-pink'
                    : isPartial
                    ? 'bg-rose-50/30 border-pink-200/50'
                    : 'bg-white/30 border-white/40'
                }`}
              >
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-3.5 flex-1 min-w-0">
                    {/* Glassy Checkbox element (toggles entire habit or all sub-elements) */}
                    <button
                      type="button"
                      id={`habit-check-click-${habit.id}`}
                      onClick={() => toggleHabit(habit)}
                      className={`w-6 h-6 shrink-0 rounded-lg flex items-center justify-center border transition-all duration-200 cursor-pointer ${
                        isCompleted
                          ? 'bg-pink-400 border-pink-400 text-white shadow-xs scale-95'
                          : isPartial
                          ? 'bg-pink-200 border-pink-300 text-pink-800'
                          : 'border-pink-300 bg-white/40 hover:bg-white/70'
                      }`}
                      title={hasSubTasks ? 'Toggle all elements' : 'Toggle habit'}
                    >
                      {isPartial ? (
                        <span className="text-[9px] font-extrabold leading-none">{completionPct}%</span>
                      ) : (
                        <Check className={`w-4 h-4 transition ${isCompleted ? 'opacity-100 scale-100' : 'opacity-0 scale-50'}`} />
                      )}
                    </button>

                    {/* Click habit title area to expand dropdown if it has elements, or toggle if simple */}
                    <div
                      onClick={() => (hasSubTasks ? toggleExpandHabit(habit.id) : toggleHabit(habit))}
                      className="flex-1 min-w-0 cursor-pointer select-none"
                    >
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span className="text-base select-none">{habit.icon}</span>
                        <p className={`text-sm font-bold truncate ${isCompleted ? 'text-pink-950 font-semibold' : 'text-pink-900/80'}`}>
                          {habit.name}
                        </p>
                        {hasSubTasks && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/70 border border-pink-200/70 text-pink-700">
                            {checkedSubIds.length}/{subTasks.length} • {completionPct}%
                          </span>
                        )}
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

                  {/* Right controls: Expand dropdown, Edit & Delete */}
                  <div className="flex items-center space-x-1 shrink-0">
                    <button
                      type="button"
                      id={`habit-expand-${habit.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleExpandHabit(habit.id);
                      }}
                      className={`p-1.5 rounded-lg transition cursor-pointer flex items-center space-x-1 text-[10px] font-bold ${
                        isExpanded
                          ? 'bg-pink-100 text-pink-800'
                          : 'text-pink-500 hover:text-pink-800 hover:bg-white/50'
                      }`}
                      title={hasSubTasks ? 'Expand elements' : 'Add optional dropdown elements'}
                    >
                      {hasSubTasks ? (
                        <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                      ) : (
                        <ListPlus className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      id={`habit-edit-${habit.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        startEditHabit(habit);
                      }}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        editingHabitId === habit.id
                          ? 'bg-pink-100 text-pink-800'
                          : 'text-pink-400 hover:text-pink-700 hover:bg-white/50'
                      }`}
                      title="Edit habit"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    {confirmDeleteId === habit.id ? (
                      <div className="flex items-center space-x-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => handleDeleteHabit(habit.id)}
                          className="px-2 py-1 rounded-lg bg-red-500 text-white text-[10px] font-bold hover:bg-red-600 transition cursor-pointer"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded-lg bg-white/70 text-pink-800 text-[10px] font-bold hover:bg-white transition cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingHabitId(null);
                          setConfirmDeleteId(habit.id);
                        }}
                        className="p-1.5 text-pink-400 hover:text-red-500 rounded-lg hover:bg-red-50/60 transition cursor-pointer"
                        title="Remove activity"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Edit Habit Form */}
                <AnimatePresence>
                  {editingHabitId === habit.id && (
                    <motion.form
                      onSubmit={(e) => handleSaveEditHabit(e, habit)}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="border-t border-pink-100/60 bg-white/45 px-4 py-3 space-y-3 text-xs overflow-hidden"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-pink-800 font-semibold mb-1">Habit Name</label>
                          <input
                            type="text"
                            required
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full py-1.5 px-3 glass-input text-pink-950"
                          />
                        </div>

                        <div>
                          <label className="block text-pink-800 font-semibold mb-1">Category</label>
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value as Habit['category'])}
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
                          <label className="block text-pink-800 font-semibold mb-1">Points (1-50)</label>
                          <input
                            type="number"
                            min="1"
                            max="50"
                            value={editPoints}
                            onChange={(e) => setEditPoints(Number(e.target.value))}
                            className="w-full py-1.5 px-3 glass-input"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                        <div className="flex items-center space-x-1">
                          {['🌸', '🧘‍♀️', '💃', '💧', '✨', '📖', '🍵', '🍎', '💤'].map((emoji) => (
                            <button
                              type="button"
                              key={emoji}
                              onClick={() => setEditIcon(emoji)}
                              className={`text-base p-1 rounded-md transition cursor-pointer ${
                                editIcon === emoji ? 'bg-pink-100 border border-pink-300' : 'hover:bg-white/50'
                              }`}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center space-x-2 justify-end">
                          <button
                            type="button"
                            onClick={() => setEditingHabitId(null)}
                            className="py-1.5 px-3 rounded-lg bg-pink-100 text-pink-800 font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="py-1.5 px-4 rounded-lg bg-pink-400 text-white font-bold shadow-xs hover:bg-pink-500 cursor-pointer"
                          >
                            Save Changes
                          </button>
                        </div>
                      </div>
                    </motion.form>
                  )}
                </AnimatePresence>

                {/* Expandable dropdown list of elements inside the habit */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="border-t border-pink-100/60 bg-white/35 px-4 py-3 space-y-2"
                    >
                      {hasSubTasks ? (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-pink-700/80 mb-1">
                            <span>Elements in "{habit.name}"</span>
                            <span>{completionPct}% Complete</span>
                          </div>
                          <Reorder.Group
                            axis="y"
                            values={reorderingSubTasks[habit.id] || subTasks}
                            onReorder={(newOrder) => handleReorderSubTasks(habit.id, newOrder)}
                            className="space-y-1.5"
                          >
                            {(reorderingSubTasks[habit.id] || subTasks).map((sub, idx, list) => {
                              const subDone = checkedSubIds.includes(sub.id);
                              const pctShare = getSubTaskPercent(idx, list.length);
                              return (
                                <SubTaskReorderRow
                                  key={sub.id}
                                  sub={sub}
                                  subDone={subDone}
                                  pctShare={pctShare}
                                  onToggle={() => toggleSubTask(habit, sub.id)}
                                  onRemove={() => handleRemoveInlineSubTask(habit, sub.id)}
                                  onDragEnd={() => handleCommitSubTaskReorder(habit)}
                                />
                              );
                            })}
                          </Reorder.Group>
                        </div>
                      ) : (
                        <p className="text-[11px] text-pink-700/80 font-medium">
                          Optional: Add elements inside this habit so each checked element contributes a percentage of the full task.
                        </p>
                      )}

                      {/* Optional inline add element input */}
                      <div className="flex items-center space-x-2 pt-1">
                        <input
                          type="text"
                          placeholder="Add an element (optional)..."
                          value={inlineSubInput[habit.id] || ''}
                          onChange={(e) =>
                            setInlineSubInput((prev) => ({ ...prev, [habit.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddInlineSubTask(habit);
                            }
                          }}
                          className="flex-1 py-1.5 px-3 text-xs glass-input text-pink-950"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddInlineSubTask(habit)}
                          className="py-1.5 px-3 rounded-xl bg-white/80 hover:bg-white border border-pink-200 text-[11px] font-bold text-pink-800 cursor-pointer transition"
                        >
                          + Add
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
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
        <div className="mt-6 flex flex-col lg:flex-row justify-between items-center gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs text-pink-600/70 font-semibold">
              {selectedHabitIds.length} of {habits.length} habits completed for {selectedDate}.
            </p>
            {hasSavedDraft && (
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-100/80 text-rose-700 border border-rose-200/80">
                Progress Saved
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 w-full lg:w-auto">
            {progressSavedMessage && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-xs text-rose-800 font-bold bg-rose-50 py-1.5 px-3 rounded-lg border border-rose-200"
              >
                Progress Saved for {selectedDate}!
              </motion.div>
            )}

            {saveSuccess && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-xs text-pink-800 font-bold bg-pink-100 py-1.5 px-3 rounded-lg border border-pink-200"
              >
                Rituals Secured for {selectedDate}!
              </motion.div>
            )}

            <button
              id="btn-save-progress"
              type="button"
              onClick={handleSaveProgress}
              className="w-full sm:w-auto py-2.5 px-5 rounded-2xl bg-white/75 hover:bg-white text-pink-900 border border-pink-200 font-bold text-sm tracking-wide shadow-xs flex items-center justify-center space-x-1.5 cursor-pointer transition"
            >
              <Save className="w-4 h-4 text-pink-600" />
              <span>Save progress</span>
            </button>

            <button
              id="btn-save-rituals"
              type="button"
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
