import { DeepKey, DeepValue } from '../typings/utils'

/**
 * mutable set value by key in object.
 * @param object
 * @param key - is the path separated by `.`
 * @param value
 */
export function set<T extends object, K extends DeepKey<T>>(
  object: T,
  key: K,
  value: DeepValue<T, K>,
) {
  if (typeof object !== 'object' || Array.isArray(object) || !object)
    return object

  const path = key.split('.')
  const lastKey = path.pop()!

  let current: Record<string, unknown> = object as Record<string, unknown>
  for (const segment of path) {
    const next = current[segment]
    if (typeof next !== 'object' || next === null || Array.isArray(next)) {
      current[segment] = {}
    }
    current = current[segment] as Record<string, unknown>
  }

  current[lastKey] = value
  return object
}
