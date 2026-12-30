// Run with: bun shared/shuffle.test.ts
import assert from 'node:assert/strict'
import { shuffled } from './shuffle.ts'

const first = () => 0
assert.equal(shuffled([{ url: 'a' }], ['url']), undefined)
assert.equal(shuffled([{ url: 'a', urlPool: ['b'] }], ['url']), undefined)
assert.deepEqual(shuffled([{ url: 'a', urlPool: ['a', 'b'] }], ['url'], first), [
	{ url: 'b', urlPool: ['a', 'b'] },
])
console.log('shuffle ok')
