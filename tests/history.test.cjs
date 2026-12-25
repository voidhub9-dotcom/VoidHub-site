const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')

function setup() {
  const objects = new Map()
  const store = {
    r2ReadTextResult: async (k) =>
      objects.has(k) ? { status: 'found', value: objects.get(k) } : { status: 'missing' },
    r2Put: async (k, v) => !!objects.set(k, v),
    r2GetJSON: async (k) => objects.get(k),
    r2Delete: async (k) => objects.delete(k),
    r2List: async (prefix) => [...objects.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })),
  }
  store.r2PutJSON = store.r2Put
  const source = fs.readFileSync(require.resolve('../lib/history.ts'), 'utf8')
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText
  const mod = { exports: {} }
  new Function('exports', 'require', compiled)(mod.exports, (name) =>
    name === './r2' ? store : name === './games-file' ? { GAMES_FILE: 'games-v2.json' } : require(name),
  )
  return { ...mod.exports, store, objects }
}
test('undo saves the current version and keeps values out of the index', async () => {
  const { objects, libraryPath, withHistory, restore, history, store } = setup()
  objects.set(libraryPath, '["before"]')
  await withHistory(libraryPath, '[]', () => store.r2Put(libraryPath, '[]'))
  const [entry] = await history()
  assert.equal(entry.name, 'games')
  assert.equal(JSON.stringify(entry).includes('before'), false)
  assert.equal(await restore(entry.id), true)
  assert.equal(objects.get(libraryPath), '["before"]')
  assert.equal((await history()).length, 2)
})
test('no snapshots of credentials, failed writes or arbitrary restores', async () => {
  const { withHistory, restore, history, libraryPath } = setup()
  await withHistory('kv/voidhub__config.txt', 'private', async () => true)
  await withHistory(libraryPath, '[]', async () => false)
  assert.deepEqual(await history(), [])
  assert.equal(await restore('kv/voidhub__config.txt'), false)
})
test('unavailable backup storage prevents overwriting an existing version', async () => {
  const { store, withHistory, libraryPath } = setup()
  store.r2PutJSON = async () => false
  assert.equal(await withHistory(libraryPath, '[]', async () => assert.fail('unexpected write')), false)
})
