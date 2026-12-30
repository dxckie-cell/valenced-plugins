// Run with: bun plugins/theme-backgrounds/js/lib/storage.test.ts
import assert from 'node:assert/strict'
import { newBackground, shufflePool } from './storage.ts'

const bg = (album?: string, inShuffle?: boolean) => ({
	...newBackground('https://x/a.png', 1, 1),
	album,
	inShuffle,
})
const list = [bg(), bg('Cats'), bg(' Cats '), bg('Cats', false), bg('Dogs')]

assert.equal(shufflePool(list).length, 4)
assert.equal(shufflePool(list, 'Cats').length, 2)
assert.equal(shufflePool(list, 'Fish').length, 0)
console.log('storage ok')
