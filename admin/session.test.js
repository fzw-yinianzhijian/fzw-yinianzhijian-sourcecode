import test from 'node:test'
import assert from 'node:assert/strict'
import { rememberLogin, readLogin, forgetLogin } from './session.js'

test('a tab can restore a login without extending it, and explicitly forget it', (t) => {
  const storage = new Map()
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      setItem: (key, value) => storage.set(key, value),
      getItem: (key) => storage.get(key),
      removeItem: (key) => storage.delete(key),
    },
  })
  t.after(() => {
    forgetLogin()
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original)
    else delete globalThis.sessionStorage
  })
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  assert.equal(readLogin(), null)
  assert.equal(rememberLogin('example'), true)
  now += 90 * 60 * 1000
  assert.equal(readLogin(), 'example')
  now += 30 * 60 * 1000
  assert.equal(readLogin(), null)
  assert.equal(storage.size, 0)
  rememberLogin('next')
  forgetLogin()
  assert.equal(readLogin(), null)
  rememberLogin('bad data')
  storage.set([...storage.keys()][0], '{')
  assert.equal(readLogin(), null)
  assert.equal(storage.size, 0)
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    get() {
      throw new Error('blocked')
    },
  })
  assert.equal(rememberLogin('example'), false)
  assert.equal(readLogin(), null)
})
