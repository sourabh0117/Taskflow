/** Midnight UTC of the caller's calendar day; falls back to the UTC date. */
export const startOfDay = (today) => new Date(today ?? new Date().toISOString().slice(0, 10));

/** Unfinished and due before today. $lt never matches a null dueDate. */
export const overdueConditions = (today) => [
  { status: { $ne: 'done' } },
  { dueDate: { $lt: startOfDay(today) } },
];
