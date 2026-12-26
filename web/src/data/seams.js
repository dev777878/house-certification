// ============================================================
// Модель данных «Паспорт межпанельных швов» (демо-генератор)
// Дом: Гатчина, ул. Беляева, 7 — реальный контур из OpenStreetMap
// (way/151687748): 62.8 x 13.6 м, 5 этажей, панельная серия 121ЛО.
// Формат сегментов совместим с Three.js BoxGeometry:
//   [centerX, centerY, centerZ, sizeX, sizeY, sizeZ]
// ============================================================

import { SITE } from './building-geometry.js'

export const BUILDING = {
  name: SITE.address,
  projectSeries: SITE.series,
  floors: SITE.floors,
  sections: SITE.sections, // подъезды
  floorHeight: SITE.floorHeight, // м, шаг панелей по высоте
  sectionWidth: SITE.lengthM / SITE.sections, // м, ширина секции ~15.7
  depth: SITE.widthM, // м, глубина дома (реальная, из OSM)
  length: SITE.lengthM, // м, длина дома (реальная, из OSM)
  lat: SITE.lat,
  lon: SITE.lon,
}

const H = BUILDING.floorHeight
const W = BUILDING.sectionWidth
const D = BUILDING.depth
const F = BUILDING.floors
const S = BUILDING.sections
const T = 0.08 // визуальная толщина шва (м)

// Детерминированный ГПСЧ (mulberry32), чтобы демо было стабильным
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rnd = mulberry32(20241227)
const pick = (arr) => arr[Math.floor(rnd() * arr.length)]
const chance = (p) => rnd() < p

const pad2 = (n) => String(n).padStart(2, '0')
const iso = (y, m, d) => `${y}-${pad2(m)}-${pad2(d)}`
const addYears = (dateStr, years) => {
  const [y, m, d] = dateStr.split('-').map(Number)
  return iso(y + years, m, d)
}

// ---- Справочники ----
const CONTRACTORS = [
  { name: 'ООО «СтройШовСервис»', license: 'СРО-С-241-15092019' },
  { name: 'АО «ГлавФасадМонтаж»', license: 'СРО-С-118-07062016' },
  { name: 'ООО «ПромАльп»', license: 'СРО-С-330-22012021' },
  { name: 'МУП «Ремонтник города»', license: '—' },
]

const MATERIALS = [
  'Вилатерм + герметик «Тэксил» (2 компон.)',
  'Вилатерм + герметик «Газпромнефть» БШ-102',
  'Пена ПУ + мастика ПКП-С',
  'Джут + герметик Sikaflex-1a',
  'Вилатерм Эко + герметик NEOSTRUTHERM',
]

const DEFECTS = [
  'Разрыв герметика',
  'Отслоение от кромки панели',
  'Трещина шириной до 2 мм',
  'Выкрашивание мастики',
  'Промерзание, следы влаги в углу квартиры',
  'Неплотность примыкания нащельника',
]

const WORK_TYPES = [
  'Расчистка шва, первичное утепление (вилатерм), нанесение герметика',
  'Полная замена утеплителя и герметизирующего слоя',
  'Ремонт с установкой нащельников',
  'Локальное восстановление герметика (частичный ремонт)',
  'Герметизация «тёплый шов» по проекту производства работ №%PPR%',
]

const STATUS_META = {
  primary: { label: 'Первичный (монтаж 1985, гарантия завода истекла)', color: '#3b82f6' },
  good: { label: 'Гарантия действует', color: '#22c55e' },
  warn: { label: 'Гарантия истекает (< 6 мес.)', color: '#f59e0b' },
  expired: { label: 'Гарантия истекла', color: '#ef4444' },
  defect: { label: 'Дефект / требуется ремонт', color: '#a855f7' },
}

export const STATUS_COLORS = Object.fromEntries(
  Object.entries(STATUS_META).map(([k, v]) => [k, v.color])
)
export { STATUS_META }

