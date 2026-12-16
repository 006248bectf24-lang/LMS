import { Router } from 'express';
import {
  claimCertificate,
  downloadCertificatePdf,
  getMyCertificates,
  revokeCertificate,
  verifyCertificatePublic,
} from '../controllers/certificateController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// Public endpoint (no login required)
router.get('/verify/:certificateId', verifyCertificatePublic);

router.get('/my', authenticate, getMyCertificates);
router.post('/claim/:courseId', authenticate, claimCertificate);
router.get('/:certificateId/download', authenticate, downloadCertificatePdf);
router.patch('/:certificateId/revoke', authenticate, authorize('admin'), revokeCertificate);

export default router;
