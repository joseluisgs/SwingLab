import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import { useRacquetsStore } from '@/stores/racquets'
import { cmToInches, formatBalance, roundTo } from '@/services/physics/units'
import { fieldRule, type OptionalFieldId } from './schema'
import type { AnalysisReport } from './report'

/**
 * Filas de «Datos de la raqueta» de las **dos** comparativas A/B — la de
 * Análisis y la de Experimentación — desde una sola pieza (petición del
 * autor, 14/12/2026: «analiza por qué faltan cosas… y las tablas de
 * resumen tampoco»).
 *
 * Antes cada comparativa montaba su tabla por su cuenta: la de
 * experimentación se quedó solo con las métricas y no traía el **perfil
 * del marco**, el **balance en puntos** ni la **geometría**. Ahora las dos
 * salen de aquí, con las mismas etiquetas, las mismas unidades, los mismos
 * decimales y el mismo Δ = A − B (azul si adelanta A, naranja si adelanta
 * B, negro si empatan).
 *
 * El **puño no se repite**: ya viene en las métricas como «Longitud del
 * puño», así que de la geometría solo se añaden garganta y cabeza (y el
 * puño solo si la métrica no lo trae).
 */

/** Quién adelanta en una fila. */
export type Winner = 'a' | 'b' | 'tie' | null

/** Fila ya formateada para las dos columnas y su Δ. */
export interface CompareRow {
  id: string
  label: string
  unit: string
  a: string
  b: string
  /** `null` cuando no hay dos números que restar (texto, o falta un lado). */
  delta: string | null
  winner: Winner
}

/** Etiqueta de una métrica (los casos especiales, a mano). */
function labelKeyOf(id: string): string {
  if (id === 'weightG') return 'analysis.field.weight'
  if (id === 'balanceMm') return 'analysis.field.balance'
  if (id === 'lengthCm') return 'analysis.field.length'
  if (id === 'headIn2') return 'analysis.field.head'
  return fieldRule(id as OptionalFieldId)?.labelKey ?? `analysis.field.${id}`
}

