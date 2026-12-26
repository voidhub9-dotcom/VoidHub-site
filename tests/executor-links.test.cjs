const { test } = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')
const source = fs.readFileSync(
  require.resolve('../lib/executor-links.ts'),
  'utf8',
)
const helpers = {}
new Function(
  'exports',
  ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText,
)(helpers)
const { links, resolveLinks, lookup } = helpers
test('WEAO links are resolved per field without writing into saved settings', () => {
  const saved = { websiteUrl: 'https://example.org/custom' }
  const feed = links('https://example.com', 'https://discord.gg/demo')
  assert.deepEqual(resolveLinks(saved, feed), {
    ...saved,
    discordUrl: 'https://discord.gg/demo',
  })
  assert.equal(saved.discordUrl, undefined)
  assert.deepEqual(resolveLinks(saved, null), saved)
})
test('invalid protocols, downloads, fake invites and credentials are omitted', () => {
  assert.deepEqual(
    links('javascript:alert()', 'https://discord.gg.example.org/x'),
    {},
  )
  assert.deepEqual(
    links('https://example.org/bin.exe', 'https://user@discord.gg/code'),
    {},
  )
  assert.deepEqual(
    links('https://example.org', 'https://example.org/discord'),
    {
      websiteUrl: 'https://example.org/',
      discordUrl: 'https://example.org/discord',
    },
  )
})
test('name matching ignores punctuation but rejects ambiguous matches', () => {
  const row = { name: 'Test' }
  assert.equal(lookup({ 'test tool': row }, 'Test-Tool'), row)
  assert.equal(lookup({ 'test tool': row, 'test.tool': {} }, 'Test-Tool'), null)
  assert.equal(lookup({}, 'constructor'), null)
})
