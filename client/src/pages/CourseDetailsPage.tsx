import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  FileText,
  Lock,
  PlayCircle,
  Timer,
  Users,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  AssignmentItem,
  Course,
  Enrollment,
  QuizSummary,
  SyllabusModule,
} from '../data/types';
import { api } from '../services/api';

export const CourseDetailsPage: React.FC = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [course, setCourse] = useState<Course | null>(null);
  const [syllabus, setSyllabus] = useState<SyllabusModule[]>([]);
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadDetails = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await api.get(`/courses/${id}`);
      setCourse(res.data.course);
      setSyllabus(res.data.syllabus || []);
      setQuizzes(res.data.quizzes || []);
      setAssignments(res.data.assignments || []);
      setEnrollment(res.data.enrollment || null);
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Course not found'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDetails();
  }, [id, user?.id]);

  const handleEnroll = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.post('/enrollments', { courseId: id });
      await loadDetails();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to enroll'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUnenroll = async () => {
    setBusy(true);
    try {
      await api.delete(`/enrollments/${id}`);
      await loadDetails();
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="max-w-5xl mx-auto p-10 text-slate-500">Loading course details...</div>;
  }

  if (!course) {
    return <div className="max-w-5xl mx-auto p-10 text-rose-600">{error || 'Course not found'}</div>;
  }

  const totalLessons = syllabus.reduce((acc, m) => acc + m.lessons.length, 0);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header Banner */}
      <div className="bg-slate-900 text-white rounded-3xl p-8 md:p-10 grid md:grid-cols-3 gap-8 items-center">
        <div className="md:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="px-3 py-1 rounded-full bg-indigo-500/25 text-indigo-200">
              {course.category}
            </span>
            <span className="px-3 py-1 rounded-full bg-white/10 text-slate-200">
              {course.level}
            </span>
            {course.sequentialUnlock && (
              <span className="px-3 py-1 rounded-full bg-amber-500/20 text-amber-200 flex items-center gap-1">
                <Lock className="w-3 h-3" /> Sequential Unlock
              </span>
            )}
          </div>

          <h1 className="text-3xl font-extrabold">{course.title}</h1>
          <p className="text-slate-300 leading-relaxed">{course.description}</p>

          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-300 pt-2">
            <span>
              Instructor: <strong className="text-white">{course.instructor?.name}</strong>
            </span>
            <span className="flex items-center gap-1.5">
              <Users className="w-4 h-4" /> {course.enrollmentCount} enrolled
            </span>
            <span>{totalLessons} lessons</span>
          </div>
        </div>

        <div className="bg-white text-slate-900 rounded-2xl p-6 shadow-xl space-y-4">
          {course.thumbnail && (
            <img
              src={course.thumbnail}
              alt={course.title}
              className="w-full h-36 object-cover rounded-xl"
            />
          )}

          {error && <p className="text-xs text-rose-600">{error}</p>}

          {enrollment ? (
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-600 mb-1">
                  <span>Your Progress</span>
                  <span>{enrollment.progressPercent}%</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full"
                    style={{ width: `${enrollment.progressPercent}%` }}
                  />
                </div>
              </div>
              <Link
                to={`/learn/${course._id}`}
                className="block w-full text-center py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm"
              >
                {enrollment.progressPercent > 0 ? 'Resume Learning' : 'Start Course'}
              </Link>
              <button
                onClick={handleUnenroll}
                disabled={busy}
                className="w-full py-2 px-4 rounded-xl border border-slate-200 hover:bg-rose-50 hover:text-rose-700 text-xs font-medium text-slate-600"
              >
                Unenroll from Course
              </button>
            </div>
          ) : (
            <button
              onClick={handleEnroll}
              disabled={busy}
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm"
            >
              {busy ? 'Enrolling...' : user ? 'Enroll Now (Free)' : 'Sign In to Enroll'}
            </button>
          )}
        </div>
      </div>

      {/* Syllabus & Assessments */}
      <div className="grid lg:grid-cols-3 gap-8 mt-10">
        <div className="lg:col-span-2 space-y-5">
          <h2 className="text-xl font-bold text-slate-900">Course Syllabus</h2>
          {syllabus.length === 0 ? (
            <p className="text-sm text-slate-500">Curriculum modules are being prepared.</p>
          ) : (
            syllabus.map((mod) => (
              <div
                key={mod._id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
              >
                <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 font-semibold text-slate-900 text-sm">
                  {mod.title}
                </div>
                <ul className="divide-y divide-slate-100">
                  {mod.lessons.map((lesson) => (
                    <li
                      key={lesson._id}
                      className="px-5 py-3 flex items-center justify-between text-sm"
                    >
                      <div className="flex items-center gap-3">
                        {lesson.type === 'video' ? (
                          <PlayCircle className="w-4 h-4 text-indigo-600" />
                        ) : lesson.type === 'file' ? (
                          <FileDown className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <FileText className="w-4 h-4 text-slate-500" />
                        )}
                        <span className="text-slate-800">{lesson.title}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500">
                        <span>{lesson.durationMinutes || 10} min</span>
                        {lesson.completed && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <Timer className="w-4 h-4 text-indigo-600" /> Timed Quizzes ({quizzes.length})
            </h3>
            {quizzes.length === 0 ? (
              <p className="text-xs text-slate-500">No quizzes in this course.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {quizzes.map((q) => (
                  <li key={q._id} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="font-medium text-slate-900">{q.title}</div>
                    <div className="text-xs text-slate-500 mt-1">
                      {q.questionCount} questions · {q.timeLimitMinutes} min · Pass {q.passingScore}%
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-indigo-600" /> Assignments ({assignments.length})
            </h3>
            {assignments.length === 0 ? (
              <p className="text-xs text-slate-500">No assignments in this course.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {assignments.map((a) => (
                  <li key={a._id} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="font-medium text-slate-900">{a.title}</div>
                    <div className="text-xs text-slate-500 mt-1">Passing mark: {a.passingMark}/100</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
