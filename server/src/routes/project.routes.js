import { Router } from 'express';
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from '../controllers/project.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware.js';
import {
  createProjectSchema,
  listProjectsSchema,
  projectParamsSchema,
  updateProjectSchema,
} from '../validators/project.schema.js';

const router = Router();
const validId = validateParams(projectParamsSchema);

router.use(requireAuth);

router.get('/', validateQuery(listProjectsSchema), listProjects);
router.post('/', validateBody(createProjectSchema), createProject);
router.get('/:id', validId, getProject);
router.patch('/:id', validId, validateBody(updateProjectSchema), updateProject);
router.delete('/:id', validId, deleteProject);

export default router;
