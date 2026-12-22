import { describe, expect, it } from 'vitest'
import {
  applyPins,
  isHoopZone,
  MATCH_ZONES,
  neckCmOf,
  solveMatching,
  studySw,
  zoneOfCm,
  type LotRacquet,
  type MatchingOptions,
  type MatchingResult,
} from './matching'
import { computeBalanceCm } from '@/services/physics/balance'
import { deltaSw } from '@/services/physics/swingweight'
import { deltaTw } from '@/services/physics/twistweight'
import { lateralRAt } from '@/services/experiment/compute'

/**
 * Tests del motor de matching — la fórmula y el método según los documentos de estudio del proyecto (privados):
 *
 *  · ley de mínimos y cuello de botella;
 *  · igualdad de peso entre todas;
 *  · viabilidad imposible explicada («no se puede bajar el SW»);
 *  · modo pro con TW;
 *  · paso discreto (múltiplos del paso);
 *  · alternativas distintas (frente de Pareto);
 *  · verificación con LAS MISMAS fórmulas que la app;
 *  · coste: un lote de 10, instantáneo.
 */

const TOL = { weightG: 0, balanceCm: 0.2, sw: 1, tw: 0.1 }

const A: LotRacquet = { id: 'A', weightG: 300, balanceCm: 32, sw: 300, tw: 6.4 }
const B: LotRacquet = { id: 'B', weightG: 301, balanceCm: 32.1, sw: 301, tw: 6.6 }

function opts(over: Partial<MatchingOptions> = {}): MatchingOptions {
  return { tolerance: TOL, ...over }
}

/** Todas las piezas de un plan, plana. */
function pieces(r: MatchingResult) {
  return r.plans.flatMap((p) => p.perRacquet.flatMap((rp) => rp.additions))
}

