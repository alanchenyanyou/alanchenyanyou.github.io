import { useCallback, useEffect, useState } from 'react'
import {
  profile,
  experience,
  thesis,
  conferences,
  education,
  skills,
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
  const [copied, setCopied] = useState(false)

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

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      window.location.href = `mailto:${profile.email}`
    }
  }

  const activeSample = readingId ? findSample(readingId) : null

  return (
    <div className="site">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <header className="site-header">
        <div className="container header-inner">
          <a className="brand" href="#top">
            {profile.name}
          </a>
          <nav className="site-nav" aria-label="Primary">
            <a href="#writing">Writing</a>
            <a href="#experience">Experience</a>
            <a href="#research">Research</a>
            <a className="nav-cv" href={profile.cv} target="_blank" rel="noreferrer">
              CV (PDF)
            </a>
          </nav>
        </div>
      </header>

      <main id="main-content" className="container">
        {/* ---------- Hero ---------- */}
        <section id="top" className="hero">
          <div className="hero-heading">
            <h1 className="hero-title">{profile.name}</h1>
            <p className="hero-role">{profile.role}</p>
            <p className="hero-affil">
              {profile.affiliation} · {profile.location}
            </p>
          </div>

          <figure className="hero-portrait">
            <img
              src={profile.avatar}
              alt={profile.name}
              width="640"
              height="960"
              fetchPriority="high"
              decoding="async"
            />
          </figure>

          <div className="hero-bio">
            {profile.bio.map((paragraph, i) => (
              <p key={i}>{renderEmphasis(paragraph)}</p>
            ))}
          </div>

          <div className="hero-meta-bar">
            <a className="btn-cv" href={profile.cv} download={profile.cvFileName}>
              Download CV (PDF)
            </a>
            <span className="contact-item">
              <a href={`mailto:${profile.email}`}>{profile.email}</a>
              <button className="copy-btn" onClick={copyEmail} type="button">
                {copied ? 'Copied' : 'Copy'}
              </button>
            </span>
            <a className="contact-item" href={profile.linkedin} target="_blank" rel="noreferrer">
              LinkedIn ↗
            </a>
          </div>
        </section>

        {/* ---------- Policy Commentary ---------- */}
        <section id="writing" className="section">
          <h2 className="section-title">Policy Commentary</h2>
          <div className="item-list">
            {opEds.map((item) => (
              <article key={item.id} className="writing-item">
                <p className="item-meta">
                  <span className="item-outlet">{item.outlet}</span>
                  {item.outletNote ? ` (${item.outletNote})` : ''} · {item.date}
                </p>
                <h3 className="writing-title">
                  <a href={item.url} target="_blank" rel="noreferrer">
                    {item.title} <span className="ext-arrow" aria-hidden="true">↗</span>
                  </a>
                </h3>
                <p className="item-summary">{item.summary}</p>
              </article>
            ))}
          </div>

          {writingSamples.length > 0 && (
            <div className="subsection">
              <h3 className="subhead">Selected Essays &amp; Policy Briefs</h3>
              <div className="item-list">
                {writingSamples.map((item) => (
                  <article key={item.id} className="writing-item">
                    <p className="item-meta">
                      {item.outlet} · {item.date}
                      {item.words ? ` · ${item.words.toLocaleString('en-GB')} words` : ''}
                    </p>
                    <h4 className="writing-title">
                      <button className="writing-btn" type="button" onClick={() => openSample(item.id)}>
                        {item.title}
                      </button>
                    </h4>
                    <p className="item-summary">{item.summary}</p>
                    <p className="writing-actions">
                      <button className="inline-action" type="button" onClick={() => openSample(item.id)}>
                        Read in full →
                      </button>
                      {item.docx && (
                        <a className="inline-muted" href={item.docx} download>
                          Download .docx
                        </a>
                      )}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* ---------- Experience ---------- */}
        <section id="experience" className="section">
          <h2 className="section-title">Policy &amp; Research Experience</h2>
          <div className="row-list">
            {experience.map((exp) => (
              <article key={`${exp.period}-${exp.org}`} className="row-item">
                <p className="row-period">{exp.period}</p>
                <div className="row-body">
                  <h3 className="row-title">{exp.role}</h3>
                  <p className="row-org">{exp.org}</p>
                  <p className="item-summary">{exp.summary}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ---------- Research & Education ---------- */}
        <section id="research" className="section">
          <h2 className="section-title">Research &amp; Education</h2>

          <div className="subsection subsection--first">
            <h3 className="subhead">{thesis.label}</h3>
            <p className="body-prose">{thesis.summary}</p>
          </div>

          <div className="subsection">
            <h3 className="subhead">Conference Presentation</h3>
            <div className="row-list">
              {conferences.map((conf) => (
                <article key={conf.title} className="row-item">
                  <p className="row-period">{conf.date}</p>
                  <div className="row-body">
                    <h4 className="row-title">“{conf.title}”</h4>
                    <p className="row-org">{conf.venue}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="subsection">
            <h3 className="subhead">Education</h3>
            <div className="row-list">
              {education.map((edu) => (
                <article key={edu.institution} className="row-item">
                  <p className="row-period">{edu.period}</p>
                  <div className="row-body">
                    <h4 className="row-title">{edu.degree}</h4>
                    <p className="row-org">{edu.institution}</p>
                    <ul className="edu-list">
                      {edu.highlights.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="subsection">
            <h3 className="subhead">Skills &amp; Languages</h3>
            <dl className="skills-list">
              {skills.map((s) => (
                <div key={s.label}>
                  <dt>{s.label}</dt>
                  <dd>{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ---------- Beyond Work ---------- */}
        <section id="beyond" className="section">
          <h2 className="section-title">Beyond Research</h2>
          <p className="body-prose">{beyondWork}</p>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <p>
            {profile.name} · {profile.location}
          </p>
          <p className="footer-links">
            <a href={`mailto:${profile.email}`}>Email</a>
            <span aria-hidden="true">·</span>
            <a href={profile.linkedin} target="_blank" rel="noreferrer">
              LinkedIn
            </a>
            <span aria-hidden="true">·</span>
            <span>Updated {profile.updated}</span>
          </p>
        </div>
      </footer>

      <Reader item={activeSample} onClose={closeReader} />
    </div>
  )
}
