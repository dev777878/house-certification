// ============================================================
// Реальная геометрия дома: Гатчина, ул. Беляева, 7 (188301)
// Контур здания — OpenStreetMap way/151687748 (здание 62.8 × 13.6 м,
// повёрнуто относительно сторон света). Параметры этажности:
// building:levels=5, design:ref=121ЛО (панельная серия 121ЛО),
// building:cladding=panel.
// Источник: © OpenStreetMap contributors, ODbL 1.0
// ============================================================

export const SITE = {
  address: 'Ленинградская обл., г. Гатчина, ул. Беляева, д. 7',
  postcode: '188301',
  lat: 59.571945,
  lon: 30.068776,
  osmWay: 151687748,
  series: '121ЛО (панельный, 5 этажей)',
  lengthM: 62.8, // продольные фасады
  widthM: 13.6, // торцевые фасады
  floors: 5,
  floorHeight: 3.0,
  sections: 4, // подъезда
  rotationDeg: -32, // поворот длинной оси к северу (по контуру OSM)
}

// Локальная система координат сцены: X — вдоль долгой оси дома,
// Z — поперёк. Поворот всей группы на rotationDeg выполняет HouseScene.
const L = SITE.lengthM
const Dp = SITE.widthM
const F = SITE.floors
const S = SITE.sections
const SEC = L / S // ширина секции (подъезда) ~15.7 м

export const SECTION_W = SEC

// Углы здания (против часовой), стороны:
// A — юго-восточный продольный фасад (главный, входы), длина 62.8 м
// B — северо-западный продольный фасад (тыл), длина 62.8 м
// C — северо-восточный торец, 13.6 м
// D — юго-западный торец, 13.6 м
export const FACADES = {
  A: { label: 'Фасад A (юго-восток, главный)', axis: 'x', sign: +1 },
  B: { label: 'Фасад B (северо-запад, тыл)', axis: 'x', sign: -1 },
  C: { label: 'Торец C (северо-восток)', axis: 'z', sign: +1 },
  D: { label: 'Торец D (юго-запад)', axis: 'z', sign: -1 },
}

// Прямоугольный контур для экструзии (локальные координаты)
export const FOOTPRINT = [
  [-L / 2, -Dp / 2],
  [+L / 2, -Dp / 2],
  [+L / 2, +Dp / 2],
  [-L / 2, +Dp / 2],
]

export const HOUSE_LENGTH = L
export const HOUSE_DEPTH = Dp

// Окна: серия 121ЛО — ряды оконных проёмов на каждом этаже.
// На продольном фасаде в секции: 2 окна комнат + окно кухни на каждую
// «квартирную» ячейку. В демо — регулярная сетка проёмов.
export function windowLayout() {
  const winW = 1.2
  const winH = 1.4
  const sill = 0.9 // от отметки этажа
  const perSectionA = [0.18, 0.42, 0.68, 0.9] // доли ширины секции (фасад A)
  const perSectionB = [0.18, 0.42, 0.68, 0.9] // фасад B
  const perEnd = [0.3, 0.7] // торцы
  return { winW, winH, sill, perSectionA, perSectionB, perEnd }
}

export { SEC as SECTION_WIDTH, F as FLOORS_NUM, S as SECTIONS_NUM }
