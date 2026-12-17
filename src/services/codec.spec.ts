import { describe, expect, it } from 'vitest'
import { packJson, unpackJson } from './codec'

/**
 * Envoltorio común de las URL (T9): deflate + base64url con prefijo `z.`.
 * Todo lo que se comparte por QR o enlace pasa por aquí.
 */

describe('codec — envoltorio común de las URL', () => {
  it('ida y vuelta sin perder nada', () => {
    const valor = { a: 1, b: 'cadena', c: [true, null, { n: 3.5 }] }
    expect(unpackJson(packJson(valor))).toEqual(valor)
  })

  it('empieza por z. y no lleva caracteres peligrosos para una URL', () => {
    const payload = packJson({ informe: 'x'.repeat(200) })
    expect(payload.startsWith('z.')).toBe(true)
    expect(payload).not.toMatch(/[&#?/\\]/)
  })

  it('aprieta: el payload sale más corto que el JSON crudo', () => {
    const json = JSON.stringify({ datos: 'repetido '.repeat(200) })
    expect(packJson(JSON.parse(json)).length).toBeLessThan(json.length)
  })

  it('basura, vacío o de otro formato devuelven null, no una excepción', () => {
    expect(unpackJson('')).toBeNull()
    expect(unpackJson('%%%basura%%%')).toBeNull()
    expect(unpackJson('z.%%%basura%%%')).toBeNull()
    // un payload del formato anterior (sin prefijo) ni se interpreta
    expect(
      unpackJson('N4IgBiBcEYFoAmBTANgSwHYHsoBcBnABwCcB7AGwCMYArAG0Ac2B2ANjIg'),
    ).not.toBeTruthy()
  })

  it('acepta strings sueltos (el nombre por defecto de un guardado)', () => {
    expect(unpackJson(packJson('Lote de 4 raquetas'))).toBe('Lote de 4 raquetas')
  })
})
