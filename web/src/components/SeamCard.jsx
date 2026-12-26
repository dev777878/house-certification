import { STATUS_META } from '../data/seams.js'

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('ru-RU') : '—')

export default function SeamCard({ seam, onClose, onFocus }) {
  if (!seam) return null
  const meta = STATUS_META[seam.status]

  return (
    <aside className="card">
      <div className="card-head" style={{ borderColor: meta.color }}>
        <div>
          <div className="card-id">{seam.id}</div>
          <div className="card-status" style={{ color: meta.color }}>● {meta.label}</div>
        </div>
        <button className="close" onClick={onClose}>✕</button>
      </div>

      <div className="kv-grid">
        <div className="k">Фасад / секция</div>
        <div className="v">{seam.facade} · подъезд {seam.section}{seam.floor ? ` · этаж ${seam.floor}` : ' · во всю высоту'}</div>
        <div className="k">Тип шва</div>
        <div className="v">{seam.type === 'vertical' ? 'Вертикальный (стык панелей)' : 'Горизонтальный (этажная стыковка)'}</div>
        <div className="k">Длина</div>
        <div className="v"><b>{seam.length} м</b></div>
        <div className="k">Монтаж / ремонт</div>
        <div className="v">{fmtDate(seam.installDate)} {seam.isPrimary && <span className="badge">первичный</span>}</div>
        <div className="k">Гарантия до</div>
        <div className="v">{seam.warrantyUntil ? fmtDate(seam.warrantyUntil) : 'не действует (первичный монтаж)'}</div>
        <div className="k">Подрядчик</div>
        <div className="v">{seam.contractor.name}<br /><small>{seam.contractor.license}</small></div>
        <div className="k">Бригада</div>
        <div className="v">{seam.crew}</div>
        <div className="k">Материалы</div>
        <div className="v">{seam.material}</div>
      </div>

      <button className="btn primary full" onClick={() => onFocus(seam.id)}>
        🎯 Показать на модели
      </button>

      <div className="works-title">История работ ({seam.works.length})</div>
      <div className="works">
        {seam.works.length === 0 && <div className="work-empty">Работ не проводилось — шов с момента монтажа дома (1987 г.)</div>}
        {seam.works.map((w, i) => (
          <div className="work" key={i}>
            <div className="work-date">{fmtDate(w.date)}</div>
            <div className="work-body">
              <div>{w.type}</div>
              <div className="work-meta">
                {w.contractor} · {w.crew}
                {w.defect && <span className="defect"> ⚠ {w.defect}</span>}
                {w.cost != null && <> · <b>{w.cost.toLocaleString('ru-RU')} ₽</b></>}
              </div>
              <a className="act" href="#" onClick={(e) => e.preventDefault()}>📄 {w.act}</a>
            </div>
          </div>
        ))}
      </div>
    </aside>
  )
}
