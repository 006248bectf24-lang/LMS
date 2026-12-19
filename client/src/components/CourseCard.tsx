import React from 'react';
import { ArrowRight, BookOpen, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Course } from '../data/types';

const LEVEL_STYLES: Record<string, string> = {
  Beginner: 'bg-emerald-500/90 text-white',
  Intermediate: 'bg-amber-500/95 text-white',
  Advanced: 'bg-rose-500/95 text-white',
};

export const CourseCard: React.FC<{ course: Course }> = ({ course }) => {
  const categoryFallback =
    course.category === 'Data Science'
      ? 'from-cyan-700 via-sky-700 to-blue-900'
      : course.category === 'Design'
        ? 'from-fuchsia-700 via-pink-700 to-rose-900'
        : course.category === 'Cybersecurity'
          ? 'from-slate-800 via-blue-900 to-cyan-900'
          : course.category === 'Mobile Development'
            ? 'from-violet-700 via-indigo-700 to-blue-900'
            : course.category === 'Business'
              ? 'from-amber-600 via-orange-700 to-rose-900'
              : 'from-brand-900 via-blue-700 to-indigo-800';

  return (
    <Link
      to={`/courses/${course._id}`}
      className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm hover:shadow-xl hover:shadow-blue-900/5 hover:-translate-y-0.5 hover:border-blue-300 transition-all flex flex-col"
    >
      <div className={`aspect-video bg-gradient-to-br ${categoryFallback} relative overflow-hidden`}>
        {course.thumbnail ? (
          <img
            src={course.thumbnail}
            alt={course.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-white/80">
            <BookOpen className="w-12 h-12" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/40 via-transparent to-transparent" />
        <span className="absolute top-3 left-3 bg-white/95 backdrop-blur px-3 py-1 rounded-full text-xs font-bold text-blue-700 shadow-sm">
          {course.category}
        </span>
        <span
          className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-semibold shadow-sm ${
            LEVEL_STYLES[course.level] || 'bg-slate-900/80 text-white'
          }`}
        >
          {course.level}
        </span>
      </div>

      <div className="p-6 flex-1 flex flex-col">
        <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-700 transition-colors line-clamp-2">
          {course.title}
        </h3>
        <p className="text-sm text-slate-600 mt-2 line-clamp-2 flex-1 leading-relaxed">
          {course.description}
        </p>

        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-slate-700">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center font-bold shadow-sm">
              {course.instructor?.name?.[0]?.toUpperCase() || 'I'}
            </div>
            <span>{course.instructor?.name || 'Instructor'}</span>
          </div>

          <div className="flex items-center gap-3">
            {course.sequentialUnlock && (
              <span
                title="Sequential lesson unlock enabled"
                className="text-amber-600 font-semibold flex items-center gap-1"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Guided
              </span>
            )}
            <span className="flex items-center gap-1 font-medium text-slate-600">
              <Users className="w-3.5 h-3.5 text-blue-600" />
              {course.enrollmentCount}
            </span>
            <ArrowRight className="w-4 h-4 text-blue-600 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
          </div>
        </div>
      </div>
    </Link>
  );
};
