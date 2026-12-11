import { useEffect, useState } from 'react'

import type { Finish, Product } from '../content'
import { products as staticProducts } from '../content'

export type StoredProduct = Product & {
  stock?: Partial<Record<Finish, number>>
  sortOrder?: number
  createdAt?: string
  updatedAt?: string
}

let cache: StoredProduct[] | null = null
let pending: Promise<StoredProduct[]> | null = null

export function invalidateProducts() {
  cache = null
  pending = null
}

async function fetchAll(): Promise<StoredProduct[]> {
  const res = await fetch('/api/products')
  if (!res.ok) throw new Error('catalogue unavailable')
  const data = (await res.json()) as { products?: StoredProduct[] }
  return data.products ?? []
}

export function loadProducts(): Promise<StoredProduct[]> {
  if (cache) return Promise.resolve(cache)
  if (pending) return pending
  pending = fetchAll()
    .then((list) => {
      cache = list
      pending = null
      return list
    })
    .catch((err) => {
      pending = null
      throw err
    })
  return pending
}

export function useProducts(): { products: StoredProduct[]; loading: boolean; error: string | null; reload: () => void } {
  const [products, setProducts] = useState<StoredProduct[]>(staticProducts as StoredProduct[])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = () => {
    invalidateProducts()
    setLoading(true)
    loadProducts()
      .then((list) => {
        setProducts(list.length ? list : (staticProducts as StoredProduct[]))
        setError(null)
      })
      .catch(() => {
        setProducts(staticProducts as StoredProduct[])
        setError('Catalogue unavailable, showing saved copy.')
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    let cancelled = false
    loadProducts()
      .then((list) => {
        if (cancelled) return
        setProducts(list.length ? list : (staticProducts as StoredProduct[]))
        setError(null)
      })
      .catch(() => {
        if (cancelled) return
        setProducts(staticProducts as StoredProduct[])
        setError('Catalogue unavailable, showing saved copy.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return { products, loading, error, reload }
}

export async function fetchProduct(slug: string): Promise<StoredProduct | null> {
  const res = await fetch(`/api/products/${encodeURIComponent(slug)}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error('product unavailable')
  const data = (await res.json()) as { product?: StoredProduct }
  return data.product ?? null
}
