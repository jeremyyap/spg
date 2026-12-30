import { expect, it } from 'vitest'

const files = import.meta.glob('./*/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

/** What more than one game needs belongs in src/tv, src/phone or src/shared. See "Shared parts" in the README. */
it('has games that never use each other’s files', () => {
  const games = new Set(Object.keys(files).map((f) => f.split('/')[1]))
  expect(games.size).toBeGreaterThan(5)
  const borrowed = Object.entries(files).flatMap(([file, text]) =>
    [...text.matchAll(/(?:from|import)\s*\(?'([^']+)'/g)]
      .map(([, path]) => new URL(path, `file:///games/${file.slice(2)}`).pathname.split('/'))
      .filter(([, top, game]) => top === 'games' && games.has(game) && game !== file.split('/')[1])
      .map((path) => `${file} uses ${path.join('/')}`))
  expect(borrowed).toEqual([])
})
