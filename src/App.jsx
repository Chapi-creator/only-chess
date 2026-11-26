import { useState } from 'react'
import Home from './views/Home.jsx'
import Play from './views/Play.jsx'
import Challenges from './views/Challenges.jsx'
import Academy from './views/Academy.jsx'
import Onboarding from './views/Onboarding.jsx'
import { useProgress } from './lib/progress.js'
import { completeOnboarding, hasSeenOnboarding } from './lib/onboarding.js'

function Icon({ name }) {
  const shapes = {
    home: (
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z" />
    ),
    play: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M10 8.5 16 12l-6 3.5z" />
      </>
    ),
    challenges: (
      <>
        <circle cx="12" cy="12" r="7.5" />
        <circle cx="12" cy="12" r="2.5" />
      </>
    ),
    academy: (
      <>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v16.5H6.5A2.5 2.5 0 0 0 4 22z" />
        <path d="M4 19.5h15" />
      </>
    ),
  }
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {shapes[name]}
    </svg>
  )
}

const TABS = [
  ['home', 'Inicio'],
  ['play', 'Jugar'],
  ['challenges', 'Retos'],
  ['academy', 'Academia'],
]

export default function App() {
  const [tab, setTab] = useState('home')
  const [tutorial, setTutorial] = useState(() => !hasSeenOnboarding())
  const progress = useProgress()

  return (
    <div className="app">
      <main className="main">
        {tab === 'home' && (
          <Home
            progress={progress}
            go={setTab}
            onShowTutorial={() => setTutorial(true)}
          />
        )}
        {tab === 'play' && <Play progress={progress} />}
        {tab === 'challenges' && <Challenges progress={progress} />}
        {tab === 'academy' && <Academy />}
      </main>

      <nav className="tabbar" aria-label="Navegación principal">
        {TABS.map(([id, label]) => (
          <button
            type="button"
            key={id}
            className={`tab ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
            aria-current={tab === id ? 'page' : undefined}
          >
            <Icon name={id} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {tutorial && (
        <Onboarding
          onClose={() => {
            completeOnboarding()
            setTutorial(false)
          }}
        />
      )}
    </div>
  )
}
