import React, { useEffect, useState } from 'react';
import { CheckCircle2, ShieldAlert, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { CertificateItem, Course, User } from '../data/types';
import { api } from '../services/api';

interface AdminStats {
  totalUsers: number;
  studentsCount: number;
  instructorsCount: number;
  pendingInstructorsCount: number;
  totalCourses: number;
  publishedCourses: number;
  totalEnrollments: number;
  completedEnrollments: number;
  validCertificates: number;
  revokedCertificates: number;
}

export const AdminDashboardPage: React.FC = () => {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [tab, setTab] = useState<'users' | 'courses' | 'certificates'>('users');

  const loadAll = async () => {
    const [sRes, uRes, cRes, certRes] = await Promise.all([
      api.get('/dashboard/admin/stats'),
      api.get('/dashboard/admin/users'),
      api.get('/dashboard/admin/courses'),
      api.get('/dashboard/admin/certificates'),
    ]);
    setStats(sRes.data.stats);
    setUsers(uRes.data.users || []);
    setCourses(cRes.data.courses || []);
    setCertificates(certRes.data.certificates || []);
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const toggleApprove = async (userId: string, approved: boolean) => {
    await api.patch(`/dashboard/admin/users/${userId}/approve`, { approved });
    await loadAll();
  };

  const handleRevokeCert = async (certificateId: string) => {
    const reason = prompt('Reason for revoking this certificate:', 'Academic policy violation');
    if (reason === null) return;
    await api.patch(`/certificates/${certificateId}/revoke`, { reason });
    await loadAll();
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!confirm('Delete this course permanently?')) return;
    await api.delete(`/courses/${courseId}`);
    await loadAll();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="relative overflow-hidden rounded-3xl bg-slate-950 px-7 py-7 text-white">
        <div
          className="absolute inset-0 opacity-15 bg-cover bg-center"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1400&q=80')",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/90 to-blue-950/30" />
        <div className="relative">
        <h1 className="text-3xl font-extrabold">Admin Console</h1>
        <p className="text-sm text-blue-100/80 mt-2">
          Approve instructors, manage courses, revoke certificates, and monitor platform metrics.
        </p>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs text-slate-500">Total Users</span>
            <p className="text-xl font-extrabold text-slate-900 mt-1">{stats.totalUsers}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs text-slate-500">Pending Instructors</span>
            <p className="text-xl font-extrabold text-amber-600 mt-1">
              {stats.pendingInstructorsCount}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs text-slate-500">Published Courses</span>
            <p className="text-xl font-extrabold text-indigo-600 mt-1">
              {stats.publishedCourses}/{stats.totalCourses}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs text-slate-500">Enrollments</span>
            <p className="text-xl font-extrabold text-slate-900 mt-1">{stats.totalEnrollments}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs text-slate-500">Valid Certificates</span>
            <p className="text-xl font-extrabold text-emerald-600 mt-1">
              {stats.validCertificates}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs text-slate-500">Revoked Certs</span>
            <p className="text-xl font-extrabold text-rose-600 mt-1">
              {stats.revokedCertificates}
            </p>
          </div>
        </div>
      )}

      <div className="flex gap-2">
        {(['users', 'courses', 'certificates'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold capitalize ${
              tab === t
                ? 'bg-indigo-600 text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Email</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const uid = u._id || u.id;
                return (
                  <tr key={uid}>
                    <td className="px-5 py-3 font-medium text-slate-900">{u.name}</td>
                    <td className="px-5 py-3 text-slate-600">{u.email}</td>
                    <td className="px-5 py-3 capitalize">{u.role}</td>
                    <td className="px-5 py-3">
                      <StatusBadge
                        status={u.isApproved ? 'valid' : 'draft'}
                        label={u.isApproved ? 'Approved' : 'Pending'}
                      />
                    </td>
                    <td className="px-5 py-3">
                      {u.role === 'instructor' && (
                        <button
                          onClick={() => toggleApprove(uid, !u.isApproved)}
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold ${
                            u.isApproved
                              ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {u.isApproved ? 'Pause Approval' : 'Approve Instructor'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'courses' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Course</th>
                <th className="px-5 py-3">Instructor</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Enrolled</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {courses.map((c) => (
                <tr key={c._id}>
                  <td className="px-5 py-3 font-semibold text-slate-900">{c.title}</td>
                  <td className="px-5 py-3 text-slate-600">{c.instructor?.name}</td>
                  <td className="px-5 py-3">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="px-5 py-3">{c.enrollmentCount}</td>
                  <td className="px-5 py-3 flex items-center gap-2">
                    <Link
                      to={`/courses/${c._id}`}
                      className="text-xs text-indigo-600 font-semibold hover:underline"
                    >
                      View
                    </Link>
                    <button
                      onClick={() => handleDeleteCourse(c._id)}
                      className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'certificates' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Certificate ID</th>
                <th className="px-5 py-3">Student</th>
                <th className="px-5 py-3">Course</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {certificates.map((cert) => (
                <tr key={cert._id}>
                  <td className="px-5 py-3 font-mono text-xs font-bold text-indigo-700">
                    <Link to={`/verify/${cert.certificateId}`} className="hover:underline">
                      {cert.certificateId}
                    </Link>
                  </td>
                  <td className="px-5 py-3">{cert.studentName}</td>
                  <td className="px-5 py-3">{cert.courseTitle}</td>
                  <td className="px-5 py-3">
                    <StatusBadge status={cert.status} />
                  </td>
                  <td className="px-5 py-3">
                    {cert.status === 'valid' && (
                      <button
                        onClick={() => handleRevokeCert(cert.certificateId)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" /> Revoke
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
