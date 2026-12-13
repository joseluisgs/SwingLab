import { describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import es from './es-ES.json'
import en from './en.json'

/**
 * Todos los mensajes de ambos idiomas deben COMPILAR con vue-i18n.
 *
 * `baseCompile` por separado no basta: hay mensajes que pasan el compilador
 * suelto y revientan al traducirlos con la instancia real (un `{{` mal anidado
 * deja la app entera en blanco). Este test los recorre todos con `t()`.
 */
type Node = string | { [k: string]: Node }

function leafKeys(obj: { [k: string]: Node }, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k
    if (typeof v === 'string') return [key]
    if (v && typeof v === 'object') return leafKeys(v, key)
    return []
  })
}

function valueAt(obj: { [k: string]: Node }, path: string): string {
  let cur: Node = obj
  for (const part of path.split('.')) {
    if (typeof cur !== 'object' || cur === null) return ''
    cur = cur[part as keyof typeof cur] as Node
  }
  return typeof cur === 'string' ? cur : ''
}

/** Parámetros dummy para todos los huecos que pida el mensaje. */
function paramsFor(msg: string): Record<string, string> | string[] {
  if (/\{\d+\}/.test(msg)) return ['X']
  const named: Record<string, string> = {}
  // doble llave = interpolación normal; llave simple = hueco de `i18n-t`
  // (los enlaces de «Créditos y fuentes»), que también hay que rellenar
  for (const m of msg.matchAll(/\{\{?\s*([\w.]+)\s*\}?\}/g)) named[m[1]!] = 'X'
  return named
}

const i18n = createI18n({
  legacy: false,
  locale: 'es',
  fallbackLocale: 'en',
  messages: { es, en },
})
const translate = i18n.global.t as (key: string, p?: unknown) => string

function collect(messages: Record<string, Node>): string[] {
  const broken: string[] = []
  for (const key of leafKeys(messages)) {
    const msg = valueAt(messages, key)
    try {
      translate(key, paramsFor(msg))
    } catch (e) {
      broken.push(`${key} → ${(e as Error).message.split('\n')[0]}`)
    }
  }
  return broken
}

describe('mensajes i18n', () => {
  it('es-ES: todos compilan al traducirlos', () => {
    expect(collect(es as Record<string, Node>)).toEqual([])
  })

  it('en: todos compilan al traducirlos', () => {
    expect(collect(en as Record<string, Node>)).toEqual([])
  })
})
