import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileDown,
  FileText,
  Lock,
  PlayCircle,
  Timer,
  Upload,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Link, useNavigate, useParams } from 'react-router-dom';
import remarkGfm from 'remark-gfm';
import { StatusBadge } from '../components/StatusBadge';
import {
  AssignmentItem,
  Course,
  Enrollment,
  LessonSummary,
  QuizSummary,
  SyllabusModule,
} from '../data/types';
import { api, downloadAuthenticatedBlob } from '../services/api';

function toEmbedUrl(url: string): string {
  if (!url) return '';
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;
  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/);
  if (driveMatch) return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
  return url;
}

export const LessonPlayerPage: React.FC = () => {
  const { courseId } = useParams();
  const navigate = useNavigate();

  const [course, setCourse] = useState<Course | null>(null);
  const [syllabus, setSyllabus] = useState<SyllabusModule[]>([]);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);

  const [activeTab, setActiveTab] = useState<'lesson' | 'quizzes' | 'assignments'>('lesson');
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [activeLesson, setActiveLesson] = useState<LessonSummary | null>(null);
  const [lessonError, setLessonError] = useState('');
  const [banner, setBanner] = useState('');
  const [loading, setLoading] = useState(true);
  const [marking, setMarking] = useState(false);

  // Assignment upload state
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [uploadFiles, setUploadFiles] = useState<Record<string, File | null>>({});
  const [uploadNotes, setUploadNotes] = useState<Record<string, string>>({});

  const orderedLessons = useMemo(
    () => syllabus.flatMap((m) => m.lessons),
    [syllabus]
  );

  const completedSet = useMemo(
    () => new Set((enrollment?.completedLessons || []).map(String)),
    [enrollment]
  );

  const loadCourseWorkspace = async (preserveLessonId?: string) => {
    if (!courseId) return;
    setLoading(true);
    try {
      const [courseRes, quizRes, assignRes] = await Promise.all([
        api.get(`/courses/${courseId}`),
        api.get(`/quizzes/course/${courseId}`).catch(() => ({ data: { quizzes: [] } })),
        api.get(`/assignments/course/${courseId}`).catch(() => ({ data: { assignments: [] } })),
      ]);
      setCourse(courseRes.data.course);
      const nextSyllabus: SyllabusModule[] = courseRes.data.syllabus || [];
      setSyllabus(nextSyllabus);
      const nextEnrollment: Enrollment | null = courseRes.data.enrollment || null;
      setEnrollment(nextEnrollment);
      setQuizzes(quizRes.data.quizzes || []);
      setAssignments(assignRes.data.assignments || []);

      const flat = nextSyllabus.flatMap((m) => m.lessons);
      const resumeId =
        preserveLessonId ||
        nextEnrollment?.lastViewedLesson ||
        flat[0]?._id ||
        null;
      if (resumeId) {
        await openLesson(resumeId);
      }
    } finally {
      setLoading(false);
    }
  };

  const openLesson = async (lessonId: string) => {
    if (!courseId) return;
    setActiveTab('lesson');
    setActiveLessonId(lessonId);
    setLessonError('');
    try {
      const res = await api.get(`/courses/${courseId}/lessons/${lessonId}`);
      setActiveLesson(res.data.lesson);
      if (res.data.enrollment) setEnrollment(res.data.enrollment);
    } catch (err: unknown) {
      setActiveLesson(null);
      setLessonError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Unable to load lesson'
      );
    }
  };

  useEffect(() => {
    void loadCourseWorkspace();
  }, [courseId]);

  const currentIdx = orderedLessons.findIndex((l) => l._id === activeLessonId);
  const prevLesson = currentIdx > 0 ? orderedLessons[currentIdx - 1] : null;
  const nextLesson =
    currentIdx >= 0 && currentIdx < orderedLessons.length - 1
      ? orderedLessons[currentIdx + 1]
      : null;

  const isLessonLockedForStudent = (lessonId: string) => {
    if (!course?.sequentialUnlock || !enrollment) return false;
    const idx = orderedLessons.findIndex((l) => l._id === lessonId);
    if (idx <= 0) return false;
    for (let i = 0; i < idx; i++) {
      if (!completedSet.has(orderedLessons[i]._id)) return true;
    }
    return false;
  };

  const handleMarkComplete = async () => {
    if (!courseId || !activeLessonId) return;
    setMarking(true);
    setBanner('');
    try {
      const res = await api.post(`/enrollments/${courseId}/lessons/${activeLessonId}/complete`);
      setEnrollment(res.data.enrollment);
      if (res.data.certificateIssued && res.data.certificate) {
        setBanner(
          `Course completed! Certificate ${res.data.certificate.certificateId} has been issued.`
        );
      }
      if (nextLesson) {
        await openLesson(nextLesson._id);
      }
    } catch (err: unknown) {
      setLessonError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to mark complete'
      );
    } finally {
      setMarking(false);
    }
  };

  const handleStartQuiz = async (quizId: string) => {
    try {
      const res = await api.post(`/quizzes/${quizId}/attempts`);
      navigate(`/quiz/attempt/${res.data.attempt._id}`);
    } catch (err: unknown) {
      setBanner(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not start quiz'
      );
    }
  };

  const handleSubmitAssignment = async (assignmentId: string) => {
    const file = uploadFiles[assignmentId];
    if (!file) {
      setBanner('Please choose a PDF, ZIP, or image file (max 5 MB) before submitting.');
      return;
    }
    setUploadingId(assignmentId);
    setBanner('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('notes', uploadNotes[assignmentId] || '');
      const res = await api.post(`/assignments/${assignmentId}/submit`, formData);
      if (res.data.certificate) {
        setBanner(
          `Assignment submitted. Certificate ${res.data.certificate.certificateId} is ready in My Courses.`
        );
      } else {
        const remaining = res.data.eligibility?.reasons?.join(' ') || '';
        setBanner(
          remaining
            ? `Assignment submitted. ${remaining}`
            : 'Assignment submitted. Complete the remaining course activities to receive your certificate.'
        );
      }
      const assignRes = await api.get(`/assignments/course/${courseId}`);
      setAssignments(assignRes.data.assignments || []);
    } catch (err: unknown) {
      setBanner(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Assignment upload failed'
      );
    } finally {
      setUploadingId(null);
    }
  };

  if (loading) {
    return <div className="max-w-7xl mx-auto p-10 text-slate-500">Loading course player...</div>;
  }

  if (!course) {
    return <div className="max-w-7xl mx-auto p-10 text-rose-600">Course not found.</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {banner && (
        <div className="mb-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between">
          <span className="flex items-center gap-2 font-medium">
            <Award className="w-4 h-4" /> {banner}
          </span>
          <Link to="/my-courses" className="underline font-semibold text-xs">
            View My Courses
          </Link>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Sidebar: Syllabus & Progress */}
        <aside className="lg:col-span-4 xl:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden self-start">
          <div className="p-4 border-b border-slate-200 space-y-3">
            <Link to={`/courses/${course._id}`} className="text-xs text-indigo-600 font-semibold hover:underline">
              ← Course Overview
            </Link>
            <h2 className="font-bold text-slate-900 text-sm leading-snug">{course.title}</h2>
            <div>
              <div className="flex justify-between text-xs text-slate-600 font-medium mb-1">
                <span>Progress</span>
                <span>{enrollment?.progressPercent ?? 0}%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 rounded-full transition-all"
                  style={{ width: `${enrollment?.progressPercent ?? 0}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1 pt-1">
              <button
                onClick={() => setActiveTab('lesson')}
                className={`py-1.5 rounded-lg text-xs font-semibold ${
                  activeTab === 'lesson' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Lessons
              </button>
              <button
                onClick={() => setActiveTab('quizzes')}
                className={`py-1.5 rounded-lg text-xs font-semibold ${
                  activeTab === 'quizzes' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Quizzes ({quizzes.length})
              </button>
              <button
                onClick={() => setActiveTab('assignments')}
                className={`py-1.5 rounded-lg text-xs font-semibold ${
                  activeTab === 'assignments'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                Tasks ({assignments.length})
              </button>
            </div>
          </div>

          <div className="max-h-[65vh] overflow-y-auto divide-y divide-slate-100">
            {syllabus.map((mod) => (
              <div key={mod._id}>
                <div className="px-4 py-2.5 bg-slate-50 text-xs font-bold text-slate-700 uppercase tracking-wide">
                  {mod.title}
                </div>
                <ul className="divide-y divide-slate-100">
                  {mod.lessons.map((lesson) => {
                    const isDone = completedSet.has(lesson._id);
                    const locked = isLessonLockedForStudent(lesson._id);
                    const isActive = activeTab === 'lesson' && activeLessonId === lesson._id;
                    return (
                      <li key={lesson._id}>
                        <button
                          onClick={() => openLesson(lesson._id)}
                          className={`w-full text-left px-4 py-3 flex items-center justify-between gap-2 text-xs transition-colors ${
                            isActive
                              ? 'bg-indigo-50 text-indigo-900 font-semibold border-l-4 border-indigo-600'
                              : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            {locked ? (
                              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            ) : lesson.type === 'video' ? (
                              <PlayCircle className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            ) : lesson.type === 'file' ? (
                              <FileDown className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            ) : (
                              <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            )}
                            <span className="truncate">{lesson.title}</span>
                          </span>
                          {isDone && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="lg:col-span-8 xl:col-span-9 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 min-h-[540px]">
          {activeTab === 'lesson' && (
            <>
              {lessonError ? (
                <div className="p-6 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm space-y-2">
                  <p className="font-semibold flex items-center gap-2">
                    <Lock className="w-4 h-4" /> Lesson Locked
                  </p>
                  <p>{lessonError}</p>
                </div>
              ) : activeLesson ? (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                        {activeLesson.type} lesson · {activeLesson.durationMinutes || 10} min
                      </span>
                      <h1 className="text-2xl font-bold text-slate-900 mt-1">
                        {activeLesson.title}
                      </h1>
                    </div>
                    {completedSet.has(activeLesson._id) && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                        <CheckCircle2 className="w-4 h-4" /> Completed
                      </span>
                    )}
                  </div>

                  {activeLesson.type === 'text' && (
                    <div className="markdown-body">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {activeLesson.content || '_No content provided._'}
                      </ReactMarkdown>
                    </div>
                  )}

                  {activeLesson.type === 'video' && (
                    <div className="space-y-4">
                      <div className="aspect-video rounded-2xl overflow-hidden bg-slate-900 border border-slate-200">
                        <iframe
                          src={toEmbedUrl(activeLesson.videoUrl || '')}
                          title={activeLesson.title}
                          className="w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                      {activeLesson.content && (
                        <div className="markdown-body">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {activeLesson.content}
                          </ReactMarkdown>
                        </div>
                      )}
                    </div>
                  )}

                  {activeLesson.type === 'file' && (
                    <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-slate-900">Downloadable Lesson Material</p>
                        <p className="text-sm text-slate-600 mt-1">
                          {activeLesson.originalFileName || 'Resource file'}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          downloadAuthenticatedBlob(
                            `/courses/${course._id}/lessons/${activeLesson._id}/download`,
                            activeLesson.originalFileName || 'lesson-resource'
                          )
                        }
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
                      >
                        <FileDown className="w-4 h-4" /> Download Resource
                      </button>
                    </div>
                  )}

                  <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <button
                      disabled={!prevLesson}
                      onClick={() => prevLesson && openLesson(prevLesson._id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ChevronLeft className="w-4 h-4" /> Previous
                    </button>

                    <div className="flex items-center gap-2">
                      {enrollment && (
                        <button
                          onClick={handleMarkComplete}
                          disabled={marking}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {completedSet.has(activeLesson._id)
                            ? nextLesson
                              ? 'Completed — Next Lesson'
                              : 'Lesson Completed'
                            : 'Mark Complete & Continue'}
                        </button>
                      )}
                      {nextLesson && (
                        <button
                          onClick={() => openLesson(nextLesson._id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Next <ChevronRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-slate-500 text-sm">Select a lesson from the sidebar to begin.</p>
              )}
            </>
          )}

          {activeTab === 'quizzes' && (
            <div className="space-y-5">
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Timer className="w-5 h-5 text-indigo-600" /> Course Quizzes
              </h2>
              {quizzes.length === 0 ? (
                <p className="text-sm text-slate-500">No quizzes in this course yet.</p>
              ) : (
                quizzes.map((q) => (
                  <div
                    key={q._id}
                    className="p-5 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-900">{q.title}</h3>
                        {q.passed && <StatusBadge status="completed" label="Passed" />}
                      </div>
                      <p className="text-xs text-slate-600">{q.description}</p>
                      <p className="text-xs text-slate-500">
                        {q.questionCount} questions · {q.timeLimitMinutes} min · Pass:{' '}
                        {q.passingScore}% · Attempts: {q.attemptsUsed || 0}/{q.maxAttempts}
                        {q.bestScore !== null && q.bestScore !== undefined
                          ? ` · Best Score: ${q.bestScore}%`
                          : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {q.latestAttemptId && (
                        <Link
                          to={`/quiz/attempt/${q.latestAttemptId}`}
                          className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          View Last Attempt
                        </Link>
                      )}
                      {(q.attemptsUsed || 0) < q.maxAttempts && (
                        <button
                          onClick={() => handleStartQuiz(q._id)}
                          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                        >
                          Start Timed Quiz
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'assignments' && (
            <div className="space-y-5">
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-indigo-600" /> Course Assignments
              </h2>
              {assignments.length === 0 ? (
                <p className="text-sm text-slate-500">No assignments in this course yet.</p>
              ) : (
                assignments.map((a) => (
                  <div key={a._id} className="p-5 rounded-2xl border border-slate-200 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-slate-900">{a.title}</h3>
                        <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
                          <p className="text-xs font-bold uppercase tracking-wide text-indigo-700">
                            What to do
                          </p>
                          <p className="text-sm leading-6 text-slate-700 mt-2 whitespace-pre-line">
                            {a.description}
                          </p>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Passing mark: {a.passingMark}/100 · Accepted: PDF, ZIP, PNG, JPG, WEBP (max 5 MB)
                        </p>
                      </div>
                      {a.mySubmission && <StatusBadge status={a.mySubmission.status} />}
                    </div>

                    {a.mySubmission && (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium text-slate-800">
                            Submitted file: {a.mySubmission.originalFileName}
                          </span>
                          <button
                            onClick={() =>
                              downloadAuthenticatedBlob(
                                `/assignments/submissions/${a.mySubmission!._id}/download`,
                                a.mySubmission!.originalFileName
                              )
                            }
                            className="text-xs text-indigo-600 font-semibold hover:underline"
                          >
                            Download My File
                          </button>
                        </div>
                        {a.mySubmission.status === 'graded' && (
                          <div className="pt-2 border-t border-slate-200">
                            <p className="font-bold text-slate-900">
                              Grade: {a.mySubmission.grade}/100
                            </p>
                            {a.mySubmission.feedback && (
                              <p className="text-xs text-slate-700 mt-1">
                                Feedback: {a.mySubmission.feedback}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <input
                        type="file"
                        accept=".pdf,.zip,.png,.jpg,.jpeg,.webp"
                        onChange={(e) =>
                          setUploadFiles((prev) => ({
                            ...prev,
                            [a._id]: e.target.files?.[0] || null,
                          }))
                        }
                        className="text-xs text-slate-600"
                      />
                      <input
                        type="text"
                        placeholder="Optional submission notes..."
                        value={uploadNotes[a._id] || ''}
                        onChange={(e) =>
                          setUploadNotes((prev) => ({ ...prev, [a._id]: e.target.value }))
                        }
                        className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-slate-200 text-xs"
                      />
                      <button
                        onClick={() => handleSubmitAssignment(a._id)}
                        disabled={uploadingId === a._id}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {uploadingId === a._id
                          ? 'Uploading...'
                          : a.mySubmission
                          ? 'Resubmit File'
                          : 'Submit Assignment'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
