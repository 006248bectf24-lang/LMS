import React from 'react';
import { BookOpen, Users, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Course } from '../data/types';

export const CourseCard: React.FC<{ course: Course }> = ({ course }) => {
  return (
    <Link
      to={`/courses/${course._id}`}
      className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md hover:border-indigo-200 transition-all flex flex-col"
    >
      <div className="aspect-video bg-gradient-to-br from-indigo-600 to-slate-900 relative overflow-hidden">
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
        <span className="absolute top-3 left-3 bg-white/95 backdrop-blur px-2.5 py-1 rounded-full text-xs font-semibold text-indigo-700 shadow-sm">
          {course.category}
        </span>
        <span className="absolute top-3 right-3 bg-slate-900/80 text-white px-2.5 py-1 rounded-full text-xs font-medium">
          {course.level}
        </span>
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <h3 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-2">
          {course.title}
        </h3>
        <p className="text-sm text-slate-600 mt-2 line-clamp-2 flex-1">{course.description}</p>

        <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2 font-medium text-slate-700">
            <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
              {course.instructor?.name?.[0]?.toUpperCase() || 'I'}
            </div>
            <span>{course.instructor?.name || 'Instructor'}</span>
          </div>

          <div className="flex items-center gap-3">
            {course.sequentialUnlock && (
              <span title="Sequential lesson unlock enabled" className="text-amber-600 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                Guided
              </span>
            )}
            <span className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              {course.enrollmentCount}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
};
