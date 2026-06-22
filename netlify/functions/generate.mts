import type { Config } from '@netlify/functions';
import { GoogleGenAI, Type } from '@google/genai';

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

export default async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ success: false, message: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const key = Netlify.env.get('GEMINI_API_KEY');
    if (!key) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'GEMINI_API_KEY is not defined in the workspace. Please set it in Settings > Secrets.',
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    const body = await req.json().catch(() => ({}));
    const habitLogs = body.habitLogs || [];
    const habits = body.habits || DEFAULT_HABITS;

    // Summarize list of habits for context
    const habitsListStr = habits.map((h: any) => `- ${h.name} (${h.category}, worth ${h.points} pts)`).join('\n');

    // Summarize logs
    const completedSummaries = habitLogs.map((log: any) => {
      const names = habits.filter((h: any) => log.completedHabitIds?.includes(h.id)).map((h: any) => h.name).join(', ');
      return `- Date ${log.date}: Completed [${names || 'None'}]. Aura Score: ${log.score || 0}%. Mood: ${log.mood || '✨ Glowy'}. Notes: ${log.notes || 'No comments'}`;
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

    return new Response(JSON.stringify({ success: true, report: finalReport }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    console.error('Gemini trends error:', err);
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Failed to generate weekly trends. Make sure you set your GEMINI_API_KEY.',
        error: err.message,
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
};

export const config: Config = {
  path: '/api/trends/generate',
};