// ---- Генерация ----
let seq = 0
function makeSeam({ type, facade, section, floor, segment, length }) {
  seq += 1
  const id = `Ш-${facade}${String(section).padStart(2, '0')}-${type === 'vertical' ? 'В' : 'Г'}${String(floor).padStart(2, '0')}${pad2(seq)}`

  const isPrimary = chance(0.62)
  const installDate = isPrimary
    ? iso(1985, 1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28))
    : iso(2018 + Math.floor(rnd() * 7), 1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28))

  const contractor = isPrimary ? null : pick(CONTRACTORS)
  const material = isPrimary ? 'Типовой проект серии: вилатерм + мастика ПКП' : pick(MATERIALS)
  const crew = isPrimary ? 'СМУ-3 (монтажная бригада №4)' : `Бригада №${1 + Math.floor(rnd() * 9)}, звено ${pick(['А', 'Б', 'В'])}`

  let status
  let warrantyUntil = null
  let works = []

  if (isPrimary) {
    status = chance(0.28) ? 'defect' : 'primary' // первичные швы: гарантия завода давно истекла, часть с дефектами
    works.push({
      date: installDate,
      type: 'Первичный монтаж панелей и герметизация шва по типовому проекту серии 121ЛО (СМУ-3)',
      contractor: 'Гатчинское СМУ-3 (генподрядчик: трест «Леноблгражданстрой»)',
      crew,
      cost: null,
      act: `akt_montazh_1985_${pad2(seq)}.pdf`,
    })
  } else {
    warrantyUntil = addYears(installDate, pick([2, 3, 5]))
    const now = new Date('2026-12-27')
    const end = new Date(warrantyUntil)
    const monthsLeft = (end - now) / 1000 / 60 / 60 / 24 / 30
    if (monthsLeft < 0) status = 'expired'
    else if (monthsLeft < 6) status = 'warn'
    else status = chance(0.08) ? 'defect' : 'good'
    works.push({
      date: installDate,
      type: WORK_TYPES[Math.floor(rnd() * WORK_TYPES.length)].replace('%PPR%', String(10 + Math.floor(rnd() * 40))),
      contractor: contractor.name,
      crew,
      cost: Math.round(length * (900 + rnd() * 1400)), // ₽/м — условно
      act: `akt_${id.replace(/[^A-Z0-9]/gi, '')}.pdf`,
    })
  }

  if (status === 'defect') {
    works.push({
      date: iso(2025, 1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28)),
      type: 'Обследование: выявлен дефект',
      contractor: contractor ? contractor.name : 'УК «Гатчинская управляющая компания»',
      crew: 'Инженер ПТО Козлов А. В.',
      defect: pick(DEFECTS),
      cost: null,
      act: `akt_defekt_${id.replace(/[^A-Z0-9]/gi, '')}.pdf`,
    })
  }

  return {
    id,
    type, // vertical | horizontal
    facade, // A (фронт, z+) | B (тыл, z-) | L (левый торец, x-) | R (правый торец, x+)
    section,
    floor,
    length: Math.round(length * 10) / 10, // м
    segment, // [cx, cy, cz, sx, sy, sz]
    isPrimary,
    installDate,
    warrantyUntil,
    contractor: contractor ? contractor : { name: 'Гатчинское СМУ-3 (монтаж 1985)', license: '—' },
    crew,
    material,
    status,
    works,
  }
}

export function generateSeams() {
  seq = 0
  const seams = []
  const totalW = S * W
  const x0 = -totalW / 2

  for (let s = 0; s < S; s++) {
    const sx = x0 + s * W // левый край секции
    const cxSec = sx + W / 2

    for (let f = 1; f <= F; f++) {
      const cy = (f - 0.5) * H // центр этажа

      // Горизонтальные швы этажной стыковки (фасады A и B)
      for (const z of [D / 2, -D / 2]) {
        seams.push(
          makeSeam({
            type: 'horizontal',
            facade: z > 0 ? 'A' : 'B',
            section: s + 1,
            floor: f,
            segment: [cxSec, cy, z, W, T, T],
            length: W,
          })
        )
      }

      // Вертикальные швы между квартирами (фасады A и B): 3 ряда на секцию
      for (const i of [1, 2, 3]) {
        const vx = sx + (i * W) / 4
        for (const z of [D / 2, -D / 2]) {
          seams.push(
            makeSeam({
              type: 'vertical',
              facade: z > 0 ? 'A' : 'B',
              section: s + 1,
              floor: f,
              segment: [vx, cy, z, T, H, T],
              length: H,
            })
          )
        }
      }
    }

    // Торцевые фасады L/R: горизонтальные на каждом этаже + вертикальный средний шов
    for (const side of [-1, 1]) {
      const ex = side === -1 ? sx : sx + W
      for (let f = 1; f <= F; f++) {
        const cy = (f - 0.5) * H
        seams.push(
          makeSeam({
            type: 'horizontal',
            facade: side === -1 ? 'L' : 'R',
            section: s + 1,
            floor: f,
            segment: [ex, cy, 0, T, T, D],
            length: D,
          })
        )
      }
      seams.push(
        makeSeam({
          type: 'vertical',
          facade: side === -1 ? 'L' : 'R',
          section: s + 1,
          floor: 0, // во всю высоту
          segment: [ex, (F * H) / 2, 0, T, F * H, T],
          length: F * H,
        })
      )
    }
  }

  // Окраска статусом дефектности: у части «expired» тоже есть активные жалобы
  return seams
}

export function buildingStats(seams) {
  const byStatus = {}
  let totalLength = 0
  for (const sm of seams) {
    byStatus[sm.status] = (byStatus[sm.status] || 0) + 1
    totalLength += sm.length
  }
  return {
    count: seams.length,
    totalLength: Math.round(totalLength),
    byStatus,
    contractors: [...new Set(seams.filter((s) => !s.isPrimary).map((s) => s.contractor.name))],
  }
}
