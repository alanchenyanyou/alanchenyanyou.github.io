import { useCallback, useEffect, useState } from 'react'
import {
  profile,
  researchExperience,
  workExperience,
  education,
  beyondWork,
} from './content/profile'
import { opEds, writingSamples, findSample } from './content/writings'
import Reader from './components/Reader'

function readIdFromHash() {
  const m = window.location.hash.match(/^#\/read\/([^/]+)/)
  return m ? decodeURIComponent(m[1]) : null
}

function renderEmphasis(text) {
  return text.split(/(\*[^*]+\*)/g).map((part, i) =>
    part.startsWith('*') && part.endsWith('*') ? <em key={i}>{part.slice(1, -1)}</em> : part
  )
}

export default function App() {
  const [readingId, setReadingId] = useState(readIdFromHash)

  useEffect(() => {
    const onHash = () => setReadingId(readIdFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const openSample = useCallback((id) => {
    setReadingId(id)
    window.history.pushState(null, '', `#/read/${encodeURIComponent(id)}`)
  }, [])

  const closeReader = useCallback(() => {
    setReadingId(null)
    if (window.location.hash.startsWith('#/read/')) {
      window.history.pushState(null, '', window.location.pathname + window.location.search)
    }
  }, [])

  const activeSample = readingId ? findSample(readingId) : null

  return (
    <div className="page">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <aside className="sidebar" aria-label="Profile and navigation">
        <div className="identity">
          <figure className="portrait">
            <img
              src={profile.avatar}
              alt={profile.name}
              width="640"
              height="960"
              fetchPriority="high"
              decoding="async"
            />
          </figure>
          <div className="identity-text">
            <h1 className="site-name">{profile.name}</h1>
            <p className="site-role">{profile.role}</p>
            <p className="site-affil">
              {profile.affiliation}
              <br />
              {profile.location}
            </p>
          </div>
        </div>

        <ul className="sidebar-links" aria-label="Contact and CV">
          <li>
            <a href={profile.cv} target="_blank" rel="noreferrer">
              Curriculum Vitae (PDF)
            </a>
          </li>
          <li>
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
          </li>
          <li>
            <a href={profile.linkedin} target="_blank" rel="noreferrer">
              LinkedIn
            </a>
          </li>
        </ul>

        <dl className="sidebar-meta" aria-label="Tools and Languages">
          {profile.sidebarMeta.map((item) => (
            <div key={item.label}>
              <dt>{item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>

        <nav className="sidebar-nav" aria-label="Page sections">
          <a href="#writing">Policy Commentary</a>
          <a href="#experience">Policy &amp; Work Experience</a>
          <a href="#research">Research Experience</a>
          <a href="#education">Education</a>
          <a href="#outside-work">Outside Work</a>
        </nav>
      </aside>

      <main id="main-content" className="content">
        <section className="intro" aria-label="Introduction">
          {profile.bio.map((paragraph, i) => (
            <p key={i}>{renderEmphasis(paragraph)}</p>
          ))}
        </section>

        <section id="writing" className="section">
          <h2>Policy Commentary</h2>
          <div className="writing-list">
            {opEds.map((item) => (
              <article key={item.id} className="writing-entry">
                <p className="entry-meta">
                  <strong>{item.outlet}</strong>
                  {item.outletNote ? ` (${item.outletNote})` : ''} · {item.date}
                </p>
                <h3 className="entry-title">
                  <a href={item.url} target="_blank" rel="noreferrer">
                    {item.title}
                  </a>
                </h3>
                <p className="entry-copy">{item.summary}</p>
              </article>
            ))}
          </div>

          {writingSamples.length > 0 && (
            <div className="subblock">
              <h3 className="block-label">Essays &amp; Policy Briefs</h3>
              <div className="writing-list">
                {writingSamples.map((item) => (
                  <article key={item.id} className="writing-entry">
                    <p className="entry-meta">
                      {item.outlet} · {item.date}
                      {item.words ? ` · ${item.words.toLocaleString('en-GB')} words` : ''}
                    </p>
                    <h4 className="entry-title">
                      <button className="title-btn" type="button" onClick={() => openSample(item.id)}>
                        {item.title}
                      </button>
                    </h4>
                    <p className="entry-copy">{item.summary}</p>
                    <p className="sample-links">
                      <button className="text-link" type="button" onClick={() => openSample(item.id)}>
                        Read online
                      </button>
                      {item.docx && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <a href={item.docx} download>
                            Download .docx
                          </a>
                        </>
                      )}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>

        <section id="experience" className="section">
          <h2>Policy &amp; Work Experience</h2>
          <div className="row-list">
            {workExperience.map((exp) => (
              <article key={`${exp.period}-${exp.org}`} className="row">
                <p className="row-date">{exp.period}</p>
                <div className="row-main">
                  <h3 className="row-role">{exp.role}</h3>
                  <p className="row-org">{exp.org}</p>
                  <p className="entry-copy">{renderEmphasis(exp.summary)}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="research" className="section">
          <h2>Research Experience</h2>
          <div className="row-list">
            {researchExperience.map((item) => (
              <article key={`${item.period}-${item.role}`} className="row">
                <p className="row-date">{item.period}</p>
                <div className="row-main">
                  <h3 className="row-role">{item.role}</h3>
                  <p className="row-org">{item.org}</p>
                  <p className="entry-copy">{renderEmphasis(item.summary)}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="education" className="section">
          <h2>Education</h2>
          <div className="row-list">
            {education.map((edu) => (
              <article key={edu.institution} className="row">
                <p className="row-date">{edu.period}</p>
                <div className="row-main">
                  <h3 className="row-role">{edu.degree}</h3>
                  <p className="row-org">{edu.institution}</p>
                  <ul className="detail-list">
                    {edu.highlights.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="outside-work" className="section">
          <h2>Outside Work</h2>
          <p className="prose">{beyondWork}</p>
        </section>

        <footer className="colophon">
          <p>
            {profile.name} · {profile.location} · Updated {profile.updated}
          </p>
        </footer>
      </main>

      <Reader item={activeSample} onClose={closeReader} />
    </div>
  )
}
