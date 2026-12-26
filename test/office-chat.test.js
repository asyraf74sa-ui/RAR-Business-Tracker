import test from 'node:test'
import assert from 'node:assert/strict'
import { createOfficeChat } from '../api/office-chat.js'

const owner = 'test-owner'
const token = 'Bearer session.for.unit.tests.only'
const env = { OFFICE_CHAT_USER_ID: owner, OPENAI_API_KEY: 'unit-test-only' }
const question = { id: 3, messages: [{ role: 'user', content: 'Apa cadangan untuk minggu ni?' }] }
const numbers = { today: 2, recent: 11, previous: 10, mr: 4, rar: 7, short: 1 }
const answer = {
  output: [{ type: 'message', content: [{ type: 'output_text', text: '  Cuba tengok stok dulu, bos.  ' }] }],
}

function harness(options = {}) {
  const auth = [],
    provider = []
  let elapsed = 0
  const request = async (url, init) => {
    if (url.endsWith('/auth/v1/user')) {
      auth.push(init.headers)
      return Response.json(options.user || { id: owner }, { status: options.authStatus || 200 })
    }
    assert.equal(url, 'https://api.openai.com/v1/responses')
    provider.push(init)
    if (options.fail) throw new Error('mock service unavailable')
    return Response.json(options.answer || answer, { status: options.providerStatus || 200 })
  }
  const handler = createOfficeChat({ env: options.env || env, request, now: () => elapsed })
  async function post(body, headers = {}, method = 'POST') {
    const out = {
      headers: {},
      setHeader(k, v) {
        this.headers[k] = v
      },
      end(value) {
        this.body = JSON.parse(value)
      },
    }
    await handler(
      { method, headers: { 'content-type': 'application/json', authorization: token, ...headers }, body },
      out
    )
    assert.equal(out.headers['Cache-Control'], 'private, no-store')
    assert.doesNotMatch(JSON.stringify(out.body), /unit-test-only|session\.for\.unit/)
    return [out.statusCode, out.body]
  }
  return {
    auth,
    provider,
    post,
    advance: (ms) => {
      elapsed += ms
    },
  }
}

test('optional AI stays off with either or both server settings absent', async () => {
  for (const settings of [{}, { OPENAI_API_KEY: 'only' }, { OFFICE_CHAT_USER_ID: owner }]) {
    const h = harness({ env: settings })
    assert.deepEqual(await h.post({ check: true }), [200, { ready: false }])
    assert.equal((await h.post(question))[0], 403)
    assert.deepEqual([h.auth.length, h.provider.length], [0, 0])
  }
})

test('malformed or unauthenticated requests never trigger a provider call', async () => {
  const h = harness()
  for (const [body, headers, code, method] of [
    [question, {}, 405, 'GET'],
    [question, { 'content-type': 'text/plain' }, 415],
    [question, { 'sec-fetch-site': 'cross-site' }, 403],
    [question, { authorization: '' }, 401],
    ['{', {}, 400],
    [[], {}, 400],
    [{ value: 'x'.repeat(19000) }, {}, 413],
  ])
    assert.equal((await h.post(body, headers, method))[0], code)
  assert.equal(h.auth.length, 0)
  assert.equal(h.provider.length, 0)
})

test('the owner is verified server-side and status checks never start a chat', async () => {
  for (const user of [{ id: 'other' }, { id: owner, is_anonymous: true }]) {
    const h = harness({ user })
    assert.deepEqual(await h.post({ check: true }), [200, { ready: false }])
    assert.equal((await h.post({ ...question, owner }))[0], 403)
    assert.equal(h.provider.length, 0)
  }
  const denied = harness({ authStatus: 401 })
  assert.equal((await denied.post(question))[0], 401)
  const h = harness()
  assert.deepEqual(await h.post({ check: true }), [200, { ready: true }])
  assert.equal(h.auth[0].Authorization, token)
  assert.equal(h.provider.length, 0)
})

test('a legitimate request shares only chosen text, a fixed persona and optional aggregate counts', async () => {
  const h = harness()
  const privateField = 'private fixture'
  const body = {
    id: 3,
    messages: [{ role: 'user', content: 'test', notes: privateField }],
    entries: privateField,
    book: privateField,
  }
  assert.deepEqual(await h.post(body), [200, { text: 'Cuba tengok stok dulu, bos.' }])
  assert.equal((await h.post({ ...body, stats: { ...numbers, notes: privateField } }))[0], 200)
  const [first, last] = h.provider.map((req) => JSON.parse(req.body))
  for (const request of h.provider) {
    assert.equal(request.headers.Authorization, 'Bearer unit-test-only')
    assert.doesNotMatch(request.body, /private fixture|unit-test-only|test-owner|session\.for\.unit/)
    const data = JSON.parse(request.body)
    assert.equal(data.store, false)
    assert.deepEqual(data.input, [{ role: 'user', content: 'test' }])
    assert.equal(data.tools, undefined)
  }
  assert.match(first.instructions, /Tiada angka dikongsi/)
  assert.match(last.instructions, /MR 4, RAR 7/)
})

test('invalid shapes and inconsistent counts fail before sending messages', async () => {
  const h = harness()
  for (const input of [
    { id: 0 },
    { id: 21 },
    { id: '3' },
    { messages: [] },
    { messages: Array(9).fill(question.messages[0]) },
    { messages: [{ role: 'user', content: '  ' }] },
    { messages: [{ role: 'assistant', content: 'Hello' }] },
    { messages: [{ role: 'system', content: 'Hello' }, question.messages[0]] },
    { messages: [{ role: 'user', content: 'a'.repeat(801) }] },
    { stats: { ...numbers, rar: 99 } },
    { stats: { ...numbers, short: 'one' } },
    { stats: { ...numbers, mr: -4 } },
  ])
    assert.equal((await h.post({ ...question, ...input }))[0], 400)
  assert.equal(h.provider.length, 0)
})

test('rate limits, timeouts and provider faults return bounded errors', async () => {
  for (const [options, status] of [
    [{ providerStatus: 429 }, 429],
    [{ providerStatus: 500 }, 502],
    [{ answer: { output: [] } }, 502],
    [{ fail: true }, 503],
  ]) {
    assert.equal((await harness(options).post(question))[0], status)
  }
  const h = harness()
  for (let n = 0; n < 10; n++) assert.equal((await h.post(question))[0], 200)
  assert.equal((await h.post(question))[0], 429)
  assert.equal(h.provider.length, 10)
  h.advance(60001)
  assert.equal((await h.post(question))[0], 200)
})