describe('matching · viabilidad y ley de mínimos', () => {
  it('un lote ya igualado no necesita masa', () => {
    const r = solveMatching([A, { ...A, id: 'A2' }], opts())
    expect(r.feasible).toBe(true)
    expect(r.weightTargetG).toBeCloseTo(300, 6)
    expect(r.needs.every((n) => n.addedG < 1e-9)).toBe(true)
    expect(r.plans).toHaveLength(1)
    expect(r.plans[0]?.pieces).toBe(0)
    expect(r.plans[0]?.totalAddedG).toBeCloseTo(0, 6)
  })

  it('la ley de mínimos: el peso del lote lo marca la más pesada y todas igualan', () => {
    // modo «dentro de tolerancia»: la caja del usuario manda y el peso
    // común queda en el mínimo posible
    const r = solveMatching([A, B], opts({ igualacion: 'tolerancia' }))
    expect(r.feasible).toBe(true)
    // la más pesada (B, 301 g) marca el suelo del lote
    expect(r.weightTargetG).toBeGreaterThanOrEqual(301 - 1e-6)
    expect(r.weightTargetG).toBeLessThan(301.6)
    const needA = r.needs.find((n) => n.racquetId === 'A')
    const needB = r.needs.find((n) => n.racquetId === 'B')
    expect(needA?.addedG).toBeCloseTo(r.weightTargetG - 300, 6)
    expect(needB?.addedG).toBeCloseTo(Math.max(0, r.weightTargetG - 301), 6)
    expect(needB?.addedG).toBeLessThan(0.6)
    expect(r.bottleneck).not.toBeNull()

    // todas las finales igualan el peso objetivo y cumplen la caja
    expect(r.plans.length).toBeGreaterThan(0)
    for (const p of r.plans) {
      for (const rp of p.perRacquet) {
        expect(Math.abs(rp.after.weightG - r.weightTargetG)).toBeLessThan(1e-6)
        expect(Math.abs(rp.after.balanceCm - (r.target.balanceCm as number))).toBeLessThanOrEqual(
          TOL.balanceCm + 1e-9,
        )
        expect(Math.abs(rp.after.sw - (r.target.sw as number))).toBeLessThanOrEqual(TOL.sw + 1e-9)
      }
    }
  })

  it('en igualación exacta todas terminan en el objetivo, aunque el peso común suba', () => {
    const r = solveMatching([A, B], opts({ igualacion: 'exacta' }))
    expect(r.feasible).toBe(true)
    expect(r.weightTargetG).toBeGreaterThanOrEqual(301 - 1e-6)
    expect(r.plans.length).toBeGreaterThan(0)
    for (const p of r.plans) {
      for (const rp of p.perRacquet) {
        expect(Math.abs(rp.after.balanceCm - (r.target.balanceCm as number))).toBeLessThan(
          0.1 + 1e-9,
        )
        expect(Math.abs(rp.after.sw - (r.target.sw as number))).toBeLessThan(1)
      }
    }
  })

  it('con el SW repartido y las tolerancias a cero, iguala en vez de no tener objetivo', () => {
    // mi lote (16/12/2026): cuatro raquetas a 300 g y 32 cm con
    // el SW de 286,2 a 296,2 y las tres tolerancias a cero
    const lote: LotRacquet[] = [
      { id: 'E', weightG: 300, balanceCm: 32, sw: 286.2 },
      { id: 'D', weightG: 300, balanceCm: 32, sw: 288.2 },
      { id: 'A', weightG: 300, balanceCm: 32, sw: 291.2 },
      { id: 'V', weightG: 300, balanceCm: 32, sw: 296.2 },
    ]
    const r = solveMatching(
      lote,
      opts({
        tolerance: { weightG: 0, balanceCm: 0, sw: 0, tw: 0 },
        igualacion: 'exacta',
      }),
    )
    expect(r.feasible).toBe(true)
    expect(r.plans.length).toBeGreaterThan(0)
    for (const p of r.plans) {
      for (const rp of p.perRacquet) {
        expect(Math.abs(rp.after.weightG - r.weightTargetG)).toBeLessThan(1e-6)
        expect(Math.abs(rp.after.sw - (r.target.sw as number))).toBeLessThan(0.6)
        expect(Math.abs(rp.after.balanceCm - (r.target.balanceCm as number))).toBeLessThan(0.15)
      }
    }
  })

  it('con mi lote, tolerancias 4/6/3 y «Dentro de tolerancia», con plan sale el plan', () => {
    const lote: LotRacquet[] = [
      { id: 'E', weightG: 300, balanceCm: 32, sw: 286.2 },
      { id: 'D', weightG: 300, balanceCm: 32, sw: 288.2 },
      { id: 'A', weightG: 300, balanceCm: 32, sw: 291.2 },
      { id: 'V', weightG: 300, balanceCm: 32, sw: 296.2 },
    ]
    const r = solveMatching(
      lote,
      opts({
        tolerance: { weightG: 4, balanceCm: 0.6, sw: 3, tw: 0.1 },
        igualacion: 'tolerancia',
        reparto: 'live',
      }),
    )
    expect(r.feasible).toBe(true)
    expect(r.plans.length).toBeGreaterThan(0)
    expect(r.plans[0]?.pieces).toBeGreaterThan(0)
  })

  it('con la garganta vetada, con tolerancia de SW moderada sí sale reparto', () => {
    const lote: LotRacquet[] = [
      { id: 'E', weightG: 300, balanceCm: 32, sw: 286.2 },
      { id: 'D', weightG: 300, balanceCm: 32, sw: 288.2 },
      { id: 'A', weightG: 300, balanceCm: 32, sw: 291.2 },
      { id: 'V', weightG: 300, balanceCm: 32, sw: 296.2 },
    ]
    const r = solveMatching(
      lote,
      opts({
        tolerance: { weightG: 0, balanceCm: 0.6, sw: 3, tw: 0.1 },
        bannedZones: ['throat'],
        igualacion: 'exacta',
      }),
    )
    expect(r.feasible).toBe(true)
    expect(pieces(r).some((a) => a.zone === 'throat')).toBe(false)
  })

  it('si una raqueta está muy por encima, el objetivo sube para incluirla en vez de darlo por imposible', () => {
    const hi: LotRacquet = { id: 'H', weightG: 300, balanceCm: 32, sw: 310 }
    const lo: LotRacquet = { id: 'L', weightG: 300, balanceCm: 32, sw: 300 }
    const r = solveMatching([hi, lo], opts())
    // el SW no baja: la única forma de igualar es subir el objetivo hasta
    // la de arriba y que la de abajo lo alcance con masa
    expect(r.feasible).toBe(true)
    expect(r.target.sw).toBeGreaterThanOrEqual(309)
    expect(r.plans.length).toBeGreaterThan(0)
    for (const p of r.plans) {
      for (const rp of p.perRacquet) {
        expect(Math.abs(rp.after.sw - (r.target.sw as number))).toBeLessThan(0.6)
      }
    }
  })

  it('con tolerancia de peso de ±1 el lote sigue cuadrando', () => {
    const r = solveMatching([A, B], opts({ tolerance: { ...TOL, weightG: 1 } }))
    expect(r.feasible).toBe(true)
    const pesos = r.plans[0]?.perRacquet.map((rp) => rp.after.weightG) ?? []
    const spread = Math.max(...pesos) - Math.min(...pesos)
    expect(spread).toBeLessThanOrEqual(1 + 1e-9)
  })
})