export function useComparisonData(
  getA: () => AnalysisReport | null,
  getB: () => AnalysisReport | null,
): ComputedRef<CompareRow[]> {
  const { t } = useI18n({ useScope: 'global' })
  const settings = useSettingsStore()
  const racquets = useRacquetsStore()

  /** Siempre con sus decimales: «21» junto a «21,02» parece un error. */
  function fmt(value: number, decimals: number): string {
    return new Intl.NumberFormat(settings.locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value)
  }

  function decimalsOf(id: string): number {
    if (id === 'lengthCm') return 2
    if (id === 'mgrI') return 2
    // Magnitudes que se leen con decimal fijo (24,5 · 32,0 · 5,4).
    if (
      id === 'balanceMm' ||
      id === 'balancePoints' ||
      id === 'cop' ||
      id === 'node' ||
      id === 'geoThroat' ||
      id === 'geoHead' ||
      id === 'geoGrip' ||
      id === 'beamTip' ||
      id === 'beamWidth' ||
      id === 'beamThroat'
    ) {
      return 1
    }
    const step = fieldRule(id as OptionalFieldId)?.step ?? 1
    return step >= 1 ? 0 : 1
  }

  function unitKeyOf(id: string): string | null {
    if (id === 'weightG') return 'analysis.unit.g'
    if (id === 'lengthCm') return 'analysis.unit.cm'
    if (id === 'headIn2') return 'analysis.unit.in2'
    // El balance lleva su unidad dentro del texto; la rigidez se lee mejor
    // como número suelto (la clase puede diferir entre A y B).
    if (id === 'balanceMm' || id === 'ra') return null
    return fieldRule(id as OptionalFieldId)?.unitKey ?? null
  }

  /** Perfil del marco (TWU) de un informe, si su ficha lo trae. */
  function beamOf(r: AnalysisReport | null): readonly [number, number, number] | null {
    const slug = r?.input.racquet?.slug
    if (!slug) return null
    return racquets.findBySlug(slug)?.twu?.beamProfileMm ?? null
  }

  /** Balance completo en el modo de Configuración, como en el informe. */
  function balanceText(r: AnalysisReport): string {
    return formatBalance({
      lengthMm: (r.input.lengthCm ?? 68.58) * 10,
      balanceMm: r.input.balanceMm,
      mode: settings.balance,
      units: settings.units,
      locale: settings.locale,
    })
  }

  /** Longitud en la unidad configurada (cm o in). */
  function len(cm: number): number {
    return settings.units === 'metric' ? cm : cmToInches(cm)
  }

  /** Δ = A − B con su signo y quién adelanta. */
  function delta(
    id: string,
    a: number | string | null,
    b: number | string | null,
  ): { text: string | null; winner: Winner } {
    if (typeof a !== 'number' || typeof b !== 'number') return { text: null, winner: null }
    const d = roundTo(a - b, decimalsOf(id))
    if (d === 0) return { text: '0', winner: 'tie' }
    return {
      text: `${d > 0 ? '+' : '−'}${fmt(Math.abs(d), decimalsOf(id))}`,
      winner: d > 0 ? 'a' : 'b',
    }
  }

  return computed<CompareRow[]>(() => {
    const ra = getA()
    const rb = getB()
    if (!ra && !rb) return []

    const out: CompareRow[] = []

    /* ------------------- métricas (A y luego las que solo tenga B) ------------------- */

    const ids: string[] = []
    const seen = new Set<string>()
    for (const m of ra?.metrics ?? []) {
      ids.push(m.id)
      seen.add(m.id)
    }
    for (const m of rb?.metrics ?? []) if (!seen.has(m.id)) ids.push(m.id)

    for (const id of ids) {
      const ma = ra?.metrics.find((m) => m.id === id)?.value ?? null
      const mb = rb?.metrics.find((m) => m.id === id)?.value ?? null

      if (id === 'balanceMm') {
        // A y B en el modo configurado; el Δ va en mm, la unidad canónica.
        const d = ra && rb ? roundTo(ra.input.balanceMm - rb.input.balanceMm, 1) : null
        out.push({
          id,
          label: t(labelKeyOf(id)),
          unit: '',
          a: ra ? balanceText(ra) : '—',
          b: rb ? balanceText(rb) : '—',
          delta:
            d === null
              ? null
              : d === 0
                ? '0'
                : `${d > 0 ? '+' : '−'}${fmt(Math.abs(d), 1)} ${t('analysis.unit.mm')}`,
          winner: d === null ? null : d === 0 ? 'tie' : d > 0 ? 'a' : 'b',
        })
        continue
      }

      const a = typeof ma === 'number' ? ma : null
      const b = typeof mb === 'number' ? mb : null
      const { text, winner } = delta(id, a, b)
      out.push({
        id,
        label: t(labelKeyOf(id)),
        unit: unitKeyOf(id) ? t(unitKeyOf(id) as string) : '',
        a: ma === null ? '—' : typeof ma === 'string' ? ma : fmt(a as number, decimalsOf(id)),
        b: mb === null ? '—' : typeof mb === 'string' ? mb : fmt(b as number, decimalsOf(id)),
        delta: text,
        winner,
      })
    }

    /* ------------------- perfil del marco (TWU), componente a componente ------------------- */

    const ba = beamOf(ra)
    const bb = beamOf(rb)
    if (ba || bb) {
      const parts = [
        { id: 'beamTip', at: 0, part: 'tip' },
        { id: 'beamWidth', at: 1, part: 'width' },
        { id: 'beamThroat', at: 2, part: 'throat' },
      ] as const
      for (const p of parts) {
        const va = ba ? ba[p.at] : null
        const vb = bb ? bb[p.at] : null
        const { text, winner } = delta(p.id, va, vb)
        out.push({
          id: p.id,
          label: `${t('analysis.report.beamProfile')} · ${t(`analysis.compare.beam.${p.part}`)}`,
          unit: 'mm',
          a: va === null ? '—' : fmt(va, 1),
          b: vb === null ? '—' : fmt(vb, 1),
          delta: text,
          winner,
        })
      }
    }

    /* ------------------- balance en puntos ------------------- */

    if (ra || rb) {
      const va = ra?.balancePoints ?? null
      const vb = rb?.balancePoints ?? null
      const { text, winner } = delta('balancePoints', va, vb)
      out.push({
        id: 'balancePoints',
        label: t('analysis.compare.balancePoints'),
        unit: t('analysis.unit.pt'),
        a: va === null ? '—' : fmt(va, 1),
        b: vb === null ? '—' : fmt(vb, 1),
        delta: text,
        winner,
      })
    }

    /* ------------------- geometría (el puño solo si no viene en métricas) ------------------- */

    // La métrica «Longitud del puño» se llama `gripLenCm` y la geometría
    // `gripCm`: son el mismo 17,8 cm, así que el puño solo se añade si la
    // métrica no lo trae (no se puede repetir la fila).
    const geo: { id: string; key: 'gripCm' | 'throatCm' | 'headCm'; part: string }[] = [
      ...(ids.includes('gripLenCm')
        ? []
        : [{ id: 'geoGrip', key: 'gripCm' as const, part: 'grip' }]),
      { id: 'geoThroat', key: 'throatCm' as const, part: 'throat' },
      { id: 'geoHead', key: 'headCm' as const, part: 'head' },
    ]
    const geoUnit = settings.units === 'metric' ? t('analysis.unit.cm') : 'in'
    for (const g of geo) {
      const va = ra ? len(ra.geometry[g.key]) : null
      const vb = rb ? len(rb.geometry[g.key]) : null
      const { text, winner } = delta(g.id, va, vb)
      out.push({
        id: g.id,
        label: t(`analysis.compare.geo.${g.part}`),
        unit: geoUnit,
        a: va === null ? '—' : fmt(va, decimalsOf(g.id)),
        b: vb === null ? '—' : fmt(vb, decimalsOf(g.id)),
        delta: text,
        winner,
      })
    }

    return out
  })
}
