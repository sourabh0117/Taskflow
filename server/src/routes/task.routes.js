import { Router } from 'express';
import {
  createTask,
  deleteTask,
  getTask,
  listTasks,
  updateTask,
} from '../controllers/task.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware.js';
import {
  createTaskSchema,
  listTasksSchema,
  taskParamsSchema,
  updateTaskSchema,
} from '../validators/task.schema.js';

const router = Router();
const validId = validateParams(taskParamsSchema);

router.use(requireAuth);

router.get('/', validateQuery(listTasksSchema), listTasks);
router.post('/', validateBody(createTaskSchema), createTask);
router.get('/:id', validId, getTask);
router.patch('/:id', validId, validateBody(updateTaskSchema), updateTask);
router.delete('/:id', validId, deleteTask);

export default router;
