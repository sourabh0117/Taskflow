import { Router } from 'express';
import { getStats } from '../controllers/dashboard.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateQuery } from '../middleware/validate.middleware.js';
import { dashboardSchema } from '../validators/dashboard.schema.js';

const router = Router();

router.use(requireAuth);
router.get('/stats', validateQuery(dashboardSchema), getStats);

export default router;
