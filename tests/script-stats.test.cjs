const { test } = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')
function load(name, mocks = {}) {
  const file = fs.readFileSync(require.resolve('../' + name + '.ts'), 'utf8')
  const out = {}
  new Function(
    'exports',
    'require',
    ts.transpileModule(file, {
      compilerOptions: {
        target: ts.ScriptTarget.ES2020,
        module: ts.ModuleKind.CommonJS,
      },
    }).outputText,
  )(out, (id) => mocks[id] || require(id))
  return out
}
const lib = load('lib/script-stats')
const { snippet } = load('lib/script-snippet')
const id = 'vh_' + 'a'.repeat(32)
const start = {
  project: id,
  run: 'd820acbd-2132-49a5-83da-fb8458387c3e',
  seq: 0,
  kind: 'start',
  game: '52',
}
test('one-line client uses a fixed VoidHub URL and accepts only a public project ID', () => {
  const code = snippet(id)
  assert.equal(code.split('\n').length, 1)
  assert.ok(code.includes('pcall(function()'))
  assert.ok(code.includes('game:HttpGet("https://www.voidon.top/sdk/v1.lua")'))
  assert.ok(code.includes(id))
  assert.ok(code.length < 180)
  assert.equal(snippet(id + '"'), '')
  assert.doesNotMatch(code, /UserId|LocalPlayer|Authorization/i)
  assert.equal(snippet('bad'), '')
})
test('one start, repeated heartbeat and a stop do not inflate runs', () => {
  const s = { ...lib.empty(), id }
  assert.equal(lib.apply(s, start, 0), 204)
  assert.equal(lib.apply(s, start, 1), 208)
  const beat = { ...start, seq: 1, kind: 'beat' }
  assert.equal(lib.apply(s, beat, 300000), 204)
  assert.equal(lib.apply(s, beat, 301000), 208)
  assert.equal(lib.report(s, 600000).live, 1)
  assert.equal(lib.report(s, 690000).live, 0)
  assert.equal(lib.apply(s, { ...start, seq: 2, kind: 'end' }, 700000), 204)
  assert.equal(lib.report(s, 700001).live, 0)
  assert.equal(lib.report(s, 700001).all, 1)
  assert.equal(JSON.stringify(lib.report(s, 700001)).includes(start.run), false)
})
test('project lifecycle and public event validation', async () => {
  const state = lib.empty()
  const mocks = {
    '@/lib/script-stats': lib,
    '@/lib/admin-auth': { adminRequest: (req) => req.headers.has('test') },
    '@/lib/rate-limit': { getClientIp: () => '', isRateLimited: () => false },
    '@/lib/r2': {
      updateJson: async (k, init, apply) => apply(state),
      r2ReadTextResult: async () => ({
        status: 'found',
        value: JSON.stringify(state),
      }),
    },
  }
  const admin = load('app/api/admin/script-stats/route', mocks)
  const events = load('app/api/v1/events/route', mocks)
  const req = (body, priv = false) =>
    new Request('https://example.org/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(priv ? { test: '1' } : {}),
      },
      body: JSON.stringify(body),
    })
  const act = (action) => admin.POST(req({ action, id: state.id }, true))
  assert.equal((await admin.POST(req({ action: 'create', id: '' }))).status, 401)
  assert.equal((await act('create')).status, 200)
  const run = { ...start, project: state.id }
  assert.equal((await events.POST(req({ ...run, run: 'bad' }))).status, 400)
  assert.equal((await events.POST(req(run))).status, 204)
  await act('pause')
  assert.equal((await events.POST(req(run))).status, 403)
  await act('resume')
  await act('rotate')
  assert.equal((await events.POST(req(run))).status, 403)
  assert.equal(state.all, 1)
  assert.equal((await events.POST(req({ ...run, project: state.id }))).status, 204)
  assert.equal(state.all, 2)
})
test('combined activity includes past starts once and excludes heartbeats, retries and stops', () => {
  const { combine } = load('lib/activity')
  const now = Date.parse('2026-12-26T12:00Z')
  const s = { ...lib.empty(), id, all: 274, days: { '2026-12-26': { starts: 274, beats: 15, ends: 1 } } }
  lib.apply(s, start, now)
  lib.apply(s, start, now)
  lib.apply(s, { ...start, seq: 1, kind: 'beat' }, now + 300000)
  lib.apply(s, { ...start, seq: 2, kind: 'end' }, now + 310000)
  const input = {
    total: 64943,
    daily: [
      { date: '2026-12-25', count: 8017 },
      { date: '2026-12-26', count: 11263 },
    ],
    hourly: [{ timestamp: '2026-12-26T12:00:00Z', count: 10 }],
  }
  const stats = combine(input, lib.report(s, now + 320000))
  assert.equal(stats.total, 65218)
  assert.equal(stats.today, 11538)
  assert.equal(stats.yesterday, 8017)
  assert.equal(stats.hourly[0].total, 11)
  assert.equal(stats.starts, 275)
  assert.equal(input.total, 64943)
})
