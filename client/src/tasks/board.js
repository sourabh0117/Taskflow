import { TASK_STATUSES } from './task.js';

/** One column per status, even when empty. Tasks keep the order they arrived in. */
export const groupByStatus = (tasks) =>
  TASK_STATUSES.map(({ value, label }) => ({
    status: value,
    label,
    tasks: tasks.filter((t) => t.status === value),
  }));

/**
 * The tasks as the board should show them while moves are being saved.
 * `pending` is { [taskId]: status }. Dropping an entry undoes that move only.
 */
export const applyMoves = (tasks, pending) =>
  tasks.map((t) => (Object.hasOwn(pending, t.id) ? { ...t, status: pending[t.id] } : t));

/** A copy of `entries` without the entry for this task. Used to undo a pending move. */
export const clearEntry = (entries, id) => {
  const copy = { ...entries };
  delete copy[id];
  return copy;
};

/** The task to move, or undefined if the move would do nothing or make no sense. */
export const findMovable = (tasks, id, status) =>
  TASK_STATUSES.some((s) => s.value === status)
    ? tasks.find((t) => t.id === id && t.status !== status)
    : undefined;
