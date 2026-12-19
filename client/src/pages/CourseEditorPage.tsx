import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { AssignmentItem, Course, QuizSummary, SubmissionItem, SyllabusModule } from '../data/types';
import { api, downloadAuthenticatedBlob } from '../services/api';

export const CourseEditorPage: React.FC = () => {
  const { id } = useParams();
  const [course, setCourse] = useState<Course | null>(null);
  const [syllabus, setSyllabus] = useState<SyllabusModule[]>([]);
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [notice, setNotice] = useState('');

  // Module / Lesson forms & drag state
  const [newModTitle, setNewModTitle] = useState('');
  const [draggedModId, setDraggedModId] = useState<string | null>(null);
  const [draggedLesson, setDraggedLesson] = useState<{ moduleId: string; lessonId: string } | null>(
    null
  );
  const [lessonForm, setLessonForm] = useState<{
    moduleId: string;
    title: string;
    type: 'text' | 'video' | 'file';
    content: string;
    videoUrl: string;
    file: File | null;
  }>({
    moduleId: '',
    title: '',
    type: 'text',
    content: '',
    videoUrl: '',
    file: null,
  });

  // Quiz builder form
  const [quizTitle, setQuizTitle] = useState('');
  const [quizTime, setQuizTime] = useState(15);
  const [quizPass, setQuizPass] = useState(60);
  const [quizMax, setQuizMax] = useState(3);
  const [qText, setQText] = useState('');
  const [qType, setQType] = useState<'single-choice' | 'multiple-choice' | 'true-false'>(
    'single-choice'
  );
  const [qOptions, setQOptions] = useState([
    { text: '', isCorrect: true },
    { text: '', isCorrect: false },
  ]);
  const [draftQuestions, setDraftQuestions] = useState<
    {
      text: string;
      type: 'single-choice' | 'multiple-choice' | 'true-false';
      points: number;
      options: { text: string; isCorrect: boolean }[];
    }[]
  >([]);

  // Assignment builder & submissions review
  const [assignTitle, setAssignTitle] = useState('');
  const [assignDesc, setAssignDesc] = useState('');
  const [assignPass, setAssignPass] = useState(60);
  const [activeSubmissionsAssignId, setActiveSubmissionsAssignId] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [gradeMap, setGradeMap] = useState<Record<string, string>>({});
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});

  const loadAll = async () => {
    if (!id) return;
    const [courseRes, quizRes, assignRes] = await Promise.all([
      api.get(`/courses/${id}`),
      api.get(`/quizzes/course/${id}`),
      api.get(`/assignments/course/${id}`),
    ]);
    setCourse(courseRes.data.course);
    setSyllabus(courseRes.data.syllabus || []);
    setQuizzes(quizRes.data.quizzes || []);
    setAssignments(assignRes.data.assignments || []);
  };

  useEffect(() => {
    void loadAll();
  }, [id]);

  const handleCourseSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course) return;
    setNotice('');
    try {
      const formData = new FormData();
      formData.append('title', course.title);
      formData.append('description', course.description);
      formData.append('category', course.category);
      formData.append('level', course.level);
      formData.append('status', course.status);
      formData.append('sequentialUnlock', String(course.sequentialUnlock));
      if (thumbnailFile) {
        formData.append('thumbnail', thumbnailFile);
      } else if (course.thumbnail !== undefined) {
        formData.append('thumbnail', course.thumbnail);
      }

      const res = await api.patch(`/courses/${course._id}`, formData);
      setCourse(res.data.course);
      setThumbnailFile(null);
      setNotice('Course settings saved.');
    } catch (err: unknown) {
      setNotice(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to save course'
      );
    }
  };

  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !newModTitle.trim()) return;
    await api.post(`/courses/${id}/modules`, { title: newModTitle });
    setNewModTitle('');
    await loadAll();
  };

  const reorderModuleList = async (nextIds: string[]) => {
    if (!id) return;
    await api.put(`/courses/${id}/modules/reorder`, { moduleIds: nextIds });
    await loadAll();
  };

  const moveModule = async (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= syllabus.length) return;
    const copy = [...syllabus];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    await reorderModuleList(copy.map((m) => m._id));
  };

  const reorderLessonList = async (moduleId: string, nextLessonIds: string[]) => {
    if (!id) return;
    await api.put(`/courses/${id}/modules/${moduleId}/lessons/reorder`, {
      lessonIds: nextLessonIds,
    });
    await loadAll();
  };

  const moveLesson = async (mod: SyllabusModule, index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= mod.lessons.length || !id) return;
    const copy = [...mod.lessons];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    await reorderLessonList(
      mod._id,
      copy.map((l) => l._id)
    );
  };

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !lessonForm.moduleId) return;
    const formData = new FormData();
    formData.append('title', lessonForm.title);
    formData.append('type', lessonForm.type);
    formData.append('content', lessonForm.content);
    formData.append('videoUrl', lessonForm.videoUrl);
    if (lessonForm.file) formData.append('file', lessonForm.file);

    await api.post(`/courses/${id}/modules/${lessonForm.moduleId}/lessons`, formData);
    setLessonForm({
      moduleId: '',
      title: '',
      type: 'text',
      content: '',
      videoUrl: '',
      file: null,
    });
    await loadAll();
  };

  const addQuestionToDraft = () => {
    if (!qText.trim()) return;
    const cleanOptions =
      qType === 'true-false'
        ? [
            { text: 'True', isCorrect: qOptions[0]?.isCorrect ?? true },
            { text: 'False', isCorrect: !(qOptions[0]?.isCorrect ?? true) },
          ]
        : qOptions.filter((o) => o.text.trim());

    setDraftQuestions((prev) => [
      ...prev,
      { text: qText, type: qType, points: 1, options: cleanOptions },
    ]);
    setQText('');
    setQOptions([
      { text: '', isCorrect: true },
      { text: '', isCorrect: false },
    ]);
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || draftQuestions.length === 0) return;
    await api.post(`/quizzes/course/${id}`, {
      title: quizTitle,
      timeLimitMinutes: quizTime,
      passingScore: quizPass,
      maxAttempts: quizMax,
      questions: draftQuestions,
    });
    setQuizTitle('');
    setDraftQuestions([]);
    setNotice('Quiz created.');
    await loadAll();
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    await api.post(`/assignments/course/${id}`, {
      title: assignTitle,
      description: assignDesc,
      passingMark: assignPass,
    });
    setAssignTitle('');
    setAssignDesc('');
    setNotice('Assignment created.');
    await loadAll();
  };

  const openSubmissions = async (assignmentId: string) => {
    setActiveSubmissionsAssignId(assignmentId);
    const res = await api.get(`/assignments/${assignmentId}/submissions`);
    setSubmissions(res.data.submissions || []);
  };

  const handleGradeSubmission = async (subId: string) => {
    const grade = Number(gradeMap[subId] ?? 80);
    const feedback = feedbackMap[subId] || '';
    await api.patch(`/assignments/submissions/${subId}/grade`, { grade, feedback });
    setNotice('Submission graded.');
    if (activeSubmissionsAssignId) {
      await openSubmissions(activeSubmissionsAssignId);
    }
  };

  if (!course) return <div className="max-w-5xl mx-auto p-10 text-slate-500">Loading editor...</div>;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/instructor" className="text-xs text-blue-600 font-semibold hover:underline">
            ← Back to Instructor Studio
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">Edit Course: {course.title}</h1>
        </div>
        <Link
          to={`/learn/${course._id}`}
          className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold hover:bg-slate-50"
        >
          Preview Player
        </Link>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-sm text-blue-900">
          {notice}
        </div>
      )}

      {/* Course Settings */}
      <form
        onSubmit={handleCourseSave}
        className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm"
      >
        <h2 className="font-bold text-slate-900">Course Details & Publish Status</h2>
        <div className="grid md:grid-cols-4 gap-4">
          <input
            type="text"
            value={course.title}
            onChange={(e) => setCourse({ ...course, title: e.target.value })}
            className="md:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-sm"
            placeholder="Title"
          />
          <input
            type="text"
            value={course.category}
            onChange={(e) => setCourse({ ...course, category: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            placeholder="Category"
          />
          <select
            value={course.status}
            onChange={(e) =>
              setCourse({ ...course, status: e.target.value as Course['status'] })
            }
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
        </div>
        <textarea
          rows={2}
          value={course.description}
          onChange={(e) => setCourse({ ...course, description: e.target.value })}
          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
        />
        <div className="grid md:grid-cols-3 gap-4 items-center">
          <select
            value={course.level}
            onChange={(e) =>
              setCourse({ ...course, level: e.target.value as Course['level'] })
            }
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
          <input
            type="text"
            value={course.thumbnail || ''}
            onChange={(e) => setCourse({ ...course, thumbnail: e.target.value })}
            placeholder="Thumbnail URL (https://...)"
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => setThumbnailFile(e.target.files?.[0] || null)}
            className="text-xs text-slate-600"
          />
        </div>
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={course.sequentialUnlock}
              onChange={(e) => setCourse({ ...course, sequentialUnlock: e.target.checked })}
            />
            Enforce sequential lesson unlock
          </label>
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            Save Course
          </button>
        </div>
      </form>

      {/* Modules & Lessons */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold text-slate-900">Modules & Lessons (Drag or Use Arrows)</h2>
          <form onSubmit={handleAddModule} className="flex gap-2">
            <input
              type="text"
              value={newModTitle}
              onChange={(e) => setNewModTitle(e.target.value)}
              placeholder="New module title..."
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add Module
            </button>
          </form>
        </div>

        <div className="space-y-4">
          {syllabus.map((mod, mIdx) => (
            <div
              key={mod._id}
              draggable
              onDragStart={() => setDraggedModId(mod._id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={async () => {
                if (!draggedModId || draggedModId === mod._id) return;
                const ids = syllabus.map((m) => m._id);
                const from = ids.indexOf(draggedModId);
                const to = ids.indexOf(mod._id);
                ids.splice(from, 1);
                ids.splice(to, 0, draggedModId);
                setDraggedModId(null);
                await reorderModuleList(ids);
              }}
              className="rounded-xl border border-slate-200 overflow-hidden"
            >
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
                  <GripVertical className="w-4 h-4 text-slate-400 cursor-grab" />
                  <span>{mod.title}</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => moveModule(mIdx, -1)}
                    className="p-1 rounded hover:bg-slate-200"
                    title="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => moveModule(mIdx, 1)}
                    className="p-1 rounded hover:bg-slate-200"
                    title="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() =>
                      setLessonForm({
                        moduleId: mod._id,
                        title: '',
                        type: 'text',
                        content: '',
                        videoUrl: '',
                        file: null,
                      })
                    }
                    className="ml-2 px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                  >
                    + Lesson
                  </button>
                  <button
                    onClick={async () => {
                      await api.delete(`/courses/${id}/modules/${mod._id}`);
                      await loadAll();
                    }}
                    className="p-1 rounded text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <ul className="divide-y divide-slate-100">
                {mod.lessons.map((l, lIdx) => (
                  <li
                    key={l._id}
                    draggable
                    onDragStart={(e) => {
                      e.stopPropagation();
                      setDraggedLesson({ moduleId: mod._id, lessonId: l._id });
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={async (e) => {
                      e.stopPropagation();
                      if (
                        !draggedLesson ||
                        draggedLesson.moduleId !== mod._id ||
                        draggedLesson.lessonId === l._id
                      )
                        return;
                      const ids = mod.lessons.map((item) => item._id);
                      const from = ids.indexOf(draggedLesson.lessonId);
                      const to = ids.indexOf(l._id);
                      ids.splice(from, 1);
                      ids.splice(to, 0, draggedLesson.lessonId);
                      setDraggedLesson(null);
                      await reorderLessonList(mod._id, ids);
                    }}
                    className="px-4 py-2.5 flex items-center justify-between text-sm hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2">
                      <GripVertical className="w-3.5 h-3.5 text-slate-400 cursor-grab" />
                      {l.title}{' '}
                      <span className="text-xs text-slate-400 uppercase">({l.type})</span>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => moveLesson(mod, lIdx, -1)}
                        className="p-1 rounded hover:bg-slate-100"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => moveLesson(mod, lIdx, 1)}
                        className="p-1 rounded hover:bg-slate-100"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={async () => {
                          await api.delete(`/courses/${id}/lessons/${l._id}`);
                          await loadAll();
                        }}
                        className="p-1 rounded text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              {lessonForm.moduleId === mod._id && (
                <form
                  onSubmit={handleAddLesson}
                  className="p-4 bg-blue-50/50 border-t border-blue-100 space-y-3"
                >
                  <div className="grid md:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Lesson title"
                      value={lessonForm.title}
                      onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                    <select
                      value={lessonForm.type}
                      onChange={(e) =>
                        setLessonForm({
                          ...lessonForm,
                          type: e.target.value as 'text' | 'video' | 'file',
                        })
                      }
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      <option value="text">Text (Markdown)</option>
                      <option value="video">Video (YouTube / Drive)</option>
                      <option value="file">Downloadable File</option>
                    </select>
                  </div>
                  {lessonForm.type === 'video' && (
                    <input
                      type="url"
                      placeholder="https://www.youtube.com/watch?v=... or Google Drive link"
                      value={lessonForm.videoUrl}
                      onChange={(e) => setLessonForm({ ...lessonForm, videoUrl: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                  )}
                  {lessonForm.type === 'file' ? (
                    <input
                      type="file"
                      onChange={(e) =>
                        setLessonForm({ ...lessonForm, file: e.target.files?.[0] || null })
                      }
                      className="text-xs"
                    />
                  ) : (
                    <textarea
                      rows={3}
                      placeholder="Markdown lesson notes..."
                      value={lessonForm.content}
                      onChange={(e) => setLessonForm({ ...lessonForm, content: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                  )}
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                    >
                      Save Lesson
                    </button>
                    <button
                      type="button"
                      onClick={() => setLessonForm({ ...lessonForm, moduleId: '' })}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Quiz & Assignment Builders */}
      <div className="grid lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleCreateQuiz}
          className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm"
        >
          <h2 className="font-bold text-slate-900">Create Timed Quiz</h2>
          <input
            type="text"
            required
            placeholder="Quiz title"
            value={quizTitle}
            onChange={(e) => setQuizTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div>
              <label className="font-semibold text-slate-600">Minutes</label>
              <input
                type="number"
                min={1}
                value={quizTime}
                onChange={(e) => setQuizTime(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 mt-1"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-600">Pass %</label>
              <input
                type="number"
                min={0}
                max={100}
                value={quizPass}
                onChange={(e) => setQuizPass(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 mt-1"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-600">Max Attempts</label>
              <input
                type="number"
                min={1}
                value={quizMax}
                onChange={(e) => setQuizMax(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 mt-1"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Question prompt..."
                value={qText}
                onChange={(e) => setQText(e.target.value)}
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
              />
              <select
                value={qType}
                onChange={(e) => setQType(e.target.value as typeof qType)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
              >
                <option value="single-choice">Single Choice</option>
                <option value="multiple-choice">Multiple Choice</option>
                <option value="true-false">True / False</option>
              </select>
            </div>
            {qType !== 'true-false' ? (
              <div className="space-y-1.5">
                {qOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={opt.isCorrect}
                      onChange={(e) =>
                        setQOptions((prev) =>
                          prev.map((o, i) =>
                            i === idx ? { ...o, isCorrect: e.target.checked } : o
                          )
                        )
                      }
                      title="Correct?"
                    />
                    <input
                      type="text"
                      placeholder={`Option ${idx + 1}`}
                      value={opt.text}
                      onChange={(e) =>
                        setQOptions((prev) =>
                          prev.map((o, i) => (i === idx ? { ...o, text: e.target.value } : o))
                        )
                      }
                      className="flex-1 px-2.5 py-1 rounded-lg border border-slate-300 text-xs bg-white"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setQOptions((p) => [...p, { text: '', isCorrect: false }])}
                  className="text-xs text-blue-600 font-semibold"
                >
                  + Add Option
                </button>
              </div>
            ) : (
              <label className="text-xs flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={qOptions[0]?.isCorrect ?? true}
                  onChange={(e) =>
                    setQOptions([
                      { text: 'True', isCorrect: e.target.checked },
                      { text: 'False', isCorrect: !e.target.checked },
                    ])
                  }
                />
                Correct answer is "True"
              </label>
            )}
            <button
              type="button"
              onClick={addQuestionToDraft}
              className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold"
            >
              Add Question ({draftQuestions.length} added)
            </button>
          </div>

          <button
            type="submit"
            disabled={draftQuestions.length === 0}
            className="w-full py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold disabled:opacity-50"
          >
            Save Quiz
          </button>

          {quizzes.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              {quizzes.map((q) => (
                <div key={q._id} className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">
                    {q.title} ({q.questionCount} Qs)
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.delete(`/quizzes/${q._id}`);
                      await loadAll();
                    }}
                    className="text-rose-600 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </form>

        {/* Assignment Builder + Submissions Reviewer */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 self-start shadow-sm">
          <form onSubmit={handleCreateAssignment} className="space-y-4">
            <h2 className="font-bold text-slate-900">Create & Grade Assignments</h2>
            <input
              type="text"
              required
              placeholder="Assignment title"
              value={assignTitle}
              onChange={(e) => setAssignTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <textarea
              required
              rows={3}
              placeholder="Submission instructions..."
              value={assignDesc}
              onChange={(e) => setAssignDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <div>
              <label className="text-xs font-semibold text-slate-600">Passing Mark (0-100)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={assignPass}
                onChange={(e) => setAssignPass(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm mt-1"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold"
            >
              Add Assignment
            </button>
          </form>

          {assignments.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              {assignments.map((a) => (
                <div key={a._id} className="flex items-center justify-between text-xs gap-2">
                  <span className="font-semibold text-slate-800">
                    {a.title} (Pass {a.passingMark}/100)
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openSubmissions(a._id)}
                      className="text-blue-600 font-semibold hover:underline"
                    >
                      Submissions
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.delete(`/assignments/${a._id}`);
                        await loadAll();
                      }}
                      className="text-rose-600 hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeSubmissionsAssignId && (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Student Submissions</h3>
                <button
                  onClick={() => setActiveSubmissionsAssignId(null)}
                  className="text-xs text-slate-500 hover:underline"
                >
                  Close
                </button>
              </div>
              {submissions.length === 0 ? (
                <p className="text-xs text-slate-500">No submissions uploaded yet.</p>
              ) : (
                submissions.map((sub) => {
                  const stu = sub.student as { name?: string; email?: string };
                  return (
                    <div
                      key={sub._id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">
                          {stu?.name} ({stu?.email})
                        </span>
                        <StatusBadge status={sub.status} />
                      </div>
                      <button
                        onClick={() =>
                          downloadAuthenticatedBlob(
                            `/assignments/submissions/${sub._id}/download`,
                            sub.originalFileName
                          )
                        }
                        className="text-blue-600 font-semibold hover:underline"
                      >
                        Download: {sub.originalFileName}
                      </button>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          placeholder={sub.grade !== undefined ? String(sub.grade) : 'Grade'}
                          value={gradeMap[sub._id] ?? ''}
                          onChange={(e) =>
                            setGradeMap((p) => ({ ...p, [sub._id]: e.target.value }))
                          }
                          className="w-20 px-2 py-1 rounded border border-slate-300 bg-white"
                        />
                        <input
                          type="text"
                          placeholder={sub.feedback || 'Feedback...'}
                          value={feedbackMap[sub._id] ?? ''}
                          onChange={(e) =>
                            setFeedbackMap((p) => ({ ...p, [sub._id]: e.target.value }))
                          }
                          className="flex-1 px-2 py-1 rounded border border-slate-300 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleGradeSubmission(sub._id)}
                          className="px-3 py-1 rounded bg-emerald-600 text-white font-semibold"
                        >
                          Grade
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