describe('matching · zonas vetadas (T2)', () => {
  it('con la garganta vetada no sale masa en la garganta y el reparto sigue cuadrando', () => {
    const r = solveMatching([A, B], opts({ bannedZones: ['throat'] }))
    expect(r.feasible).toBe(true)
    expect(r.plans.length).toBeGreaterThan(0)
    expect(pieces(r).some((a) => a.zone === 'throat')).toBe(false)
    for (const p of r.plans) {
      for (const rp of p.perRacquet) {
        expect(Math.abs(rp.after.weightG - r.weightTargetG)).toBeLessThan(1e-6)
      }
    }
  })

  it('si el veto deja la caja sin salida, el motivo es «banned» y no otro', () => {
    // bajar el balance a 31 solo se puede desde el mango; vetado, no hay
    // por dónde — y sin vetar, el mismo lote sí cabe.
    const r = solveMatching(
      [A, B],
      opts({ target: { balanceCm: 31, sw: 300 }, bannedZones: ['handle'] }),
    )
    expect(r.feasible).toBe(false)
    expect(r.reason).toBe('banned')
    expect(r.plans).toHaveLength(0)

    const sinVeto = solveMatching([A, B], opts({ target: { balanceCm: 31, sw: 300 } }))
    expect(sinVeto.feasible).toBe(true)
  })

  it('cuando no hay plan, explica por qué con números (F2)', () => {
    const r = solveMatching(
      [A, B],
      opts({ target: { balanceCm: 31, sw: 300 }, bannedZones: ['handle'] }),
    )
    expect(r.feasible).toBe(false)
    const m = r.motivo
    expect(m).toBeTruthy()
    if (!m) return
    // el rango que la raqueta alcanza no toca el que pide la caja
    const solape = Math.min(m.alcanzable[1], m.pedido[1]) - Math.max(m.alcanzable[0], m.pedido[0])
    expect(solape).toBeLessThan(0)
    expect(['balance', 'sw', 'tw']).toContain(m.eje)
  })
})

describe('matching · masa fija (T4)', () => {
  it('la masa fija pasa al estado base y su zona queda vetada para el resto', () => {
    // «Pongo 2 g en la garganta y a partir de aquí mídeme el resto»
    const base: LotRacquet = { id: 'A', weightG: 300, balanceCm: 32, sw: 300, tw: 6.4 }
    const conFija = applyPins(base, [{ massG: 2, xCm: 25 }])
    expect(conFija.weightG).toBeCloseTo(302, 6)
    expect(conFija.banned).toContain('throat')

    const otra: LotRacquet = { id: 'B', weightG: 306, balanceCm: 32, sw: 306, tw: 6.4 }
    const r = solveMatching([conFija, otra], opts({ reparto: 'live' }))
    expect(r.feasible).toBe(true)

    const rpA = r.plans[0]?.perRacquet.find((p) => p.racquetId === 'A')
    expect(rpA).toBeDefined()
    // lo fijo ya está en el estado base: llega al peso común y no vuelve a
    // la garganta, que está vetada por llevar masa
    expect(rpA?.after.weightG).toBeGreaterThanOrEqual(306 - 1e-6)
    expect(rpA?.additions.some((a) => a.zone === 'throat')).toBe(false)
  })
})

