import React, { useState } from 'react';
import { BadgeCheck, BookOpen, Eye, EyeOff, GraduationCap, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      if (user.role === 'admin') navigate('/admin');
      else if (user.role === 'instructor') navigate('/instructor');
      else navigate('/my-courses');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Login failed';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-5xl bg-white rounded-3xl border border-slate-200 shadow-2xl shadow-slate-900/10 overflow-hidden grid lg:grid-cols-[1fr_1.05fr]">
        <div className="hidden lg:flex relative min-h-[590px] overflow-hidden bg-gradient-to-br from-[#07172d] via-[#123c70] to-[#155e75] p-9 flex-col justify-between">
          <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-cyan-300/20 blur-3xl" />
          <div className="absolute bottom-20 -left-20 w-72 h-72 rounded-full bg-indigo-400/25 blur-3xl" />
          <div className="absolute inset-0 opacity-[0.12] bg-[radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:24px_24px]" />
          <div className="relative flex items-center gap-3 text-white">
            <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
              <GraduationCap className="w-6 h-6 text-amber-300" />
            </div>
            <div className="font-extrabold tracking-tight text-lg">
              Simplera<span className="text-amber-300">LMS</span>
            </div>
          </div>
          <div className="relative space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1.5 text-xs font-semibold text-cyan-100">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              LEARN WITH PURPOSE
            </div>
            <div className="space-y-3">
              <h2 className="text-4xl font-extrabold leading-tight text-white">
                Make your next skill your strongest one.
              </h2>
              <p className="max-w-sm text-sm leading-relaxed text-blue-100/85">
                Learn in focused steps, practice with real assessments, and earn credentials anyone
                can verify.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                <BookOpen className="w-5 h-5 text-cyan-200 mb-3" />
                <p className="text-sm font-bold text-white">Learn by doing</p>
                <p className="text-xs text-blue-100/70 mt-1">Lessons, quizzes & projects</p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                <BadgeCheck className="w-5 h-5 text-amber-300 mb-3" />
                <p className="text-sm font-bold text-white">Show your progress</p>
                <p className="text-xs text-blue-100/70 mt-1">Earn verifiable certificates</p>
              </div>
            </div>
          </div>
        </div>

        <div className="p-7 sm:p-10">
          <h1 className="text-3xl font-extrabold text-slate-900">Welcome back</h1>
          <p className="text-sm text-slate-600 mt-1">
            Access your courses, quizzes, assignments, and verifiable certificates.
          </p>

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-sm"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-slate-700">Password</label>
                <Link to="/forgot-password" className="text-xs text-indigo-600 hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-sm"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Quick-Fill Demo Accounts (Seeded)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('student@simpleralms.com', 'Student@123')}
                className="px-2 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
              >
                Student
              </button>
              <button
                type="button"
                onClick={() => fillDemo('instructor@simpleralms.com', 'Instructor@123')}
                className="px-2 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
              >
                Instructor
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@simpleralms.com', 'Admin@123')}
                className="px-2 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
              >
                Admin
              </button>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-slate-600">
            New to SimpleraLMS?{' '}
            <Link to="/register" className="text-indigo-600 font-semibold hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
