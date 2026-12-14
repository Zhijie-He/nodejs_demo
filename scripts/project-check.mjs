// Offline diagnostics only. No locks, scheduling, shell execution or writes.
import { readFileSync, existsSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../', import.meta.url))
const files = ['AGENTS', 'VISION', 'ROADMAP', 'TASKS', 'PROGRESS', 'DECISIONS', 'OPERATIONS', 'AUDIT']
const docs = {}
for (const name of files) {
  const file = resolve(root, name + '.md')
  const body = readFileSync(file, 'utf8')
  assert(body.startsWith('# '), name + ' missing title')
  docs[name] = body
  for (const [, target] of body.matchAll(/\]\(([^)]+)\)/g)) {
    if (/^https?:\/\//.test(target)) continue
    const dest = resolve(dirname(file), target.split('#')[0])
    assert(dest.startsWith(root.replace(/\/$/, '') + sep) && existsSync(dest), name + ' bad link ' + target)
  }
}

const tasks = new Map()
for (const line of docs.TASKS.split(/\r?\n/)) {
  if (!line.startsWith('|') || /^\| (ID |---)/.test(line)) continue
  const fields = line.split('|').slice(1, -1).map(x => x.trim())
  assert.equal(fields.length, 6, line)
  const [id, priority, state, scope, deps, goal] = fields
  assert(/^T\d+$/.test(id) && !tasks.has(id), 'Invalid or duplicate ID ' + id)
  assert(/^P[012]$/.test(priority) && goal, id + ' invalid priority or goal')
  assert(['READY','DOING','BLOCKED','DONE'].includes(state), id + ' invalid state')
  assert(['local','manual'].includes(scope), id + ' invalid scope')
  tasks.set(id, { id, priority, state, scope, deps: deps === '-' ? [] : deps.split(',').map(x => x.trim()) })
}
assert(tasks.size, 'No tasks')
const checked = new Set()
function visit(id, stack = []) {
  assert(tasks.has(id), 'Unknown dependency ' + id)
  assert(!stack.includes(id), 'Cycle: ' + [...stack, id].join(' > '))
  if (checked.has(id)) return
  for (const d of tasks.get(id).deps) visit(d, [...stack, id])
  checked.add(id)
}
for (const id of tasks.keys()) visit(id)
const rows = [...tasks.values()]
const satisfied = t => t.deps.every(d => tasks.get(d).state === 'DONE')
for (const t of rows) if (t.state === 'DONE') assert(satisfied(t), t.id + ' incomplete dependency')
const active = rows.filter(t => t.state === 'DOING')
assert(active.length <= 1, 'Multiple active tasks')
const next = rows.filter(t => t.scope === 'local' && t.state === 'READY' && satisfied(t))
  .sort((a, b) => a.priority.localeCompare(b.priority))[0]
console.log(JSON.stringify({
  documents: files.length, tasks: tasks.size, active: active[0]?.id ?? null,
  next: active.length ? null : next?.id ?? null, readOnly: true
}))
