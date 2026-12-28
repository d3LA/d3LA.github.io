import { learnModules } from './modules/learn/registry'

type Address = { pathname: string; search: string; hash: string }

/**
 * Older links look like `/#/learn?module=02`.
 * Returns the current address for one of those, or undefined for a current link.
 */
export function newAddressFor({ pathname, search, hash }: Address): string | undefined {
  const isOld = hash.startsWith('#/')
  const [path, query = ''] = isOld ? hash.slice(1).split('?') : [pathname, search]
  const moduleId = new URLSearchParams(query).get('module')
  if (moduleId && /^\/learn\/?$/.test(path)) {
    const mod = learnModules.find((entry) => entry.id === moduleId)
    return mod ? `/learn/${mod.slug}` : '/learn'
  }
  // One leading slash only, so an old link can never point to another site.
  return isOld ? path.replace(/^[/\\]+/, '/') : undefined
}
