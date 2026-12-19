import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  QrCode,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Timer,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { CourseCard } from '../components/CourseCard';
import { Course } from '../data/types';
import { api } from '../services/api';

export const CatalogPage: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [level, setLevel] = useState('All');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const loadCourses = async () => {
    setLoading(true);
    try {
      const res = await api.get('/courses', {
        params: { search, category, level, sort, page, limit: 12 },
      });
      setCourses(res.data.courses);
      setCategories(res.data.categories || []);
      setTotalPages(res.data.pagination?.totalPages || 1);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => void loadCourses(), 200);
    return () => clearTimeout(timer);
  }, [search, category, level, sort, page]);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-blue-900 text-white py-14 lg:py-16 px-4 border-b border-blue-800/40">
        <div
          className="absolute inset-0 opacity-30 bg-cover bg-center"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1800&q=85')",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-brand-950/95 via-brand-950/80 to-blue-950/45" />
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 text-xs font-bold tracking-wide">
              <Sparkles className="w-3.5 h-3.5" /> IT-SIMPLERA SOLUTIONS · PROJECT 05 LMS
            </span>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
              Learn Practical Skills.{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-blue-200">
                Earn QR-Verifiable Certificates.
              </span>
            </h1>

            <p className="text-blue-100/90 text-base sm:text-lg max-w-2xl leading-relaxed">
              Structured courses with ordered modules, server-timed quizzes, protected assignment
              grading, and tamper-evident PDF credentials verifiable by any employer.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#catalog"
                className="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/25 transition-all"
              >
                Explore Courses
              </a>
              <Link
                to="/verify"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm backdrop-blur transition-all"
              >
                <Award className="w-4 h-4 text-amber-300" />
                Verify a Certificate
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-blue-200 font-medium">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> 3 Role Portals
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Server-Timed Quizzes
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Instant PDF + QR Issuance
              </span>
            </div>
          </div>

          {/* Right Preview Credential Card */}
          <div className="lg:col-span-5">
            <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-3xl p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Live Credential Registry
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-xs font-semibold">
                  Verified Valid
                </span>
              </div>

              <div className="bg-white text-slate-900 rounded-2xl p-5 shadow-inner space-y-3 border-l-4 border-amber-500">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                      Certificate of Completion
                    </p>
                    <h3 className="font-extrabold text-base text-slate-900 mt-0.5">
                      Cloud & Container Deployment with Docker
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Awarded to <strong className="text-slate-800">Azeesha Naveed</strong>
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                    <QrCode className="w-7 h-7 text-amber-300" />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-500">CERT-0AFF811ACA8A...</span>
                  <Link to="/verify" className="font-bold text-blue-600 hover:underline">
                    Try Verification →
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-white/10 py-2.5 px-2">
                  <p className="font-bold text-white">Student</p>
                  <p className="text-blue-200 text-[11px]">Learn & Earn</p>
                </div>
                <div className="rounded-xl bg-white/10 py-2.5 px-2">
                  <p className="font-bold text-white">Instructor</p>
                  <p className="text-blue-200 text-[11px]">Author & Grade</p>
                </div>
                <div className="rounded-xl bg-white/10 py-2.5 px-2">
                  <p className="font-bold text-white">Admin</p>
                  <p className="text-blue-200 text-[11px]">Approve & Audit</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Search & Filters */}
      <section id="catalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">Featured Course Catalog</h2>
            <p className="text-sm text-slate-600 mt-1">
              Enroll in published courses, complete modules, and unlock your verified certificate.
            </p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search courses by title, topic, or category..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <SlidersHorizontal className="w-4 h-4 text-slate-400 hidden sm:block" />
            <select
              value={category}
              onChange={(e) => {
                setPage(1);
                setCategory(e.target.value);
              }}
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="All">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={level}
              onChange={(e) => {
                setPage(1);
                setLevel(e.target.value);
              }}
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="All">All Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>

            <select
              value={sort}
              onChange={(e) => {
                setPage(1);
                setSort(e.target.value);
              }}
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="newest">Newest</option>
              <option value="popular">Most Popular</option>
              <option value="title">Title (A-Z)</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2].map((i) => (
              <div key={i} className="h-80 rounded-2xl bg-slate-200 animate-pulse" />
            ))}
          </div>
        ) : courses.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
            <p className="text-slate-600 font-medium">No published courses matched your filters.</p>
          </div>
        ) : (
          <>
            <div
              className={`grid grid-cols-1 md:grid-cols-2 gap-6 ${
                courses.length >= 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
              }`}
            >
              {courses.map((course) => (
                <CourseCard key={course._id} course={course} />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-sm text-slate-600 px-3">
                  Page {page} of {totalPages}
                </span>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Platform Features Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="bg-white rounded-3xl border border-slate-200/90 p-8 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                Complete Learning Workflow
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
                Everything Required for Online Certification
              </h2>
            </div>
            <Link
              to="/register"
              className="px-4 py-2 rounded-xl bg-blue-50 text-blue-700 text-sm font-bold hover:bg-blue-100"
            >
              Create Free Account →
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-50 to-white border border-blue-100 space-y-2">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                <BookOpen className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900">Guided Lesson Player</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Markdown notes, YouTube/Drive embeds, downloadable resources, resume tracking, and
                optional sequential unlock.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-50 to-white border border-amber-100 space-y-2">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center">
                <Timer className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900">Anti-Cheat Timed Quizzes</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Randomized question & option ordering, server-enforced deadlines, auto-grading, and
                detailed answer reviews.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50 to-white border border-emerald-100 space-y-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900">Secure Assignment Grading</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                PDF, ZIP, and image uploads validated with magic bytes, protected downloads, marks
                (0–100), and email alerts.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-gradient-to-br from-indigo-50 to-white border border-indigo-100 space-y-2">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900">QR-Verified Certificates</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Auto-issued unguessable PDFs with QR codes pointing to public verification with
                admin revocation support.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
