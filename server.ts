import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 3000;
const DB_FILE = path.join(process.cwd(), 'database.json');

// Predefined seed habits for Asmaa
const DEFAULT_HABITS = [
  {
    id: 'hb_1',
    name: 'Morning Yoga Flow',
    category: 'fitness',
    icon: '🧘‍♀️',
    points: 15,
    targetFrequencyDays: 7,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'hb_2',
    name: 'Dancing & Zumba',
    category: 'fitness',
    icon: '💃',
    points: 20,
    targetFrequencyDays: 3,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'hb_3',
    name: 'Hydration (Drink 2L Water)',
    category: 'hydration',
    icon: '💧',
    points: 10,
    targetFrequencyDays: 7,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'hb_4',
    name: 'Mindful Breathing',
    category: 'mindfulness',
    icon: '🧘',
    points: 15,
    targetFrequencyDays: 7,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'hb_5',
    name: 'Glow Skin Care Routine',
    category: 'skin Care',
    icon: '✨',
    points: 15,
    targetFrequencyDays: 7,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'hb_6',
    name: 'Read a motivating book',
    category: 'wellness',
    icon: '📖',
    points: 10,
    targetFrequencyDays: 5,
    createdAt: new Date().toISOString(),
  },
];

// Ensure database file exists with correct key schema
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(
    DB_FILE,
    JSON.stringify({ habits: DEFAULT_HABITS, habitLogs: [], reports: [] }, null, 2)
  );
} else {
  // Gracefully transition or make sure keys exist
  try {
    const data = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
    if (!data.habits || data.habits.length === 0) {
      data.habits = DEFAULT_HABITS;
    }
    if (!data.habitLogs) {
      data.habitLogs = [];
    }
    if (!data.reports) {
      data.reports = [];
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    fs.writeFileSync(
      DB_FILE,
      JSON.stringify({ habits: DEFAULT_HABITS, habitLogs: [], reports: [] }, null, 2)
    );
  }
}

// Helper to read database
function readDB() {
  try {
    const data = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    return { habits: DEFAULT_HABITS, habitLogs: [], reports: [] };
  }
}

// Helper to write database
function writeDB(data: any) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

app.use(express.json());

// 1. Auth Endpoint
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  if (username === 'Asmaa' && password === 'amosa') {
    return res.json({
      success: true,
      session: {
        username: 'Asmaa',
        isAuthenticated: true,
        loginTime: new Date().toISOString(),
      },
    });
  }
  return res.status(401).json({
    success: false,
    message: 'Invalid credentials. Please make sure username is Asmaa and password is amosa.',
  });
});

// 2. Habits management
app.get('/api/habits', (req, res) => {
  const db = readDB();
  res.json({ success: true, habits: db.habits || DEFAULT_HABITS });
});

app.post('/api/habits', (req, res) => {
  const { name, category, icon, points, targetFrequencyDays, subTasks } = req.body;
  if (!name || !category || !icon) {
    return res.status(400).json({ success: false, message: 'Missing habit fields' });
  }

  const newHabit: any = {
    id: 'hb_' + Math.random().toString(36).substr(2, 9),
    name,
    category,
    icon: icon || '✨',
    points: Number(points) || 10,
    targetFrequencyDays: Number(targetFrequencyDays) || 7,
    createdAt: new Date().toISOString(),
  };

  if (Array.isArray(subTasks) && subTasks.length > 0) {
    newHabit.subTasks = subTasks;
  }

  const db = readDB();
  db.habits = db.habits || [];
  db.habits.push(newHabit);
  writeDB(db);

  res.json({ success: true, habit: newHabit });
});

app.patch('/api/habits/:id', (req, res) => {
  const { id } = req.params;
  const { name, category, icon, points, targetFrequencyDays, subTasks } = req.body;
  const db = readDB();
  db.habits = db.habits || [];
  const idx = db.habits.findIndex((h: any) => h.id === id);
  if (idx < 0) {
    return res.status(404).json({ success: false, message: 'Habit not found' });
  }
  if (typeof name === 'string' && name.trim()) {
    db.habits[idx].name = name.trim();
  }
  if (typeof category === 'string' && category) {
    db.habits[idx].category = category;
  }
  if (typeof icon === 'string' && icon) {
    db.habits[idx].icon = icon;
  }
  if (points !== undefined && !Number.isNaN(Number(points))) {
    db.habits[idx].points = Number(points);
  }
  if (targetFrequencyDays !== undefined && !Number.isNaN(Number(targetFrequencyDays))) {
    db.habits[idx].targetFrequencyDays = Number(targetFrequencyDays);
  }
  if (subTasks !== undefined) {
    if (Array.isArray(subTasks) && subTasks.length > 0) {
      db.habits[idx].subTasks = subTasks;
    } else {
      delete db.habits[idx].subTasks;
    }
  }
  writeDB(db);
  res.json({ success: true, habit: db.habits[idx] });
});

app.delete('/api/habits/:id', (req, res) => {
  const { id } = req.params;
  const db = readDB();
  db.habits = db.habits.filter((h: any) => h.id !== id);
  writeDB(db);
  res.json({ success: true, message: 'Habit deleted successfully' });
});

// 3. Habit logs recording (daily check-off)
app.get('/api/habit-logs', (req, res) => {
  const db = readDB();
  res.json({ success: true, habitLogs: db.habitLogs || [] });
});

