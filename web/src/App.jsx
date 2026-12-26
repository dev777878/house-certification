import { useEffect, useMemo, useRef, useState } from 'react'
import { HouseScene } from './three/HouseScene.js'
import { generateSeams, buildingStats, STATUS_META, BUILDING } from './data/seams.js'
import Legend from './components/Legend.jsx'
import SeamCard from './components/SeamCard.jsx'
import SeamTable from './components/SeamTable.jsx'

export default function App() {
  const seams = useMemo(() => generateSeams(), [])
  const stats = useMemo(() => buildingStats(seams), [seams])

  const mountRef = useRef(null)
  const sceneRef = useRef(null)
  const [selected, setSelected] = useState(null)
  const [hover, setHover] = useState(null)
  const [hiddenStatuses, setHiddenStatuses] = useState(new Set())
  const [showTable, setShowTable] = useState(false)

  // Инициализация 3D-сцены
  useEffect(() => {
    const scene = new HouseScene(mountRef.current, {
      onPickSeam: (seam) => setSelected(seam),
      onHover: (h) => setHover(h),
    })
    scene.setSeams(seams)
    sceneRef.current = scene
    return () => {
      scene.dispose()
      sceneRef.current = null
    }
  }, [seams])

  // Синхронизация выделения
  useEffect(() => {
    sceneRef.current?.setSelected(selected?.id ?? null)
  }, [selected])

  // Фильтр по статусам
  useEffect(() => {
    const active = hiddenStatuses.size ? new Set(Object.keys(STATUS_META).filter((k) => !hiddenStatuses.has(k))) : null
    sceneRef.current?.applyFilter(active)
  }, [hiddenStatuses])

  const toggleStatus = (key) =>
    setHiddenStatuses((prev) => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })

  const selectFromTable = (seam) => {
    setSelected(seam)
    setShowTable(false)
    requestAnimationFrame(() => {
      sceneRef.current?.focusOn(seam.id)
      sceneRef.current?.setSelected(seam.id)
    })
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">⬡</span>
          <div>
            <div className="h1">Паспорт межпанельных швов</div>
            <div className="sub">
              {BUILDING.name} · серия {BUILDING.projectSeries} · {BUILDING.floors} эт. / {BUILDING.sections} под. ·{' '}
              {BUILDING.length.toFixed(1)} × {BUILDING.depth.toFixed(1)} м (контур OSM)
            </div>
          </div>
        </div>

        <div className="kpis">
          <div className="kpi"><b>{stats.count}</b><span>швов</span></div>
          <div className="kpi"><b>{stats.totalLength.toLocaleString('ru-RU')} м</b><span>всего длина</span></div>
          <div className="kpi warn"><b>{(stats.byStatus.defect || 0) + (stats.byStatus.warn || 0)}</b><span>требуют внимания</span></div>
          <div className="kpi bad"><b>{stats.byStatus.expired || 0}</b><span>без гарантии</span></div>
        </div>

        <div className="actions">
          <button className="btn" onClick={() => setShowTable((v) => !v)}>
            {showTable ? '🗂 Скрыть реестр' : '📋 Реестр швов'}
          </button>
          <div className="views">
            {[['front', 'Фасад'], ['back', 'Тыл'], ['left', 'Лево'], ['right', 'Право'], ['top', 'Сверху'], ['iso', '3D']].map(([v, l]) => (
              <button key={v} className="btn sm" onClick={() => sceneRef.current?.setView(v)}>{l}</button>
            ))}
          </div>
        </div>
      </header>

      <main className="stage">
        <div className="canvas-mount" ref={mountRef} />

        <Legend byStatus={stats.byStatus} active={null} onToggle={toggleStatus} />

        {hiddenStatuses.size > 0 && (
          <button className="reset-filter" onClick={() => setHiddenStatuses(new Set())}>
            Скрыто статусов: {hiddenStatuses.size} — сбросить фильтр
          </button>
        )}

        <SeamCard
          seam={selected}
          onClose={() => setSelected(null)}
          onFocus={(id) => sceneRef.current?.focusOn(id)}
        />

        {hover && (
          <div className="tooltip" style={{ left: hover.x + 14, top: hover.y + 10 }}>
            {hover.info ? (
              <span>{hover.info}</span>
            ) : (
              <>
                <b>{hover.seam.id}</b> · {hover.seam.length} м ·{' '}
                <span style={{ color: STATUS_META[hover.seam.status].color }}>
                  {STATUS_META[hover.seam.status].label}
                </span>
                <br />
                {hover.seam.contractor.name}
              </>
            )}
          </div>
        )}

        <div className="hint">ЛКМ — выбрать шов · перетаскивание — вращать · колесо — зум · клик по легенде — фильтр</div>

        {showTable && <SeamTable seams={seams} onSelect={selectFromTable} selectedId={selected?.id} />}
      </main>
    </div>
  )
}
