import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

test('offline task selection respects scope, state, dependencies and priority', t => {
  const root = mkdtempSync(join(tmpdir(), 'trip-plan-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'scripts'))
  const script = join(root, 'scripts', 'project-check.mjs')
  copyFileSync(new URL('../scripts/project-check.mjs', import.meta.url), script)
  for (const name of ['AGENTS', 'VISION', 'ROADMAP', 'PROGRESS', 'DECISIONS', 'OPERATIONS', 'AUDIT']) {
    writeFileSync(join(root, name + '.md'), '# ' + name)
  }
  const table = [
    '| T01 | P0 | READY | manual | - | manual |',
    '| T02 | P0 | BLOCKED | local | - | blocked |',
    '| T03 | P0 | READY | local | T02 | waiting |',
    '| T04 | P2 | READY | local | - | later |',
    '| T05 | P1 | READY | local | - | first |',
    '| T06 | P1 | READY | local | - | second |'
  ].join('\n')
  function check(body) {
    writeFileSync(join(root, 'TASKS.md'), '# Tasks\n' + body)
    return spawnSync(process.execPath, [script], {encoding: 'utf8'})
  }
  assert.equal(JSON.parse(check(table).stdout).next, 'T05')
  assert.equal(JSON.parse(check(table.replace('BLOCKED', 'DONE')).stdout).next, 'T03')
  assert.equal(JSON.parse(check(table.replace('BLOCKED', 'DOING')).stdout).next, null)
  assert.equal(JSON.parse(check(table.replaceAll('READY', 'BLOCKED')).stdout).next, null)
  for (const [body, message] of [
    [table.replace('T06', 'T05'), /duplicate ID/],
    [table.replace('T02 | waiting', 'T99 | waiting'), /Unknown dependency/],
    [table.replace('T02 | waiting', 'T03 | waiting'), /Cycle/],
    [table + '\n[broken](missing.md)', /bad link/]
  ]) {
    const result = check(body)
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, message)
  }
})
