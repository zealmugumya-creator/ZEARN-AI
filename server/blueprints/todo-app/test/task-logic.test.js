import test from 'node:test';
import assert from 'node:assert/strict';
import { addTask, toggleTask, removeTask, visibleTasks, countRemaining, parseSaved } from '../task-logic.js';

test('adding trims text and ignores empty or whitespace-only input', () => {
  assert.equal(addTask([], '   ').length, 0);
  assert.equal(addTask([], '').length, 0);
  const once = addTask([], '  buy   milk ', 1);
  assert.equal(once.length, 1);
  assert.equal(once[0].title, 'buy milk');
  assert.equal(once[0].done, false);
  assert.throws(() => addTask([], 'x'.repeat(201)), /200/);
});

test('toggle flips only the chosen task and delete removes only it', () => {
  let tasks = addTask(addTask([], 'a', 1), 'b', 2);
  tasks = toggleTask(tasks, tasks[0].id);
  assert.deepEqual(tasks.map(t => t.done), [true, false]);
  tasks = removeTask(tasks, tasks[0].id);
  assert.deepEqual(tasks.map(t => t.title), ['b']);
});

test('filters show all, active and completed tasks', () => {
  let tasks = addTask(addTask(addTask([], 'a', 1), 'b', 2), 'c', 3);
  tasks = toggleTask(tasks, tasks[1].id);
  assert.equal(visibleTasks(tasks, 'all').length, 3);
  assert.deepEqual(visibleTasks(tasks, 'active').map(t => t.title), ['a', 'c']);
  assert.deepEqual(visibleTasks(tasks, 'completed').map(t => t.title), ['b']);
  assert.equal(countRemaining(tasks), 2);
});

test('saved data survives a round trip and bad data is ignored', () => {
  const tasks = toggleTask(addTask([], 'keep me', 5), '5-0');
  assert.deepEqual(parseSaved(JSON.stringify(tasks)), tasks);
  assert.deepEqual(parseSaved('not json'), []);
  assert.deepEqual(parseSaved('{"a":1}'), []);
  assert.deepEqual(parseSaved('[{"id":1},{"id":"x","title":"ok"}]'), [{ id: 'x', title: 'ok', done: false }]);
});
