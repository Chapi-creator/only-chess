import { useState } from 'react'
import Gambits from './Gambits.jsx'
import Tactics from './Tactics.jsx'
import Mates from './Mates.jsx'
import Mistakes from './Mistakes.jsx'

const TABS = [
  ['gambitos', 'Gambitos'],
  ['tacticas', 'Tácticas'],
  ['mates', 'Jaques y mates'],
  ['errores', 'Mis errores'],
]

export default function Challenges({ progress }) {
  const [tab, setTab] = useState('gambitos')

  return (
    <div className="view">
      <div className="chips challenge-tabs" role="tablist" aria-label="Tipo de reto">
        {TABS.map(([id, label]) => (
          <button
            type="button"
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={`chip ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'gambitos' && <Gambits progress={progress} />}
      {tab === 'tacticas' && <Tactics progress={progress} />}
      {tab === 'mates' && <Mates progress={progress} />}
      {tab === 'errores' && <Mistakes progress={progress} />}
    </div>
  )
}