describe('matching · estudio de dos parámetros (E1)', () => {
  const rq: LotRacquet = { id: 'A', weightG: 300, balanceCm: 32, sw: 300 }

  it('con peso y balance fijados devuelve el SW mínimo', () => {
    const r = studySw([rq], 305, 32)
    // 5 g: 3,75 g en la garganta (barata en SW) y 1,25 g en 9/3 para no
    // mover el balance → SW mínimo3,155 por encima del actual
    expect(r.sw).not.toBeNull()
    expect(r.sw as number).toBeCloseTo(303.155, 3)
    expect(r.perRacquet[0]?.addedG).toBeCloseTo(5, 6)
  })

  it('no se puede si hay que quitar masa', () => {
    expect(studySw([rq], 295, 32).sw).toBeNull()
  })

  it('el lote se queda con la raqueta más exigente', () => {
    const otra: LotRacquet = { id: 'B', weightG: 300, balanceCm: 32, sw: 320 }
    const r = studySw([rq, otra], 305, 32)
    expect(r.sw).not.toBeNull()
    expect(r.sw as number).toBeGreaterThan(320)
    expect(r.perRacquet).toHaveLength(2)
  })

  it('con la garganta vetada sube el SW mínimo', () => {
    const libre = studySw([rq], 305, 32).sw
    const sinGarganta = studySw([rq], 305, 32, ['throat']).sw
    expect(libre).not.toBeNull()
    expect(sinGarganta).not.toBeNull()
    expect(sinGarganta as number).toBeGreaterThan(libre as number)
  })

  it('en modo pro devuelve también el TW mínimo', () => {
    const conTw: LotRacquet = { ...rq, tw: 6.4 }
    const r = studySw([conTw], 305, 32, [], true)
    expect(r.sw).not.toBeNull()
    expect(r.tw).not.toBeNull()
    expect(r.tw as number).toBeGreaterThanOrEqual(6.4)
  })

  it('si falta el twistweight no tira del estudio: responde con el SW', () => {
    const r = studySw([rq], 305, 32, [], true)
    expect(r.sw).not.toBeNull()
    expect(r.tw).toBeNull()
  })
})

describe('matching · alternativas (frente de Pareto)', () => {
  it('devuelve de 1 a 3 planes, con firmas distintas y piezas válidas', () => {
    const r = solveMatching([A, B], opts())
    expect(r.feasible).toBe(true)
    expect(r.plans.length).toBeGreaterThanOrEqual(1)
    expect(r.plans.length).toBeLessThanOrEqual(3)

    const firmas = r.plans.map((p) =>
      p.perRacquet.map((rp) => rp.additions.map((a) => `${a.zone}:${a.massG}`).join(',')).join('|'),
    )
    expect(new Set(firmas).size).toBe(firmas.length)

    for (const a of pieces(r)) {
      // dentro de las reglas de la app: masa por pieza y posición
      expect(a.massG).toBeGreaterThan(0)
      expect(a.massG).toBeLessThanOrEqual(5 + 1e-9)
      expect(a.xCm).toBeGreaterThanOrEqual(0)
      expect(a.xCm).toBeLessThanOrEqual(68.5)
      // el lateral es el de la app (donde el aro da, dos masas)
      expect(a.rCm).toBeCloseTo(lateralRAt(a.xCm), 6)
    }
  })

  it('solo objetivo (reparto none): sin plan, con necesidades', () => {
    const r = solveMatching([A, B], opts({ reparto: 'none' }))
    expect(r.feasible).toBe(true)
    expect(r.plans).toHaveLength(0)
    expect(r.needs).toHaveLength(2)
    expect(r.weightTargetG).toBeGreaterThan(0)
  })
})

describe('matching · motor de la app y paso discreto', () => {
  it('el estado final de cada plan cuadra con las fórmulas de la app', () => {
    const r = solveMatching([A, B], opts())
    for (const p of r.plans) {
      for (const rp of p.perRacquet) {
        const rq = [A, B].find((x) => x.id === rp.racquetId) as LotRacquet
        const balance = computeBalanceCm(
          rq.weightG,
          rq.balanceCm,
          rp.additions.map((a) => ({ massG: a.massG, positionCm: a.xCm })),
        )
        let sw = rq.sw
        let tw = rq.tw
        for (const a of rp.additions) {
          sw += deltaSw(a.massG, a.xCm)
          if (tw !== undefined) tw += deltaTw(a.massG, a.rCm)
        }
        expect(rp.after.weightG).toBeCloseTo(
          rq.weightG + rp.additions.reduce((s, a) => s + a.massG, 0),
          9,
        )
        expect(rp.after.balanceCm).toBeCloseTo(balance, 9)
        expect(rp.after.sw).toBeCloseTo(sw, 9)
        expect(rp.after.tw).toBeCloseTo(tw as number, 9)
      }
    }
  })

  it('paso 0,5 g: todas las piezas son múltiplos del paso y el peso sigue igualado', () => {
    const r = solveMatching([A, B], opts({ stepG: 0.5 }))
    expect(r.feasible).toBe(true)
    expect(r.plans.length).toBeGreaterThan(0)
    for (const a of pieces(r)) {
      expect(Math.abs(a.massG / 0.5 - Math.round(a.massG / 0.5))).toBeLessThan(1e-9)
    }
    const pesos = r.plans[0]?.perRacquet.map((rp) => rp.after.weightG) ?? []
    expect(Math.max(...pesos) - Math.min(...pesos)).toBeLessThanOrEqual(0.5 + 1e-9)
    for (const rp of r.plans[0]?.perRacquet ?? []) {
      expect(Math.abs(rp.after.sw - (r.target.sw as number))).toBeLessThanOrEqual(TOL.sw + 1e-9)
      expect(Math.abs(rp.after.balanceCm - (r.target.balanceCm as number))).toBeLessThanOrEqual(
        TOL.balanceCm + 1e-9,
      )
    }
  })
})

