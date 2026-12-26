const { test } = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')
const { createHash, randomUUID } = require('node:crypto')
function load(path, mocks = {}) {
  const source = fs.readFileSync(require.resolve('../' + path + '.ts'), 'utf8')
  const js = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
  }).outputText
  const out = {}
  new Function('exports', 'require', js)(out, (id) => mocks[id] || require(id))
  return out
}
const runtime = load('lib/runtime-metrics')
const first = { server: randomUUID(), seq: 1, starts: 2, game: '123', players: 5 }
test('two scripts share one population and retries do not double count', () => {
  const s = runtime.empty()
  runtime.ingest(s, first, 0)
  assert.equal(runtime.ingest(s, first, 100), false)
  runtime.ingest(s, { ...first, seq: 3, starts: 4, players: 3 }, 200)
  assert.equal(runtime.ingest(s, { ...first, seq: 2 }, 300), false)
  runtime.ingest(s, { ...first, server: randomUUID() }, 300)
  assert.deepEqual(runtime.summarize(s, 500), { players: 8, servers: 2, starts: 6, games: { 123: 8 } })
  assert.deepEqual(runtime.summarize(s, 100300), { players: 0, servers: 0, starts: 6, games: {} })
})
test('invalid report fields are rejected', () => {
  for (const bad of [
    { players: -1 },
    { seq: 0 },
    { server: 'alice' },
    { game: '__proto__' },
    { starts: 0.5 },
  ])
    assert.equal(runtime.valid({ ...first, ...bad }), false)
})
function setup() {
  const objects = new Map()
  const mocks = {
    '@/lib/runtime-metrics': runtime,
    '@/lib/rate-limit': { isRateLimited: () => false, getClientIp: () => '' },
    '@/lib/admin-auth': { adminRequest: (req) => req.headers.has('test-admin') },
    '@/lib/r2': {
      r2ReadTextResult: async (key) =>
        objects.has(key) ? { status: 'found', value: objects.get(key) } : { status: 'missing' },
      r2Put: async (k, v) => !!objects.set(k, v),
      updateJson: async (k, init, apply) => {
        const s = objects.has(k) ? JSON.parse(objects.get(k)) : init()
        if (apply(s)) objects.set(k, JSON.stringify(s))
      },
    },
    '@/lib/analytics': { recordLoaderHit: async () => {} },
    '@/lib/kv': {
      KV_KEYS: { LOADER_SCRIPT: 'source' },
      kvGet: async (k) => (k === 'source' ? 'return 1' : null),
    },
  }
  return {
    mocks,
    objects,
    admin: load('app/api/admin/runtime/route', mocks),
    pulse: load('app/api/v1/heartbeat/route', mocks),
  }
}
const req = (body, headers = {}) =>
  new Request('https://example.org', { method: 'POST', headers, body: JSON.stringify(body) })
test('only a server token can report and rotation retires it', async () => {
  const { admin, pulse, objects } = setup()
  assert.equal((await admin.GET(req({}))).status, 401)
  const rotate = async () => (await admin.POST(req({ action: 'rotate' }, { 'test-admin': 'yes' }))).json()
  const { token } = await rotate()
  assert.notEqual(objects.get(runtime.credentialPath), token)
  const send = () => pulse.POST(req(first, { Authorization: 'Bearer ' + token }))
  assert.equal((await send()).status, 204)
  assert.equal((await send()).status, 204)
  const report = await (await admin.GET(req({}, { 'test-admin': 'yes' }))).json()
  assert.equal(report.starts, 2)
  assert.equal(report.players, 5)
  assert.equal(JSON.stringify(report).includes(first.server), false)
  await rotate()
  assert.equal((await send()).status, 401)
})
test('a pinned release rejects altered content', async () => {
  const { mocks, objects } = setup()
  const { GET } = load('app/api/loader/route', mocks)
  for (const [text, status] of [
    ['return 1', 200],
    ['return 2', 503],
  ]) {
    objects.set(runtime.pinPath, createHash('sha256').update(text).digest('hex'))
    assert.equal((await GET(new Request('https://example.org'))).status, status)
  }
})
