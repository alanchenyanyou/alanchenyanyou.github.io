import { useStore } from '../store'
import { games } from '../content/profile'
import Panel from './Panel'

export default function Games() {
  const focus = useStore((s) => s.focus)
  const close = useStore((s) => s.close)
  return (
    <Panel open={focus === 'games'} label="Games" onClose={close}>
      <p className="kicker reveal" style={{ '--i': 0 }}>
        On the table
      </p>
      <figure className="game-box reveal" style={{ '--i': 1 }}>
        <img src={games.boxImage} alt={`${games.title} box`} />
      </figure>
      <h2 className="panel-title reveal" style={{ '--i': 2 }}>
        {games.title}
      </h2>
      <p className="role reveal" style={{ '--i': 2 }}>
        {games.publisher} · {games.designers}
      </p>
      {games.intro.map((p, i) => (
        <p key={i} className="body-text reveal" style={{ '--i': 3 + i }}>
          {p}
        </p>
      ))}
      <ol className="timeline reveal" style={{ '--i': 6 }}>
        {games.timeline.map((t, i) => (
          <li key={i}>
            <span className="timeline-year">{t.year}</span>
            <span className="timeline-text">{t.text}</span>
          </li>
        ))}
      </ol>
      <p className="credit reveal" style={{ '--i': 7 }}>
        Box art © Hegemonic Project Games.
      </p>
    </Panel>
  )
}
