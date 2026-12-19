import React, { useEffect, useState } from 'react';
import { Award, Download, ExternalLink, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { CertificateItem, Course, Enrollment } from '../data/types';
import { api, downloadAuthenticatedBlob } from '../services/api';

interface MyEnrollmentRow {
  enrollment: Enrollment & { course: Course };
  certificate: CertificateItem | null;
  eligibility: {
    eligible: boolean;
    reasons: string[];
  };
}

export const MyCoursesPage: React.FC = () => {
  const [rows, setRows] = useState<MyEnrollmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const loadMyCourses = async () => {
    setLoading(true);
    try {
      const res = await api.get('/enrollments/my');
      setRows(res.data.enrollments || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMyCourses();
  }, []);

  const handleClaimCertificate = async (courseId: string) => {
    setMessage('');
    try {
      const res = await api.post(`/certificates/claim/${courseId}`);
      setMessage(`Certificate issued: ${res.data.certificate.certificateId}`);
      await loadMyCourses();
    } catch (err: unknown) {
      setMessage(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Unable to claim certificate yet'
      );
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="relative overflow-hidden rounded-3xl bg-slate-950 text-white px-7 sm:px-9 py-8 flex flex-wrap items-end justify-between gap-5">
        <div
          className="absolute inset-0 opacity-20 bg-cover bg-center"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1400&q=80')",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/80 to-blue-950/20" />
        <div className="relative">
          <h1 className="text-3xl font-extrabold text-white">My Learning Dashboard</h1>
          <p className="text-sm text-blue-100/80 mt-2 max-w-xl">
            Resume your enrolled courses, track completion, and download verified certificates.
          </p>
        </div>
        <Link
          to="/"
          className="relative inline-flex px-4 py-2.5 rounded-xl bg-amber-400 text-slate-950 text-sm font-bold hover:bg-amber-300"
        >
          Browse Catalog
        </Link>
      </div>

      {message && (
        <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 text-sm text-indigo-800">
          {message}
        </div>
      )}

      {loading ? (
        <div className="text-slate-500">Loading your enrollments...</div>
      ) : rows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <p className="text-slate-600">You have not enrolled in any courses yet.</p>
          <Link to="/" className="inline-block mt-4 text-indigo-600 font-semibold hover:underline">
            Explore Courses →
          </Link>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {rows.map(({ enrollment, certificate, eligibility }) => (
            <div
              key={enrollment._id}
              className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold text-indigo-600">
                      {enrollment.course.category}
                    </span>
                    <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                      {enrollment.course.title}
                    </h2>
                  </div>
                  <StatusBadge status={enrollment.status} />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-600 mb-1">
                    <span>Lesson Progress</span>
                    <span>{enrollment.progressPercent}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full transition-all"
                      style={{ width: `${enrollment.progressPercent}%` }}
                    />
                  </div>
                </div>

                {!certificate && eligibility.reasons.length > 0 && (
                  <div className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 space-y-1">
                    <p className="font-semibold text-slate-700">Remaining for Certificate:</p>
                    {eligibility.reasons.map((r, idx) => (
                      <p key={idx}>• {r}</p>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                <Link
                  to={`/learn/${enrollment.course._id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
                >
                  <Play className="w-4 h-4" />
                  {enrollment.progressPercent > 0 ? 'Resume' : 'Start'}
                </Link>

                {certificate ? (
                  <>
                    <button
                      onClick={() =>
                        downloadAuthenticatedBlob(
                          `/certificates/${certificate.certificateId}/download`,
                          `${certificate.certificateId}.pdf`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                    >
                      <Download className="w-4 h-4" /> PDF Certificate
                    </button>
                    <Link
                      to={`/verify/${certificate.certificateId}`}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Verify ({certificate.status})
                    </Link>
                  </>
                ) : (
                  eligibility.eligible && (
                    <button
                      onClick={() => handleClaimCertificate(enrollment.course._id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold"
                    >
                      <Award className="w-4 h-4" /> Claim Certificate
                    </button>
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
