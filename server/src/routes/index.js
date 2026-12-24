import { Router } from 'express';
import authRoutes from './auth.routes.js';
import healthRoutes from './health.routes.js';

// Every API module is mounted here (auth, projects, tasks, ...).
const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);

export default router;