describe('matching · modo pro, avisos y casos borde', () => {
  it('modo pro: el TW entra en el objetivo y se cumple', () => {
    const r = solveMatching([A, B], opts({ pro: true }))
    expect(r.feasible).toBe(true)
    expect(r.target.tw).toBeDefined()
    for (const rp of r.plans[0]?.perRacquet ?? []) {
      expect(Math.abs((rp.after.tw as number) - (r.target.tw as number))).toBeLessThanOrEqual(
        (TOL.tw as number) + 1e-9,
      )
    }
  })

  it('modo pro sin TW en alguna raqueta: no calcula y lo dice', () => {
    const sinTw: LotRacquet = { id: 'X', weightG: 300, balanceCm: 32, sw: 300 }
    const r = solveMatching([A, sinTw], opts({ pro: true }))
    expect(r.feasible).toBe(false)
    expect(r.reason).toBe('missing-tw')
    expect(r.warnings[0]?.code).toBe('missing-tw')
    expect(r.warnings[0]?.racquetId).toBe('X')
  })

  it('techos configurables: avisa si el plan los supera', () => {
    const r = solveMatching([A, B], opts({ limits: { weightG: 300.5 } }))
    expect(r.feasible).toBe(true)
    expect(r.warnings.some((w) => w.code === 'limit.weight')).toBe(true)
    const w = r.warnings.find((x) => x.code === 'limit.weight')
    expect(w?.limit).toBe(300.5)
    expect(w?.value).toBeGreaterThan(300.5)
  })

  it('objetivo manual: respeta el SW pedido', () => {
    const r = solveMatching([A, B], opts({ target: { sw: 301 }, tolerance: { ...TOL, sw: 0 } }))
    expect(r.feasible).toBe(true)
    expect(r.target.sw).toBeCloseTo(301, 6)
  })

  it('lote vacío: no hay nada que igualar', () => {
    const r = solveMatching([], opts())
    expect(r.feasible).toBe(false)
    expect(r.reason).toBe('empty')
  })

  // `retry`: el umbral es de producto (la pantalla no puede tardar),
  // pero se mide en tiempo de pared y la suite corre 34 workers a la vez
  it('coste: un lote de 10 raquetas se resuelve en menos de 500 ms', { retry: 1 }, () => {
    const lot: LotRacquet[] = Array.from({ length: 10 }, (_, i) => ({
      id: `r${i}`,
      weightG: 298 + 0.4 * i,
      balanceCm: 31.6 + 0.03 * i,
      sw: 300 + 0.12 * i,
    }))
    const t0 = performance.now()
    const r = solveMatching(lot, opts())
    const dt = performance.now() - t0
    expect(r.feasible).toBe(true)
    expect(r.plans.length).toBeGreaterThan(0)
    expect(dt).toBeLessThan(500)
  })
})

