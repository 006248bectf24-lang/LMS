import React from 'react';
import { Award, BookOpen, GraduationCap, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

const apiBase = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api')
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');
const swaggerDocsUrl = `${apiBase}/api/docs`;

export const Footer: React.FC = () => {
  return (
    <footer className="bg-brand-950 text-slate-300 border-t border-slate-800 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2 space-y-3">
          <div className="flex items-center gap-2.5 text-white font-bold text-lg">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-amber-500 flex items-center justify-center text-white">
              <GraduationCap className="w-5 h-5" />
            </div>
            <span>SimpleraLMS · IT-Simplera Solutions</span>
          </div>
          <p className="text-sm text-slate-400 max-w-md leading-relaxed">
            A full-stack Learning Management System with server-timed quizzes, secure assignment
            grading, role-based dashboards, and QR-verifiable PDF certificates.
          </p>
        </div>

        <div className="space-y-2.5 text-sm">
          <h4 className="font-semibold text-white uppercase tracking-wider text-xs">Platform</h4>
          <ul className="space-y-2 text-slate-400">
            <li>
              <Link to="/" className="hover:text-white flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-blue-400" /> Course Catalog
              </Link>
            </li>
            <li>
              <Link to="/verify" className="hover:text-white flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-400" /> Verify Certificate
              </Link>
            </li>
            <li>
              <Link to="/login" className="hover:text-white flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Role Dashboards
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-2.5 text-sm">
          <h4 className="font-semibold text-white uppercase tracking-wider text-xs">Resources</h4>
          <ul className="space-y-2 text-slate-400">
            <li>
              <a
                href={swaggerDocsUrl}
                target="_blank"
                rel="noreferrer"
                className="hover:text-white"
              >
                Swagger API Docs
              </a>
            </li>
            <li>
              <a
                href="https://github.com/006248bectf24-lang/LMS"
                target="_blank"
                rel="noreferrer"
                className="hover:text-white"
              >
                GitHub Repository
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800/80 py-4 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} SimpleraLMS · Full Stack Development Internship Project 05
      </div>
    </footer>
  );
};
