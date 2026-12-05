import express from 'express';
import {
  getStudentDashboard,
  applyToJob,
  registerForEvent,
  unregisterFromEvent,
  getMyApplications,
  getMyRegistrations,
  updateProfile,
  uploadResume,
  unapplyFromJob,
} from '../controllers/studentController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireStudent } from '../middleware/roleMiddleware.js';
import { resumeUpload } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.use(protect, requireStudent);

router.get('/dashboard', getStudentDashboard);
router.post('/apply', applyToJob);
router.post('/unapply', unapplyFromJob);
router.post('/resume', resumeUpload.single('resume'), uploadResume);
router.post('/register-event', registerForEvent);
router.post('/unregister-event', unregisterFromEvent);
router.get('/applications', getMyApplications);
router.get('/registrations', getMyRegistrations);
router.put('/profile', updateProfile);

export default router;
