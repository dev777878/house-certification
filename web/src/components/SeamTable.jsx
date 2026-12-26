import { useMemo, useState } from 'react'
import { STATUS_META } from '../data/seams.js'

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('ru-RU') : '—')
const FACADES = ['A', 'B', 'L', 'R']

export default function SeamTable({ seams, onSelect, selectedId }) {
  const [q, setQ] = useState('')
  const [facade, setFacade] = useState('')
  const [status, setStatus] = useState('')

  const rows = useMemo(() => {
    const qq = q.trim().toLowerCase()
    return seams.filter(
      (s) =>
        (!facade || s.facade === facade) &&
        (!status || s.status === status) &&
        (!qq ||
          s.id.toLowerCase().includes(qq) ||
          s.contractor.name.toLowerCase().includes(qq) ||
          s.crew.toLowerCase().includes(qq))
    )
  }, [seams, q, facade, status])

  return (
    <div className="table-wrap">
      <div className="table-toolbar">
        <input
          placeholder="Поиск: ID шва, подрядчик, бригада…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select value={facade} onChange={(e) => setFacade(e.target.value)}>
          <option value="">Все фасады</option>
          {FACADES.map((f) => (
            <option key={f} value={f}>Фасад {f}</option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Все статусы</option>
          {Object.entries(STATUS_META).map(([k, m]) => (
            <option key={k} value={k}>{m.label}</option>
          ))}
        </select>
        <span className="rows-count">Найдено: {rows.length}</span>
      </div>

      <table className="seam-table">
        <thead>
          <tr>
            <th>ID</th><th>Фасад</th><th>Подъезд</th><th>Этаж</th><th>Длина, м</th>
            <th>Монтаж/ремонт</th><th>Гарантия до</th><th>Подрядчик</th><th>Бригада</th><th>Статус</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 300).map((s) => (
            <tr
              key={s.id}
              className={s.id === selectedId ? 'sel' : ''}
              onClick={() => onSelect(s)}
            >
              <td className="mono">{s.id}</td>
              <td>{s.facade}</td>
              <td>{s.section}</td>
              <td>{s.floor || 'все'}</td>
              <td>{s.length}</td>
              <td>{fmtDate(s.installDate)}</td>
              <td>{s.warrantyUntil ? fmtDate(s.warrantyUntil) : '—'}</td>
              <td>{s.contractor.name}</td>
              <td>{s.crew}</td>
              <td>
                <span className="dot" style={{ background: STATUS_META[s.status].color }} />{' '}
                {STATUS_META[s.status].label}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 300 && <div className="rows-count">Показаны первые 300 строк…</div>}
    </div>
  )
}
