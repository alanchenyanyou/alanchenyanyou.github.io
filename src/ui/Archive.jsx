import { useStore } from '../store'
import { sections } from '../content/writings'
import Panel from './Panel'

const STATUS = { forthcoming: 'Forthcoming', working: 'Working paper' }

function Entry({ item, sectionId, i }) {
  const read = useStore((s) => s.read)
  const meta = [item.outlet, item.date].filter(Boolean).join(' · ')
  return (
    <article className="entry reveal" style={{ '--i': i + 3 }}>
      <p className="eyebrow">
        {meta}
        {STATUS[item.status] && <span className="tag">{STATUS[item.status]}</span>}
      </p>
      <h3 className="entry-title">
        {item.docx ? (
          <button className="link-title" onClick={() => read(item.id, sectionId)}>
            {item.title}
          </button>
        ) : item.url ? (
          <a className="link-title" href={item.url} target="_blank" rel="noreferrer">
            {item.title}
          </a>
        ) : (
          item.title
        )}
      </h3>
      {item.outletNote && <p className="entry-note">{item.outletNote}</p>}
      <p className="entry-summary">{item.summary}</p>
      <p className="entry-actions">
        {item.docx && (
          <>
            <button className="arrow-link" onClick={() => read(item.id, sectionId)}>
              Read the essay <span aria-hidden="true">→</span>
            </button>
            <a className="quiet-link" href={item.docx} download>
              .docx
            </a>
          </>
        )}
        {item.url && (
          <a className="arrow-link" href={item.url} target="_blank" rel="noreferrer">
            Read at {item.outlet} <span aria-hidden="true">↗</span>
          </a>
        )}
        {!item.url && !item.docx && <span className="quiet">Link to follow</span>}
      </p>
    </article>
  )
}

export default function Archive() {
  const focus = useStore((s) => s.focus)
  const reading = useStore((s) => s.reading)
  const section = useStore((s) => s.section)
  const openSection = useStore((s) => s.openSection)
  const close = useStore((s) => s.close)
  const current = sections.find((s) => s.id === section) ?? sections[1]

  return (
    <Panel open={focus === 'writing' && !reading} label="Writing" onClose={close}>
      <p className="kicker reveal" style={{ '--i': 0 }}>
        Writing
      </p>
      <nav className="shelf-index reveal" style={{ '--i': 1 }} aria-label="Sections">
        {sections.map((s) => (
          <button
            key={s.id}
            className={`shelf-tab ${s.id === current.id ? 'is-active' : ''}`}
            onClick={() => openSection(s.id)}
            aria-current={s.id === current.id}
          >
            <span className="shelf-num">{s.numeral}</span>
            <span className="shelf-name">{s.title}</span>
            <span className="shelf-count">{s.items.length || '—'}</span>
          </button>
        ))}
      </nav>

      <section key={current.id} className="shelf-body">
        <h2 className="panel-title reveal" style={{ '--i': 2 }}>
          {current.title}
        </h2>
        <p className="shelf-note reveal" style={{ '--i': 2 }}>
          {current.note}
        </p>
        {current.items.length === 0 ? (
          <div className="empty reveal" style={{ '--i': 3 }}>
            <span className="empty-rule" />
            <p>{current.emptyNote}</p>
          </div>
        ) : (
          current.items.map((it, i) => <Entry key={it.id} item={it} sectionId={current.id} i={i} />)
        )}
      </section>
    </Panel>
  )
}
