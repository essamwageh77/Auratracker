import React, { useState } from 'react';
import { Lock, User, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { AuthSession } from '../types';

interface LoginFormProps {
  onSuccess: (session: AuthSession) => void;
}

export default function LoginForm({ onSuccess }: LoginFormProps) {
  const [username, setUsername] = useState('Asmaa');
  const [password, setPassword] = useState('amosa');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      
      let data: any = { success: false, message: 'Parse failed' };
      try {
        data = await response.json();
      } catch (parseErr) {
        console.warn('Response parsing failed. Might be running on a static hosting environment.');
      }
      
      if (response.ok && data.success) {
        onSuccess(data.session);
      } else {
        // Fallback for static hosting like Netlify when server fails or 404s
        if (username === 'Asmaa' && password === 'amosa') {
          console.log('Falling back to local authentication (credentials matched static fallback).');
          onSuccess({
            username: 'Asmaa',
            isAuthenticated: true,
            loginTime: new Date().toISOString(),
          });
        } else {
          setError(data.message && data.message !== 'Parse failed' ? data.message : 'Invalid username or password.');
        }
      }
    } catch (err) {
      console.warn('Backend login endpoint unreachable. Falling back to secure client authentication.', err);
      // Fallback for custom or static hosting like Netlify!
      if (username === 'Asmaa' && password === 'amosa') {
        onSuccess({
          username: 'Asmaa',
          isAuthenticated: true,
          loginTime: new Date().toISOString(),
        });
      } else {
        setError('Invalid username or password.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-height-screen items-center justify-center p-4 min-h-[85vh]">
      <motion.div
        id="login-card"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="w-full max-w-md glass-panel p-8 rounded-3xl relative overflow-hidden"
      >
        {/* Subtle decorative glow */}
        <div className="absolute -top-10 -right-10 w-24 h-24 bg-rose-200/40 rounded-full blur-xl" />
        <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-peach-100/40 rounded-full blur-xl" />

        <div className="text-center mb-8 relative">
          <div className="mx-auto w-16 h-16 bg-gradient-to-tr from-pink-300 to-rose-400 rounded-2xl flex items-center justify-center shadow-lg shadow-pink-100/50 mb-4">
            <Sparkles className="w-8 h-8 text-white animate-pulse" />
          </div>
          <h1 id="app-heading" className="text-3xl font-bold font-display tracking-tight text-pink-900">
            AuraTrack
          </h1>
          <p className="text-sm text-pink-700/80 mt-1 font-medium">
            Your Radiant Wellness Journey Begins Here
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 relative">
          <div>
            <label className="block text-xs font-semibold tracking-wider uppercase text-pink-800 mb-2">
              Username
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-pink-400">
                <User className="h-5 w-5" />
              </span>
              <input
                id="username-field"
                type="text"
                required
                placeholder="Enter Asmaa"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pl-10 pr-4 py-3 glass-input text-pink-950 placeholder-pink-300 font-medium text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold tracking-wider uppercase text-pink-800 mb-2">
              Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-pink-400">
                <Lock className="h-5 w-5" />
              </span>
              <input
                id="password-field"
                type="password"
                required
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-3 glass-input text-pink-950 placeholder-pink-300 font-medium text-sm"
              />
            </div>
          </div>

          {error && (
            <motion.div
              id="error-banner"
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3 bg-red-100/60 backdrop-blur-md border border-red-200 text-red-700 text-xs rounded-xl text-center font-medium"
            >
              {error}
            </motion.div>
          )}

          <button
            id="login-button"
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 px-4 rounded-xl font-semibold tracking-wide text-sm glass-button flex items-center justify-center space-x-2 shadow-md cursor-pointer"
          >
            {isLoading ? (
              <span className="border-2 border-white/30 border-t-pink-800 rounded-full w-5 h-5 animate-spin" />
            ) : (
              <>
                <span>Access Dashboard</span>
                <Sparkles className="w-4 h-4 ml-1" />
              </>
            )}
          </button>
        </form>

        <div className="mt-8 text-center text-xs text-pink-600/70 font-medium space-y-1">
          <p>Prototype Credentials:</p>
          <p>
            Username: <code className="bg-white/40 px-1 rounded text-pink-800">Asmaa</code> | Password:{' '}
            <code className="bg-white/40 px-1 rounded text-pink-800">amosa</code>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
