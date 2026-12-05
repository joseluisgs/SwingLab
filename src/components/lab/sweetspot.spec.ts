import { describe, expect, it } from 'vitest'
import { SS_BASE, SS_LEAD_G, sweetSpotState } from './sweetspot'

/**
 * E4-1 · «sin plomo» tiene que ser la base exacta.
 *
 * El Exp 4 arrancaba diciendo «Se mueve −0,6 cm» con el preset en «sin plomo»:
 * la masa se sumaba igualmente (306 g) y el CoP salía desplazado.
 */
describe('estado del Experimento 4 (E4-1)', () => {
  const base = sweetSpotState(0, 0)

  it('sin plomo: masa, balance y SW son los de fábrica', () => {
    expect(base.mass).toBe(300)
    expect(base.balanceCm).toBe(32)
    expect(base.sw).toBe(286.2)
  })

  it('sin plomo: la banda es idéntica a la de referencia → Δ = 0 cm', () => {
    const referencia = sweetSpotState(0, 0)
    expect(base.band).toEqual(referencia.band)
    expect(base.band.fromCm - referencia.band.fromCm).toBe(0)
    expect(base.band.copCm).toBe(46.7) // CoP de fábrica
    expect(base.band.nodeCm).toBe(52.1) // nodo = CoP + 5,4
  })

  it('con 6 g en 3 y 9 la masa suma y el CoP se va hacia la punta', () => {
    const con = sweetSpotState(SS_LEAD_G, 54)

    expect(con.mass).toBe(306)
    expect(con.balanceCm).toBeCloseTo(32.4314, 3) // (300·32 + 6·54)/306
    expect(con.sw).toBeCloseTo(297.816, 3) // 286,2 + 0,006·44²

    const delta = con.band.copCm - base.band.copCm
    expect(delta).toBeGreaterThan(0) // hacia la punta
    expect(delta).toBeLessThan(1) // pero menos de 1 cm
  })

  it('sobre el eje (x = 10) el SW no se entera', () => {
    const sobreEje = sweetSpotState(SS_LEAD_G, 10)
    expect(sobreEje.sw).toBe(SS_BASE.sw) // ΔSW = 0
    expect(sobreEje.mass).toBe(306) // …pero la masa sí suma
  })

  it('más plomo en la punta desplaza la banda más', () => {
    const enTresNueve = sweetSpotState(SS_LEAD_G, 54).band.copCm
    const enPunta = sweetSpotState(SS_LEAD_G, 66).band.copCm
    expect(enPunta).toBeGreaterThan(enTresNueve)
  })
})
