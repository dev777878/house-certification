import { STATUS_META } from '../data/seams.js'

export default function Legend({ byStatus, active, onToggle }) {
  return (
    <div className="legend">
      <div className="legend-title">Легенда / фильтр по статусу</div>
      {Object.entries(STATUS_META).map(([key, meta]) => {
        const count = byStatus[key] || 0
        const on = !active || active.has(key)
        return (
          <button
            key={key}
            className={`legend-item ${on ? '' : 'off'}`}
            onClick={() => onToggle(key)}
            title="Нажмите, чтобы скрыть/показать на модели"
          >
            <span className="dot" style={{ background: meta.color }} />
            <span className="legend-label">{meta.label}</span>
            <span className="legend-count">{count}</span>
          </button>
        )
      })}
    </div>
  )
}
