import express from 'express';
import {
  createPost,
  getPosts,
  getPostById,
  updatePost,
  publishPost,
  archivePost,
  deletePost,
  previewEligibility,
} from '../controllers/postController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireAdmin } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getPosts);
router.get('/:id', getPostById);

// Admin-only post management routes
router.post('/preview-eligibility', requireAdmin, previewEligibility);
router.post('/', requireAdmin, createPost);
router.put('/:id', requireAdmin, updatePost);
router.patch('/:id/publish', requireAdmin, publishPost);
router.patch('/:id/archive', requireAdmin, archivePost);
router.delete('/:id', requireAdmin, deletePost);

export default router;
