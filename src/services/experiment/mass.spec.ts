import { describe, expect, it } from 'vitest'
import { massText, massTextMax, splitMassText } from './mass'

describe('splitMassText', () => {
  it('dos decimales: 1,5 g son 0,75 + 0,75, nunca 0,8', () => {
    expect(splitMassText(1.5, 'es-ES')).toBe('0,75')
    expect(splitMassText(2, 'es-ES')).toBe('1,00')
    expect(splitMassText(1.5, 'en-US')).toBe('0.75')
    expect(splitMassText(0.1, 'es-ES')).toBe('0,05')
  })

  it('el texto cuadra con la suma: dos veces lo mostrado = la masa', () => {
    for (let i = 1; i <= 50; i++) {
      const massG = i / 10 //0,1 →5,0 g, el rango real del deslizador
      const shown = Number(splitMassText(massG, 'es-ES').replace(',', '.'))
      expect(shown * 2).toBeCloseTo(massG, 5)
    }
  })
})

describe('massText / massTextMax', () => {
  it('exacto fuerza las cifras; recortado no añade ceros', () => {
    expect(massText(300, 1, 'es-ES')).toBe('300,0')
    expect(massTextMax(300, 1, 'es-ES')).toBe('300')
    expect(massTextMax(1.5, 1, 'es-ES')).toBe('1,5')
    expect(massTextMax(0.75, 2, 'es-ES')).toBe('0,75')
  })
})
