import React, { useEffect, useState } from 'react';
import { BookOpen, Edit, Plus, Trash2, Users } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { Course, SubmissionItem } from '../data/types';
import { api, downloadAuthenticatedBlob } from '../services/api';

interface InstructorStats {
  totalCourses: number;
  publishedCourses: number;
  enrolledStudents: number;
  completionRate: number;
  averageQuizScore: number;
  pendingSubmissionsCount: number;
}

export const InstructorDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<InstructorStats | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [pending, setPending] = useState<SubmissionItem[]>([]);
  const [showCreate, setShowCreate] = useState(false);

  // Create course fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Web Development');
  const [level, setLevel] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Beginner');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [sequentialUnlock, setSequentialUnlock] = useState(false);

  // Grading inline state
  const [gradeValues, setGradeValues] = useState<Record<string, string>>({});
  const [feedbackValues, setFeedbackValues] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');

  const loadDashboard = async () => {
    const res = await api.get('/dashboard/instructor');
    setStats(res.data.stats);
    setCourses(res.data.courses || []);
    setPending(res.data.pendingSubmissions || []);
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('category', category);
    formData.append('level', level);
    formData.append('sequentialUnlock', String(sequentialUnlock));
    if (thumbnailFile) {
      formData.append('thumbnail', thumbnailFile);
    } else if (thumbnailUrl.trim()) {
      formData.append('thumbnail', thumbnailUrl.trim());
    }

    const res = await api.post('/courses', formData);
    setShowCreate(false);
    navigate(`/instructor/courses/${res.data.course._id}`);
  };

  const handleStatusChange = async (courseId: string, status: Course['status']) => {
    setMessage('');
    try {
      await api.patch(`/courses/${courseId}`, { status });
      await loadDashboard();
    } catch (err: unknown) {
      setMessage(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Status update failed'
      );
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!confirm('Delete this course and all its modules, lessons, quizzes, and enrollments?'))
      return;
    await api.delete(`/courses/${courseId}`);
    await loadDashboard();
  };

  const handleGrade = async (submissionId: string) => {
    const grade = Number(gradeValues[submissionId] ?? 80);
    const feedback = feedbackValues[submissionId] || '';
    await api.patch(`/assignments/submissions/${submissionId}/grade`, { grade, feedback });
    setMessage('Submission graded and student notified.');
    await loadDashboard();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="relative overflow-hidden flex flex-wrap items-center justify-between gap-5 rounded-3xl bg-slate-950 px-7 py-7 text-white">
        <div
          className="absolute inset-0 opacity-20 bg-cover bg-center"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=1400&q=80')",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/85 to-blue-950/35" />
        <div className="relative">
          <h1 className="text-3xl font-extrabold">Instructor Studio</h1>
          <p className="text-sm text-blue-100/80 mt-2">
            Create courses, author modules & quizzes, and grade student assignments.
          </p>
        </div>
        <button
          onClick={() => setShowCreate((s) => !s)}
          className="relative inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold shadow-lg"
        >
          <Plus className="w-4 h-4" /> New Course
        </button>
      </div>

      {user?.role === 'instructor' && !user.isApproved && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
          Your instructor account is currently <strong>pending Admin approval</strong>. You can
          author draft courses now, and publish them once an Admin approves your account.
        </div>
      )}

      {message && (
        <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-sm">
          {message}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreateCourse}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
        >
          <h2 className="font-bold text-lg text-slate-900">Create Draft Course</h2>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                placeholder="e.g. Modern React & Node.js"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Thumbnail URL (optional)
              </label>
              <input
                type="url"
                value={thumbnailUrl}
                onChange={(e) => setThumbnailUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Or Upload Thumbnail Image
              </label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setThumbnailFile(e.target.files?.[0] || null)}
                className="text-xs text-slate-600 mt-1"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Level</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as typeof level)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700 mt-4">
              <input
                type="checkbox"
                checked={sequentialUnlock}
                onChange={(e) => setSequentialUnlock(e.target.checked)}
              />
              Require sequential lesson completion
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold"
            >
              Create & Open Editor
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* KPIs */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <span className="text-xs font-semibold text-slate-500">Enrolled Students</span>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.enrolledStudents}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <span className="text-xs font-semibold text-slate-500">Completion Rate</span>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1">{stats.completionRate}%</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <span className="text-xs font-semibold text-slate-500">Average Quiz Score</span>
            <p className="text-2xl font-extrabold text-blue-600 mt-1">{stats.averageQuizScore}%</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <span className="text-xs font-semibold text-slate-500">Pending Submissions</span>
            <p className="text-2xl font-extrabold text-amber-600 mt-1">
              {stats.pendingSubmissionsCount}
            </p>
          </div>
        </div>
      )}

      {/* Pending Submissions Queue */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Pending Assignment Submissions</h2>
        {pending.length === 0 ? (
          <p className="text-sm text-slate-500">All student submissions have been graded.</p>
        ) : (
          <div className="space-y-4">
            {pending.map((sub) => {
              const studentObj = sub.student as { name?: string; email?: string };
              const assignObj = sub.assignment as { title?: string; passingMark?: number };
              const courseObj = sub.course as { title?: string };
              return (
                <div
                  key={sub._id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1 text-sm">
                    <p className="font-bold text-slate-900">
                      {assignObj?.title} — <span className="text-blue-600">{courseObj?.title}</span>
                    </p>
                    <p className="text-xs text-slate-600">
                      Student: {studentObj?.name} ({studentObj?.email}) · File: {sub.originalFileName}
                    </p>
                    <button
                      onClick={() =>
                        downloadAuthenticatedBlob(
                          `/assignments/submissions/${sub._id}/download`,
                          sub.originalFileName
                        )
                      }
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Download Submitted File
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      placeholder="Marks (0-100)"
                      value={gradeValues[sub._id] ?? ''}
                      onChange={(e) =>
                        setGradeValues((p) => ({ ...p, [sub._id]: e.target.value }))
                      }
                      className="w-28 px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                    />
                    <input
                      type="text"
                      placeholder="Feedback..."
                      value={feedbackValues[sub._id] ?? ''}
                      onChange={(e) =>
                        setFeedbackValues((p) => ({ ...p, [sub._id]: e.target.value }))
                      }
                      className="w-52 px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                    />
                    <button
                      onClick={() => handleGrade(sub._id)}
                      className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      Save Grade
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Instructor Courses */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">My Courses</h2>
        {courses.length === 0 ? (
          <p className="text-sm text-slate-500">You have not created any courses yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {courses.map((c) => (
              <div
                key={c._id}
                className="py-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-blue-600" />
                    <span className="font-bold text-slate-900">{c.title}</span>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="text-xs text-slate-500 flex items-center gap-3">
                    <span>{c.category}</span>
                    <span>{c.level}</span>
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> {c.enrollmentCount} enrolled
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={c.status}
                    onChange={(e) =>
                      handleStatusChange(c._id, e.target.value as Course['status'])
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </select>
                  <Link
                    to={`/instructor/courses/${c._id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100"
                  >
                    <Edit className="w-3.5 h-3.5" /> Edit Curriculum
                  </Link>
                  <button
                    onClick={() => handleDeleteCourse(c._id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Delete course"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
