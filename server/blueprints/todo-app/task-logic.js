// Pure to-do rules. No browser APIs here, so they can be tested directly.
export const FILTERS = ['all', 'active', 'completed'];

export function addTask(tasks, title, now = Date.now()) {
  const clean = typeof title === 'string' ? title.trim().replace(/\s+/g, ' ') : '';
  if (!clean) return tasks;                       // empty or whitespace-only input creates nothing
  if (clean.length > 200) throw new Error('A task can be at most 200 characters');
  return [...tasks, { id: `${now}-${tasks.length}`, title: clean, done: false }];
}
export function toggleTask(tasks, id) {
  return tasks.map(t => (t.id === id ? { ...t, done: !t.done } : t));
}
export function removeTask(tasks, id) {
  return tasks.filter(t => t.id !== id);
}
export function visibleTasks(tasks, filter) {
  if (filter === 'active') return tasks.filter(t => !t.done);
  if (filter === 'completed') return tasks.filter(t => t.done);
  return tasks;
}
export function countRemaining(tasks) {
  return tasks.filter(t => !t.done).length;
}
export function parseSaved(json) {
  try {
    const list = JSON.parse(json);
    return Array.isArray(list) ? list.filter(t => t && typeof t.id === 'string' && typeof t.title === 'string').map(t => ({ id: t.id, title: t.title, done: t.done === true })) : [];
  } catch { return []; }
}
