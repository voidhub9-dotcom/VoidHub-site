const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const instant = '2027-01-01T00:30:00.000Z'
class Clock extends Date {
  constructor(...args) { super(...(args.length ? args : [instant])) }
  static now() { return Date.parse(instant) }
}

// Run the real TypeScript module against an isolated storage adapter. No network I/O.
function analytics(read) {
  const writes = []
  const source = fs.readFileSync(path.join(__dirname, '../lib/analytics.ts'), 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
  const module = { exports: {} }
  const requireMock = name => {
    assert.equal(name, './kv')
    return { KV_KEYS: { ANALYTICS: 'counter' }, kvReadResult: async () => read,
      kvSet: async (key, value) => { writes.push(JSON.parse(value)); return true } }
  }
  new Function('module', 'exports', 'require', 'Date', compiled)(module, module.exports, requireMock, Clock)
  return { ...module.exports, writes }
}
const found = data => ({ status: 'found', source: 'r2', value: JSON.stringify(data) })

test('a confirmed missing object is an honest empty history', async () => {
  const api = analytics({ status: 'missing', source: 'r2' })
  const summary = await api.summarizeAnalytics()
  assert.equal(summary.total, 0)
  assert.equal(summary.hasData, false)
  assert.equal(summary.daily.length, 14)
  assert.equal(summary.hourly.length, 24)
  assert(summary.daily.every(p => p.count === 0))
  assert.equal(summary.measurement, 'loader_requests')
  assert.equal(summary.accuracy, 'best_effort')
})

test('an unavailable store never becomes zero data or an overwrite', async () => {
  const api = analytics({ status: 'unavailable' })
  await assert.rejects(api.summarizeAnalytics(), { code: 'STORAGE_UNAVAILABLE' })
  await api.recordLoaderHit()
  assert.deepEqual(api.writes, [])
})

test('malformed, negative, impossible dates, and inconsistent totals are not trusted', async () => {
  for (const value of ['broken JSON', JSON.stringify({total:-1,days:{},hours:{}}),
    JSON.stringify({total:2,days:{'2026-02-30':1},hours:{}}),
    JSON.stringify({total:2,days:{'2027-01-01':3},hours:{}}),
    JSON.stringify({total:2,days:[],hours:{}})]) {
    const api = analytics({status:'found',source:'r2',value})
    await assert.rejects(api.summarizeAnalytics(), { code: 'INVALID_DATA' })
    await api.recordLoaderHit()
    assert.equal(api.writes.length, 0)
  }
})

test('summaries preserve stored totals and UTC boundaries across a year change', async () => {
  const api = analytics(found({ total:20,
    days:{'2027-01-01':5,'2026-12-31':7,'2026-12-20':3,'2026-11-01':5},
    hours:{'2027-01-01T00':5,'2026-12-31T23':2} }))
  const summary = await api.summarizeAnalytics()
  assert.deepEqual([summary.total,summary.today,summary.yesterday,summary.last7,summary.last30],[20,5,7,12,15])
  assert.equal(summary.hourly[0].timestamp,'2026-12-31T01:00:00Z')
  assert.equal(summary.hourly[23].timestamp,'2027-01-01T00:00:00Z')
  assert.equal(summary.generatedAt,instant)
  assert.equal(summary.source,'r2')
})

test('the recorder adds one request without erasing valid existing counts', async () => {
  const api = analytics(found({total:4,days:{'2027-01-01':4},hours:{'2027-01-01T00':4}}))
  await api.recordLoaderHit()
  assert.equal(api.writes.length,1)
  assert.deepEqual(api.writes[0],{total:5,days:{'2027-01-01':5},hours:{'2027-01-01T00':5}})
})
