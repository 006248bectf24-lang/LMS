import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api';

interface AttemptQuestion {
  _id: string;
  text: string;
  type: 'single-choice' | 'multiple-choice' | 'true-false';
  points: number;
  selectedOptionIds?: string[];
  options: { _id: string; text: string; isCorrect?: boolean }[];
}

interface AttemptState {
  _id: string;
  quizId: string;
  courseId?: string;
  title: string;
  attemptNumber: number;
  startedAt: string;
  expiresAt: string;
  status: 'in_progress' | 'submitted' | 'expired';
  passingScore: number;
  score?: number;
  earnedPoints?: number;
  totalPoints?: number;
  passed?: boolean;
  questions?: AttemptQuestion[];
  review?: AttemptQuestion[];
}

export const QuizPage: React.FC = () => {
  const { attemptId } = useParams();
  const [attempt, setAttempt] = useState<AttemptState | null>(null);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [certBanner, setCertBanner] = useState('');

  const loadAttempt = async () => {
    if (!attemptId) return;
    setLoading(true);
    try {
      const res = await api.get(`/quizzes/attempts/${attemptId}`);
      setAttempt(res.data.attempt);
      if (res.data.attempt.expiresAt) {
        const diff = Math.max(
          0,
          Math.floor((new Date(res.data.attempt.expiresAt).getTime() - Date.now()) / 1000)
        );
        setSecondsLeft(diff);
      }
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Unable to load quiz attempt'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAttempt();
  }, [attemptId]);

  useEffect(() => {
    if (!attempt || attempt.status !== 'in_progress') return;
    const timer = setInterval(() => {
      const diff = Math.max(
        0,
        Math.floor((new Date(attempt.expiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    }, 1000);
    return () => clearInterval(timer);
  }, [attempt]);

  const toggleAnswer = (question: AttemptQuestion, optionId: string) => {
    setAnswers((prev) => {
      const current = prev[question._id] || [];
      if (question.type === 'multiple-choice') {
        const exists = current.includes(optionId);
        return {
          ...prev,
          [question._id]: exists
            ? current.filter((id) => id !== optionId)
            : [...current, optionId],
        };
      }
      return { ...prev, [question._id]: [optionId] };
    });
  };

  const handleSubmit = async () => {
    if (!attemptId) return;
    setSubmitting(true);
    setError('');
    try {
      const payload = Object.entries(answers).map(([questionId, selectedOptionIds]) => ({
        questionId,
        selectedOptionIds,
      }));
      const res = await api.post(`/quizzes/attempts/${attemptId}/submit`, { answers: payload });
      if (res.data.result?.certificateIssued && res.data.result?.certificate) {
        setCertBanner(
          `Course completed! Certificate ${res.data.result.certificate.certificateId} issued.`
        );
      }
      await loadAttempt();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Quiz submission failed'
      );
      await loadAttempt();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="max-w-3xl mx-auto p-10 text-slate-500">Loading quiz...</div>;
  if (!attempt) return <div className="max-w-3xl mx-auto p-10 text-rose-600">{error}</div>;

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
      {certBanner && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2 font-semibold">
          <Award className="w-5 h-5" /> {certBanner}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <span className="text-xs font-semibold text-indigo-600 uppercase">
            Attempt #{attempt.attemptNumber} · Pass Score {attempt.passingScore}%
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">{attempt.title}</h1>
        </div>

        {attempt.status === 'in_progress' ? (
          <div
            className={`px-4 py-2 rounded-xl font-mono text-lg font-bold flex items-center gap-2 ${
              secondsLeft < 60
                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
            }`}
          >
            <Clock className="w-5 h-5" />
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </div>
        ) : (
          <div
            className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 ${
              attempt.passed
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            {attempt.passed ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <XCircle className="w-5 h-5" />
            )}
            {attempt.status === 'expired'
              ? 'Expired'
              : `${attempt.score}% (${attempt.passed ? 'PASSED' : 'FAILED'})`}
          </div>
        )}
      </div>

      {/* Active Quiz Questions */}
      {attempt.status === 'in_progress' && attempt.questions && (
        <div className="space-y-5">
          {attempt.questions.map((q, idx) => (
            <div key={q._id} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold text-slate-900">
                  {idx + 1}. {q.text}
                </p>
                <span className="text-xs text-slate-500 shrink-0">
                  {q.type === 'multiple-choice' ? 'Select all' : 'Single choice'} · {q.points} pt
                </span>
              </div>
              <div className="space-y-2">
                {q.options.map((opt) => {
                  const checked = (answers[q._id] || []).includes(opt._id);
                  return (
                    <label
                      key={opt._id}
                      className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer text-sm transition-colors ${
                        checked
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-950 font-medium'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type={q.type === 'multiple-choice' ? 'checkbox' : 'radio'}
                        name={`q-${q._id}`}
                        checked={checked}
                        onChange={() => toggleAnswer(q, opt._id)}
                      />
                      <span>{opt.text}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="flex justify-end">
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm disabled:opacity-50"
            >
              {submitting ? 'Grading...' : 'Submit Quiz'}
            </button>
          </div>
        </div>
      )}

      {/* Result Review */}
      {attempt.status !== 'in_progress' && attempt.review && (
        <div className="space-y-5">
          <div className="bg-slate-900 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm">
              Score: <strong className="text-lg">{attempt.score}%</strong> ({attempt.earnedPoints}/
              {attempt.totalPoints} pts)
            </div>
            {attempt.courseId && (
              <Link
                to={`/learn/${attempt.courseId}`}
                className="px-4 py-2 rounded-xl bg-white text-slate-900 text-xs font-semibold hover:bg-slate-100"
              >
                ← Back to Course
              </Link>
            )}
          </div>

          {attempt.review.map((q, idx) => {
            const selectedSet = new Set(q.selectedOptionIds || []);
            return (
              <div key={q._id} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
                <p className="font-semibold text-slate-900">
                  {idx + 1}. {q.text}
                </p>
                <div className="space-y-2">
                  {q.options.map((opt) => {
                    const isSelected = selectedSet.has(opt._id);
                    const isCorrect = Boolean(opt.isCorrect);
                    let cls = 'border-slate-200 bg-white';
                    if (isCorrect) cls = 'border-emerald-300 bg-emerald-50 text-emerald-900';
                    else if (isSelected && !isCorrect)
                      cls = 'border-rose-300 bg-rose-50 text-rose-900';
                    return (
                      <div
                        key={opt._id}
                        className={`p-3 rounded-xl border text-sm flex items-center justify-between ${cls}`}
                      >
                        <span>{opt.text}</span>
                        <span className="text-xs font-semibold">
                          {isCorrect ? 'Correct Answer' : isSelected ? 'Your Choice' : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