describe('matching · casos borde del lote (doc 24)', () => {
  it('una sola raqueta: con objetivo encima le sale reparto y lo cumple', () => {
    const r = solveMatching([A], opts({ target: { sw: 302 } }))
    expect(r.feasible).toBe(true)
    const plan = r.plans[0]
    expect(plan?.perRacquet).toHaveLength(1)
    expect(plan?.totalAddedG).toBeGreaterThan(0)
    // cumple el objetivo elegido dentro de su tolerancia y solo SUMA masa
    const rp = plan?.perRacquet[0]
    expect(Math.abs((rp?.after.sw ?? 0) - (r.target.sw as number))).toBeLessThanOrEqual(
      TOL.sw + 1e-9,
    )
    expect(rp?.after.weightG).toBeGreaterThanOrEqual(A.weightG - 1e-9)
    for (const p of pieces(r)) expect(p.massG).toBeGreaterThanOrEqual(0)
  })

  it('todas iguales con el mismo objetivo: mismo reparto en cada una', () => {
    const iguales: LotRacquet[] = [A, { ...A, id: 'A2' }, { ...A, id: 'A3' }]
    const r = solveMatching(iguales, opts({ target: { sw: 302 } }))
    expect(r.feasible).toBe(true)
    const plan = r.plans[0]
    expect(plan?.perRacquet).toHaveLength(3)
    // por simetría, las tres reciben la misma masa total
    const totales = (plan?.perRacquet ?? []).map((rp) =>
      rp.additions.reduce((s, a) => s + a.massG, 0),
    )
    expect(new Set(totales.map((t) => t.toFixed(4))).size).toBe(1)
    // y cada una cumple el objetivo elegido
    for (const rp of plan?.perRacquet ?? []) {
      expect(Math.abs(rp.after.sw - (r.target.sw as number))).toBeLessThanOrEqual(TOL.sw + 1e-9)
    }
  })
})

describe('matching · lejanía al cuello (T5)', () => {
  it('una pieza en el cuello está a 0 y en la punta a 42 cm', () => {
    expect(neckCmOf([{ zone: 'throat', xCm: 25, rCm: 0, massG: 3 }])).toBeCloseTo(0, 6)
    expect(neckCmOf([{ zone: 'head', xCm: 67, rCm: 0, massG: 3 }])).toBeCloseTo(42, 6)
    expect(neckCmOf([])).toBe(0)
  })

  it('con varias piezas manda la media ponderada por masa', () => {
    // 2 g en el cuello (0 cm) y 2 g en la punta (42 cm) → 21 cm
    const media = neckCmOf([
      { zone: 'throat', xCm: 25, rCm: 0, massG: 2 },
      { zone: 'head', xCm: 67, rCm: 0, massG: 2 },
    ])
    expect(media).toBeCloseTo(21, 6)
  })

  it('cada plan trae su cifra y es finita', () => {
    const r = solveMatching([A, B], opts())
    expect(r.feasible).toBe(true)
    expect(r.plans.length).toBeGreaterThan(0)
    for (const p of r.plans) {
      expect(Number.isFinite(p.neckCm)).toBe(true)
      expect(p.neckCm).toBeGreaterThanOrEqual(0)
    }
  })
})

describe('matching · zona 10/2 (T6)', () => {
  it('el catálogo tiene cinco posiciones y 10/2 está entre 9/3 y 12', () => {
    expect(MATCH_ZONES.map((z) => z.id)).toEqual(['handle', 'throat', 'wide', 'shoulder', 'head'])
    expect(MATCH_ZONES.find((z) => z.id === 'shoulder')?.xCm).toBe(62)
    expect(isHoopZone('shoulder')).toBe(true)
    expect(isHoopZone('throat')).toBe(false)
  })

  it('la posición libre reparte los tramos: 58 va a 10/2 y 66 a la 12', () => {
    expect(zoneOfCm(53)).toBe('wide')
    expect(zoneOfCm(58)).toBe('shoulder')
    expect(zoneOfCm(62)).toBe('shoulder')
    expect(zoneOfCm(66)).toBe('head')
  })

  it('sin 9/3 ni 12 el SW sale de 10/2', () => {
    const lote: LotRacquet[] = [
      { id: 'E', weightG: 300, balanceCm: 32, sw: 286.2 },
      { id: 'D', weightG: 300, balanceCm: 32, sw: 288.2 },
      { id: 'A', weightG: 300, balanceCm: 32, sw: 291.2 },
      { id: 'V', weightG: 300, balanceCm: 32, sw: 296.2 },
    ]
    const r = solveMatching(
      lote,
      opts({
        tolerance: { weightG: 0, balanceCm: 0.6, sw: 3, tw: 0.1 },
        bannedZones: ['wide', 'head', 'throat'],
        igualacion: 'exacta',
      }),
    )
    expect(r.feasible).toBe(true)
    expect(pieces(r).some((a) => a.zone === 'shoulder')).toBe(true)
    expect(pieces(r).some((a) => a.zone === 'wide' || a.zone === 'head')).toBe(false)
  })
})

