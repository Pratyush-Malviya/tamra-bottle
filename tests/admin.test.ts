import { expect, test } from 'bun:test'
import { validateProduct } from '../src/server/products'

test('validateProduct rejects missing slug and name', () => {
  const result = validateProduct({} as any)
  expect(result.ok).toBe(false)
  if (!result.ok) {
    expect(result.errors.some((e) => e.includes('slug'))).toBe(true)
    expect(result.errors.some((e) => e.includes('name'))).toBe(true)
  }
})

test('validateProduct accepts a minimal valid product', () => {
  const result = validateProduct({
    slug: 'test-1',
    name: 'Test',
    family: 'flask',
    capacityMl: 500,
    price: 10,
    silhouette: [
      [0.1, 0],
      [0.2, 1],
    ],
    neckRadius: 0.18,
    cap: 'threaded',
    finishes: ['polished'],
  } as any)
  expect(result.ok).toBe(true)
})
