import { FILTERS, addTask, toggleTask, removeTask, visibleTasks, countRemaining, parseSaved } from './task-logic.js';

const KEY = 'tasks';
let tasks = parseSaved(localStorage.getItem(KEY) || '[]');
let filter = 'all';
const list = document.getElementById('list');
const input = document.getElementById('new-task');
const error = document.getElementById('error');

function save() { localStorage.setItem(KEY, JSON.stringify(tasks)); }
function render() {
  list.replaceChildren();
  for (const task of visibleTasks(tasks, filter)) {
    const li = document.createElement('li');
    li.className = task.done ? 'done' : '';
    const box = document.createElement('input');
    box.type = 'checkbox'; box.checked = task.done; box.setAttribute('aria-label', `Mark ${task.title} as done`);
    box.onchange = () => { tasks = toggleTask(tasks, task.id); save(); render(); };
    const label = document.createElement('span'); label.textContent = task.title;
    const del = document.createElement('button');
    del.type = 'button'; del.textContent = 'Delete'; del.setAttribute('aria-label', `Delete ${task.title}`);
    del.onclick = () => { tasks = removeTask(tasks, task.id); save(); render(); };
    li.append(box, label, del); list.append(li);
  }
  document.getElementById('count').textContent = `${countRemaining(tasks)} left`;
  for (const f of FILTERS) document.getElementById(`f-${f}`).setAttribute('aria-pressed', String(f === filter));
}
document.getElementById('add-form').onsubmit = event => {
  event.preventDefault();
  error.textContent = '';
  try {
    const next = addTask(tasks, input.value);
    if (next === tasks) { error.textContent = 'Type a task first.'; return; }
    tasks = next; save(); input.value = ''; render();
  } catch (e) { error.textContent = e.message; }
};
for (const f of FILTERS) document.getElementById(`f-${f}`).onclick = () => { filter = f; render(); };
render();
