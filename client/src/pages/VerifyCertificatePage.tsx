import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Search, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { CertificateItem } from '../data/types';
import { api } from '../services/api';

export const VerifyCertificatePage: React.FC = () => {
  const { certificateId: routeId } = useParams();
  const [queryId, setQueryId] = useState(routeId || '');
  const [status, setStatus] = useState<'idle' | 'valid' | 'revoked' | 'invalid'>('idle');
  const [certificate, setCertificate] = useState<CertificateItem | null>(null);
  const [loading, setLoading] = useState(false);

  const verifyId = async (idToCheck: string) => {
    const trimmed = idToCheck.trim();
    if (!trimmed) return;
    setLoading(true);
    try {
      const res = await api.get(`/certificates/verify/${encodeURIComponent(trimmed)}`);
      setStatus(res.data.status);
      setCertificate(res.data.certificate);
    } catch {
      setStatus('invalid');
      setCertificate(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (routeId) {
      setQueryId(routeId);
      void verifyId(routeId);
    }
  }, [routeId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void verifyId(queryId);
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-14 space-y-8">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center mx-auto">
          <Award className="w-6 h-6" />
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900">Public Certificate Verification</h1>
        <p className="text-sm text-slate-600">
          Enter a certificate ID or scan a QR code to verify authenticity in real time.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryId}
            onChange={(e) => setQueryId(e.target.value)}
            placeholder="e.g. CERT-9A3F1B8C4D2E7015"
            className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 text-sm font-mono focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm"
        >
          {loading ? 'Checking...' : 'Verify'}
        </button>
      </form>

      {status === 'valid' && certificate && (
        <div className="bg-white rounded-3xl border-2 border-emerald-500 p-8 shadow-sm space-y-5">
          <div className="flex items-center gap-3 text-emerald-700">
            <ShieldCheck className="w-8 h-8" />
            <div>
              <h2 className="text-xl font-bold">Valid Certificate</h2>
              <p className="text-xs text-emerald-600">
                Verified authentic record in SimpleraLMS registry
              </p>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-sm">
            <div>
              <span className="text-xs text-slate-500">Recipient</span>
              <p className="font-bold text-slate-900">{certificate.studentName}</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Certificate ID</span>
              <p className="font-mono font-bold text-indigo-700">{certificate.certificateId}</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Course Title</span>
              <p className="font-semibold text-slate-900">{certificate.courseTitle}</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Instructor</span>
              <p className="font-semibold text-slate-900">{certificate.instructorName}</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Completion Date</span>
              <p className="font-medium text-slate-800">
                {new Date(certificate.completionDate).toLocaleDateString()}
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Active & Valid
            </div>
          </div>
        </div>
      )}

      {status === 'revoked' && certificate && (
        <div className="bg-white rounded-3xl border-2 border-rose-500 p-8 shadow-sm space-y-4">
          <div className="flex items-center gap-3 text-rose-700">
            <ShieldAlert className="w-8 h-8" />
            <div>
              <h2 className="text-xl font-bold">Certificate Revoked</h2>
              <p className="text-xs text-rose-600">
                This credential has been revoked by an administrator.
              </p>
            </div>
          </div>
          <div className="text-sm text-slate-700 space-y-1 pt-3 border-t border-slate-100">
            <p>
              <strong>ID:</strong> <span className="font-mono">{certificate.certificateId}</span>
            </p>
            <p>
              <strong>Student:</strong> {certificate.studentName}
            </p>
            <p>
              <strong>Course:</strong> {certificate.courseTitle}
            </p>
            {certificate.revokeReason && (
              <p>
                <strong>Reason:</strong> {certificate.revokeReason}
              </p>
            )}
          </div>
        </div>
      )}

      {status === 'invalid' && (
        <div className="bg-white rounded-3xl border-2 border-rose-300 p-8 text-center space-y-2">
          <XCircle className="w-10 h-10 text-rose-600 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">Invalid Certificate ID</h2>
          <p className="text-sm text-slate-600">
            No certificate was found matching <span className="font-mono">{queryId}</span>.
          </p>
        </div>
      )}
    </div>
  );
};