app.post('/api/habit-logs', (req, res) => {
  const { date, completedHabitIds, completedSubTasks, mood, notes } = req.body;
  if (!date) {
    return res.status(400).json({ success: false, message: 'Missing date parameter' });
  }

  const db = readDB();
  const habits = db.habits || DEFAULT_HABITS;
  const safeCompletedIds = Array.isArray(completedHabitIds) ? completedHabitIds : [];
  const safeSubTasks = completedSubTasks && typeof completedSubTasks === 'object' ? completedSubTasks : {};

  // Calculate score index based on weighted points (partial sub-task completion supported)
  const totalWeight = habits.reduce((acc: number, item: any) => acc + item.points, 0) || 1;
  const completedWeight = habits.reduce((acc: number, item: any) => {
    if (Array.isArray(item.subTasks) && item.subTasks.length > 0) {
      const doneSubIds: string[] = Array.isArray(safeSubTasks[item.id]) ? safeSubTasks[item.id] : [];
      if (doneSubIds.length > 0) {
        const ratio = Math.min(1, doneSubIds.length / item.subTasks.length);
        return acc + item.points * ratio;
      }
      return acc + (safeCompletedIds.includes(item.id) ? item.points : 0);
    }
    return acc + (safeCompletedIds.includes(item.id) ? item.points : 0);
  }, 0);

  const score = Math.round((completedWeight / totalWeight) * 100);

  db.habitLogs = db.habitLogs || [];

  // Find existing log for that specific date to upsert
  const existingIndex = db.habitLogs.findIndex((log: any) => log.date === date);

  const updatedLog: any = {
    id: existingIndex >= 0 ? db.habitLogs[existingIndex].id : 'hl_' + Math.random().toString(36).substr(2, 9),
    date,
    completedHabitIds: safeCompletedIds,
    completedSubTasks: safeSubTasks,
    mood: mood || '✨ Glowy',
    notes: notes || '',
    score,
  };

  if (existingIndex >= 0) {
    db.habitLogs[existingIndex] = updatedLog;
  } else {
    db.habitLogs.push(updatedLog);
  }

  writeDB(db);
  res.json({ success: true, habitLog: updatedLog });
});

// 4. Generate AI trends using Gemini API
app.post('/api/trends/generate', async (req, res) => {
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      return res.status(500).json({
        success: false,
        message: 'GEMINI_API_KEY is not defined in the workspace. Please set it in Settings > Secrets.',
      });
    }

    const db = readDB();
    const habitLogs = req.body.habitLogs || db.habitLogs || [];
    const habits = req.body.habits || db.habits || DEFAULT_HABITS;

    // Summarize list of habits for context
    const habitsListStr = habits.map((h: any) => `- ${h.name} (${h.category}, worth ${h.points} pts)`).join('\n');

    // Summarize logs
    const completedSummaries = habitLogs.map((log: any) => {
      const names = habits.filter((h: any) => log.completedHabitIds.includes(h.id)).map((h: any) => h.name).join(', ');
      return `- Date ${log.date}: Completed [${names || 'None'}]. Aura Score: ${log.score}%. Mood: ${log.mood}. Notes: ${log.notes || 'No comments'}`;
    }).join('\n');

    const prompt = `
      You are an expert aesthetic female fitness, lifestyle, and mental wellbeing specialist.
      The user is a girl named Asmaa. Analyze her recent habit tracking/activity completion checks.
      Design a glassy, dreamy, inspiring weekly health/activity trend profile that resonates with her values.
      Use a warm, joyful, elegant tone with supportive terms that build confidence (e.g. glowing energy, aura alignment, sweet progress).

      Here are original habits tracked:
      ${habitsListStr}

      Here are her daily logs for analysis:
      ${completedSummaries || 'No logs registered yet. Inspire her to begin checking off her active habits so she can blossom her score!'}

      Generate a friendly, highly tailored structured JSON response outlining:
      1. An elegant wellness trend title (e.g., "Weekly Petal Balance").
      2. An average score estimate to set as a gorgeous target percentage (e.g., 75).
      3. A gorgeous description of her current energy level / aura (e.g., "Radiant Dawn", "Zen Blossom").
      4. A supportive weekly summary of her consistency.
      5. 3 custom visual recommendations (e.g., graceful dance stretches, habit grouping, mindfulness, skin-care pampering).
      6. 3 deep reflections on her habits balance (for example, analyzing her fitness vs hydration or sleep/mindfulness logs).
    `;

    const ai = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: 'Chic, romantic and reassuring weekly title.',
            },
            averageScorePercentage: {
              type: Type.INTEGER,
              description: 'Target average score calculated or motivated.',
            },
            energyLevels: {
              type: Type.STRING,
              description: 'Energy level description based on habits done.',
            },
            summary: {
              type: Type.STRING,
              description: 'Warm, encouraging summary of her self-care practices.',
            },
            recommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 beautiful advice tips.',
            },
            insights: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 thoughtful feedback points.',
            },
          },
          required: ['title', 'averageScorePercentage', 'energyLevels', 'summary', 'recommendations', 'insights'],
        },
      },
    });

    const resultText = response.text;
    if (!resultText) {
      throw new Error('Gemini model response text is empty.');
    }

    const reportJSON = JSON.parse(resultText.trim());
    const finalReport = {
      id: 'rpt_' + Math.random().toString(36).substr(2, 9),
      dateGenerated: new Date().toISOString().split('T')[0],
      ...reportJSON,
    };

    db.reports = db.reports || [];
    db.reports.push(finalReport);
    writeDB(db);

    res.json({ success: true, report: finalReport });
  } catch (err: any) {
    console.error('Gemini trends error:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to generate weekly trends. Make sure you set your GEMINI_API_KEY.',
      error: err.message,
    });
  }
});

app.get('/api/trends/history', (req, res) => {
  const db = readDB();
  res.json({ success: true, reports: db.reports || [] });
});

// Vite Integration for development
async function startViteMiddleware() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Activity Tracker backend listening on http://localhost:${PORT}`);
  });
}

startViteMiddleware();
