import React, { useState } from 'react';
import { ArrowUpRight, Check, Eye, EyeOff, GraduationCap, Sparkles, Users, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { label: 'One uppercase letter (A-Z)', test: (p: string) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter (a-z)', test: (p: string) => /[a-z]/.test(p) },
  { label: 'One number (0-9)', test: (p: string) => /\d/.test(p) },
  {
    label: 'One special character (!@#$%^&*)',
    test: (p: string) => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(p),
  },
];

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [role, setRole] = useState<'student' | 'instructor'>('student');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isPasswordValid = PASSWORD_RULES.every((rule) => rule.test(password));
  const doPasswordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isPasswordValid) {
      setError('Password is too simple. Please meet all the password requirements shown below.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter your confirm password.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await register(name, email, password, role);
      if (user.role === 'instructor') navigate('/instructor');
      else navigate('/my-courses');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Registration failed';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-5xl bg-white rounded-3xl border border-slate-200 shadow-2xl shadow-slate-900/10 overflow-hidden grid lg:grid-cols-[1.05fr_1fr]">
        <div className="p-7 sm:p-10 order-2 lg:order-1">
          <h1 className="text-3xl font-extrabold text-slate-900">Create your account</h1>
          <p className="text-sm text-slate-600 mt-1">
            Join as a Student to earn certificates or as an Instructor to build courses.
          </p>

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                placeholder="Azeesha Naveed"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                  placeholder="8+ chars, uppercase, number & symbol"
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
              {password.length > 0 && (
                <ul className="mt-2.5 space-y-1 rounded-xl bg-slate-50 border border-slate-200 p-3">
                  {PASSWORD_RULES.map((rule) => {
                    const passed = rule.test(password);
                    return (
                      <li
                        key={rule.label}
                        className={`flex items-center gap-2 text-xs font-medium ${
                          passed ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {passed ? (
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <X className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{rule.label}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Confirm Password
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                  placeholder="Re-enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {confirmPassword.length > 0 && (
                <p
                  className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${
                    doPasswordsMatch ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {doPasswordsMatch ? (
                    <>
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      Passwords match
                    </>
                  ) : (
                    <>
                      <X className="w-3.5 h-3.5 shrink-0" />
                      Passwords do not match
                    </>
                  )}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Account Role
              </label>
              <div className="grid grid-cols-2 gap-3">
                {(['student', 'instructor'] as const).map((r) => (
                  <button
                    type="button"
                    key={r}
                    onClick={() => setRole(r)}
                    className={`py-2.5 px-3 rounded-xl border text-sm font-semibold capitalize transition-colors ${
                      role === r
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              {role === 'instructor' && (
                <p className="text-xs text-amber-700 mt-1.5">
                  Instructor accounts require Admin approval before publishing courses.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={
                submitting ||
                (password.length > 0 && !isPasswordValid) ||
                (confirmPassword.length > 0 && !doPasswordsMatch)
              }
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm disabled:opacity-60"
            >
              {submitting ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="text-indigo-600 font-semibold hover:underline">
              Sign in
            </Link>
          </p>
        </div>
        <div className="hidden lg:flex relative min-h-[590px] overflow-hidden bg-gradient-to-br from-[#10224a] via-[#263b79] to-[#6d4bb4] p-9 flex-col justify-between order-1 lg:order-2">
          <div className="absolute -top-24 -right-16 w-72 h-72 rounded-full bg-fuchsia-300/20 blur-3xl" />
          <div className="absolute -bottom-16 -left-20 w-72 h-72 rounded-full bg-cyan-300/20 blur-3xl" />
          <div className="absolute inset-0 opacity-[0.12] bg-[radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:24px_24px]" />
          <div className="relative flex items-center gap-3 text-white">
            <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
              <GraduationCap className="w-6 h-6 text-amber-300" />
            </div>
            <div className="font-extrabold tracking-tight text-lg">
              Simplera<span className="text-amber-300">LMS</span>
            </div>
          </div>
          <div className="relative space-y-6 text-white">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1.5 text-xs font-semibold text-violet-100">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              YOUR LEARNING JOURNEY STARTS HERE
            </div>
            <h2 className="text-4xl font-extrabold leading-tight">
              A little progress every day adds up.
            </h2>
            <p className="max-w-sm text-sm leading-relaxed text-violet-100/85">
              Join learners and instructors building practical skills through structured courses.
            </p>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur flex items-center gap-4">
              <div className="w-11 h-11 shrink-0 rounded-xl bg-amber-300/15 flex items-center justify-center">
                <Users className="w-5 h-5 text-amber-200" />
              </div>
              <div>
                <p className="text-sm font-bold">One platform, every role</p>
                <p className="text-xs text-violet-100/75 mt-1">Students · Instructors · Admins</p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-violet-100 ml-auto" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