describe('matching · el lote del encordador (21/12/2026)', () => {
  /** Su lote y sus tolerancias: 0 · ±1 mm · ±1, con paso de 0,1 g. */
  const lote: LotRacquet[] = [
    { id: 'r1', weightG: 300, balanceCm: 32.5, sw: 318 },
    { id: 'r2', weightG: 305, balanceCm: 31.8, sw: 322 },
  ]
  const tol = { weightG: 0, balanceCm: 0.1, sw: 1 }

  it('con esas tolerancias sale plan en los dos modos de igualación', () => {
    // antes: los dos modos «Con plan» fallaban con `snap` (la solución
    // existía — se encontraba a mano — pero el motor no la daba)
    for (const igualacion of ['exacta', 'tolerancia'] as const) {
      const r = solveMatching(lote, { tolerance: tol, stepG: 0.1, igualacion, reparto: 'live' })
      expect(r.feasible).toBe(true)
      expect(r.plans.length).toBeGreaterThan(0)
    }
  })

  it('en modo tolerancia el plan respeta lo pedido entre las dos raquetas', () => {
    const r = solveMatching(lote, {
      tolerance: tol,
      stepG: 0.1,
      igualacion: 'tolerancia',
      reparto: 'live',
    })
    const [a, b] = r.plans[0]?.perRacquet ?? []
    expect(a && b).toBeTruthy()
    // peso igual (al paso), ±1 mm de balance y ±1 de SW entre las dos
    expect(Math.abs((a?.after.weightG ?? 0) - (b?.after.weightG ?? 0))).toBeLessThanOrEqual(
      0.1 + 1e-9,
    )
    expect(
      Math.abs((a?.after.balanceCm ?? 0) - (b?.after.balanceCm ?? 0)) * 10,
    ).toBeLessThanOrEqual(1 + 1e-9)
    expect(Math.abs((a?.after.sw ?? 0) - (b?.after.sw ?? 0))).toBeLessThanOrEqual(1 + 1e-9)
  })

  it('con la garganta vetada también sale plan (su solución vive en SW alto)', () => {
    // el encordador vetó «Garganta» en la pantalla: la solución existe pero
    // en SW 335-345, fuera de la rejilla normal — la caminata la encuentra
    for (const igualacion of ['exacta', 'tolerancia'] as const) {
      const r = solveMatching(lote, {
        tolerance: tol,
        stepG: 0.1,
        igualacion,
        bannedZones: ['throat'],
        reparto: 'live',
      })
      expect(r.feasible).toBe(true)
      expect(r.plans.length).toBeGreaterThan(0)
    }
  })

  it('avisa cuando el plan sube demasiada masa en una raqueta (F2)', () => {
    // el encordador viendo +14,4 g preguntó si eso era una igualación
    // ideal: con la garganta vetada y el objetivo bajado, la masa se
    // dispara — el motor lo avisa (umbral: 10 g)
    const r = solveMatching(lote, {
      tolerance: tol,
      stepG: 0.1,
      igualacion: 'exacta',
      target: { balanceCm: 31.9 },
      bannedZones: ['throat'],
      reparto: 'live',
    })
    expect(r.feasible).toBe(true)
    const aviso = r.warnings.find((w) => w.code === 'massHigh')
    expect(aviso).toBeTruthy()
    expect(aviso?.value ?? 0).toBeGreaterThan(10)
  })

  it('sugiere el remedio cuando la masa se dispara (F3)', () => {
    // «con garganta sale menos» del encordador: el motor lo calcula —
    // quita el veto y compara la masa de la misma raqueta
    const r = solveMatching(lote, {
      tolerance: tol,
      stepG: 0.1,
      igualacion: 'exacta',
      bannedZones: ['throat'],
      reparto: 'live',
    })
    expect(r.warnings.some((w) => w.code === 'massHigh')).toBe(true)
    const s = r.sugerencia
    expect(s?.tipo).toBe('veto')
    expect(s?.zonas).toContain('throat')
    // ahorra de verdad: al menos 1 g menos en esa raqueta
    expect(s?.mejorG ?? Infinity).toBeLessThan((s?.actualG ?? Number.POSITIVE_INFINITY) - 1)
  })
})
