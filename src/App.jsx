import { useCallback, useEffect, useState } from 'react'
import {
  profile,
  education,
  thesis,
  researchProjects,
  conferences,
  experience,
  skills,
  beyondResearch,
} from './content/profile'
import { opEds, writingSamples, findSample } from './content/writings'
import Reader from './components/Reader'

function readIdFromHash() {
  const m = window.location.hash.match(/^#\/read\/([^/]+)/)
  return m ? decodeURIComponent(m[1]) : null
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
            <span className="brand-name">{profile.name}</span>
            <span className="brand-affil">{profile.shortAffiliation}</span>
          </a>
          <nav className="site-nav" aria-label="Primary">
            <a href="#research">Research</a>
            <a href="#writing">Writing</a>
            <a href="#background">Background</a>
            <a className="nav-cv" href={profile.cv} target="_blank" rel="noreferrer">
              CV
            </a>
          </nav>
        </div>
      </header>

      <main id="main-content" className="container">
        {/* ---------- Hero / About ---------- */}
        <section id="top" className="hero">
          <div className="hero-text">
            <p className="eyebrow">{profile.affiliation}</p>
            <h1 className="hero-title">{profile.name}</h1>
            <p className="hero-subtitle">
              {profile.role} · {profile.location}
            </p>
            <div className="hero-bio">
              {profile.bio.map((paragraph, i) => (
                <p key={i}>
                  {paragraph.split(/(\*[^*]+\*)/g).map((part, j) =>
                    part.startsWith('*') && part.endsWith('*') ? <em key={j}>{part.slice(1, -1)}</em> : part
                  )}
                </p>
              ))}
            </div>
            <div className="hero-actions">
              <a className="btn btn--primary" href={profile.cv} download={profile.cvFileName}>
                Download CV (PDF)
              </a>
              <a className="btn btn--ghost" href={profile.cv} target="_blank" rel="noreferrer">
                View CV <span aria-hidden="true">↗</span>
              </a>
            </div>
            <ul className="contact-strip">
              <li>
                <a href={`mailto:${profile.email}`}>{profile.email}</a>
                <button className="copy-btn" onClick={copyEmail} type="button">
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </li>
              <li>
                <a href={profile.linkedin} target="_blank" rel="noreferrer">
                  {profile.linkedinLabel}
                </a>
              </li>
            </ul>
          </div>

          <figure className="hero-portrait">
            <img src={profile.avatar} alt={profile.name} width="640" height="960" />
          </figure>
        </section>

        {/* ---------- Education Snapshot ---------- */}
        <section className="education-strip" aria-label="Education">
          {education.map((edu) => (
            <div key={edu.institution} className="edu-item">
              <p className="edu-period">{edu.period}</p>
              <h2 className="edu-degree">{edu.degree}</h2>
              <p className="edu-inst">{edu.institution}</p>
              <p className="edu-details">{edu.details}</p>
            </div>
          ))}
        </section>

        {/* ---------- Section I: Research ---------- */}
        <section id="research" className="section">
          <div className="section-head">
            <span className="section-num">01</span>
            <h2 className="section-title">Research</h2>
          </div>

          <article className="featured-card">
            <p className="eyebrow">
              <span className="tag">{thesis.status}</span>
            </p>
            <h3 className="entry-title">{thesis.title}</h3>
            <p className="entry-summary">{thesis.summary}</p>
          </article>

          <div className="subsection">
            <h3 className="subhead">Ongoing Projects</h3>
            <div className="entry-list">
              {researchProjects.map((proj) => (
                <article key={proj.title} className="entry">
                  <p className="entry-meta">{proj.period}</p>
                  <div className="entry-body">
                    <h4 className="entry-title entry-title--sm">{proj.title}</h4>
                    <p className="entry-role">{proj.role}</p>
                    <p className="entry-summary">{proj.summary}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="subsection">
            <h3 className="subhead">Conference Presentations</h3>
            <div className="entry-list">
              {conferences.map((conf) => (
                <article key={conf.title} className="entry">
                  <p className="entry-meta">{conf.date}</p>
                  <div className="entry-body">
                    <h4 className="entry-title entry-title--sm">“{conf.title}”</h4>
                    <p className="entry-role">{conf.venue}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- Section II: Writing ---------- */}
        <section id="writing" className="section">
          <div className="section-head">
            <span className="section-num">02</span>
            <h2 className="section-title">Writing</h2>
          </div>

          <div className="subsection">
            <h3 className="subhead">Policy Commentary</h3>
            <div className="writing-list">
              {opEds.map((item) => (
                <article key={item.id} className="writing-item">
                  <p className="eyebrow">
                    {item.outlet} · {item.date}
                    {item.outletNote ? ` · ${item.outletNote}` : ''}
                  </p>
                  <h4 className="entry-title">
                    <a className="title-link" href={item.url} target="_blank" rel="noreferrer">
                      {item.title}
                    </a>
                  </h4>
                  <p className="entry-summary">{item.summary}</p>
                  <p className="entry-actions">
                    <a className="arrow-link" href={item.url} target="_blank" rel="noreferrer">
                      Read at {item.outlet} <span aria-hidden="true">↗</span>
                    </a>
                  </p>
                </article>
              ))}
            </div>
          </div>

          <div className="subsection">
            <h3 className="subhead">Writing Samples</h3>
            <div className="writing-list">
              {writingSamples.map((item) => (
                <article key={item.id} className="writing-item">
                  <p className="eyebrow">
                    {item.outlet} · {item.date} · {item.words.toLocaleString('en-GB')} words
                  </p>
                  <h4 className="entry-title">
                    <button className="title-link" type="button" onClick={() => openSample(item.id)}>
                      {item.title}
                    </button>
                  </h4>
                  <p className="entry-summary">{item.summary}</p>
                  <p className="entry-actions">
                    <button className="arrow-link" type="button" onClick={() => openSample(item.id)}>
                      Read in full <span aria-hidden="true">→</span>
                    </button>
                    <a className="quiet-link" href={item.docx} download>
                      Download .docx
                    </a>
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- Section III: Background & Beyond Research ---------- */}
        <section id="background" className="section">
          <div className="section-head">
            <span className="section-num">03</span>
            <h2 className="section-title">Background &amp; Beyond Research</h2>
          </div>

          <div className="two-col">
            <div>
              <h3 className="subhead">Policy &amp; Professional Experience</h3>
              <ol className="timeline">
                {experience.map((exp) => (
                  <li key={`${exp.period}-${exp.org}`}>
                    <span className="timeline-period">{exp.period}</span>
                    <div>
                      <p className="timeline-role">{exp.role}</p>
                      <p className="timeline-org">{exp.org}</p>
                      {exp.note && <p className="timeline-note">{exp.note}</p>}
                    </div>
                  </li>
                ))}
              </ol>

              <h3 className="subhead subhead--spaced">Methods &amp; Languages</h3>
              <dl className="skills-list">
                {skills.map((s) => (
                  <div key={s.label}>
                    <dt>{s.label}</dt>
                    <dd>{s.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="beyond-col">
              <h3 className="subhead">Beyond Research</h3>
              {beyondResearch.map((block) => (
                <div key={block.heading} className="beyond-block">
                  <h4 className="beyond-heading">{block.heading}</h4>
                  <p className="beyond-body">{block.body}</p>
                </div>
              ))}
            </div>
          </div>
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
            <a href={profile.cv} target="_blank" rel="noreferrer">
              CV (PDF)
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
