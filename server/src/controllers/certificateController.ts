import { Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { AuthRequest } from '../middleware/auth';
import { Certificate } from '../models/Certificate';
import { Course } from '../models/Course';
import {
  checkAndIssueCertificate,
  generateCertificatePdfBuffer,
} from '../services/certificateService';
import { AppError, asyncHandler } from '../utils/errors';

const revokeSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export const getMyCertificates = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const certificates = await Certificate.find({ student: req.user._id })
    .populate('course', 'title category level')
    .sort({ issuedAt: -1 });

  res.json({ success: true, certificates });
});

export const claimCertificate = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const outcome = await checkAndIssueCertificate(req.user._id, String(req.params.courseId));
  if (!outcome.certificate) {
    throw new AppError(
      'You have not met all completion criteria for this certificate yet.',
      400,
      { reasons: outcome.eligibility.reasons }
    );
  }

  res.status(outcome.issued ? 201 : 200).json({
    success: true,
    issued: outcome.issued,
    certificate: outcome.certificate,
  });
});

export const downloadCertificatePdf = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const certificate = await Certificate.findOne({ certificateId: req.params.certificateId });
  if (!certificate) throw new AppError('Certificate not found', 404);

  const course = await Course.findById(certificate.course);
  const isOwner = certificate.student.toString() === req.user._id.toString();
  const isInstructor = course && course.instructor.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isInstructor && !isAdmin) {
    throw new AppError('Forbidden: you cannot download another user certificate', 403);
  }

  const verifyUrl = `${env.clientUrl}/verify/${certificate.certificateId}`;
  const pdfBuffer = await generateCertificatePdfBuffer(certificate, verifyUrl);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${certificate.certificateId}.pdf"`
  );
  res.send(pdfBuffer);
});

/**
 * Public certificate verification endpoint (no login required).
 * Returns status: 'valid' | 'revoked' | 'invalid'.
 */
export const verifyCertificatePublic = asyncHandler(async (req: Request, res: Response) => {
  const certificate = await Certificate.findOne({
    certificateId: String(req.params.certificateId).trim(),
  });

  if (!certificate) {
    res.status(404).json({
      success: false,
      status: 'invalid',
      message: 'No certificate found matching this ID.',
    });
    return;
  }

  res.json({
    success: true,
    status: certificate.status,
    certificate: {
      certificateId: certificate.certificateId,
      studentName: certificate.studentName,
      courseTitle: certificate.courseTitle,
      instructorName: certificate.instructorName,
      completionDate: certificate.completionDate,
      issuedAt: certificate.issuedAt,
      status: certificate.status,
      revokedAt: certificate.revokedAt,
      revokeReason: certificate.revokeReason,
    },
  });
});

export const revokeCertificate = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const certificate = await Certificate.findOne({ certificateId: req.params.certificateId });
  if (!certificate) throw new AppError('Certificate not found', 404);

  const parsed = revokeSchema.safeParse(req.body || {});
  certificate.status = 'revoked';
  certificate.revokedAt = new Date();
  certificate.revokedBy = req.user._id;
  certificate.revokeReason =
    parsed.success && parsed.data.reason ? parsed.data.reason : 'Revoked by administrator';
  await certificate.save();

  res.json({ success: true, certificate });
});
