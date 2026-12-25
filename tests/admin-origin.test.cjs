const {test} = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')

const source = fs.readFileSync(require.resolve('../lib/admin-auth.ts'), 'utf8')
const code = ts.transpileModule(source, {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}
}).outputText
const auth = {}
new Function('exports','require','process',code)(auth,require,{env:{NODE_ENV:'production',ADMIN_PASSWORD:'test-only'}})

function request(origin) {
  return new Request('https://upstream.vercel.app/api/admin/auth', {
    method:'POST', headers:{origin, host:'upstream.vercel.app'}
  })
}
test('production sign-in accepts the public origin behind the proxy', () => {
  const req = request('https://www.voidon.top')
  assert.equal(auth.sameSite(req), true)
  assert.equal(auth.adminRequest(req), false)
  assert.equal(auth.sameSite(request('https://upstream.vercel.app')), true)
})
test('untrusted origins cannot submit admin requests', () => {
  for (const origin of ['http://www.voidon.top','https://www.voidon.top.example.org','null','https://example.org']) {
    assert.equal(auth.sameSite(request(origin)),false)
  }
})
