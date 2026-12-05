import express from 'express';
import multer from 'multer';
import {
  getDashboardAnalytics,
  getTrackedStudentsList,
  downloadPostExcel,
  getAllStudents,
  importStudents,
  triggerCron,
} from '../controllers/adminController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireAdmin } from '../middleware/roleMiddleware.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

router.use(protect, requireAdmin);

router.get('/analytics', getDashboardAnalytics);
router.get('/posts/:id/students', getTrackedStudentsList);
router.get('/posts/:id/excel', downloadPostExcel);
router.get('/students', getAllStudents);
router.post('/students/import', upload.single('file'), importStudents);
router.post('/cron/trigger', triggerCron);

export default router;
