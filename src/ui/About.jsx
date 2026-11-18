import { useState } from 'react'
import { useStore } from '../store'
import { profile, about } from '../content/profile'
import Panel from './Panel'

export default function About() {
  const focus = useStore((s) => s.focus)
  const close = useStore((s) => s.close)
  const open = useStore((s) => s.open)
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      window.location.href = `mailto:${profile.email}`
    }
  }

  return (
    <Panel open={focus === 'about'} label="About" onClose={close}>
      <p className="kicker reveal" style={{ '--i': 0 }}>
        About
      </p>
      <figure className="portrait reveal" style={{ '--i': 1 }}>
        <img src={profile.avatar} alt={profile.name} />
      </figure>
      <h2 className="panel-title reveal" style={{ '--i': 2 }}>
        {profile.name}
      </h2>
      <p className="role reveal" style={{ '--i': 2 }}>
        {about.role}
        <br />
        {about.school}
      </p>
      {about.paragraphs.map((p, i) => (
        <p key={i} className="body-text reveal" style={{ '--i': 3 + i }}>
          {p}
        </p>
      ))}
      <dl className="contact reveal" style={{ '--i': 6 }}>
        <div>
          <dt>Email</dt>
          <dd>
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
            <button className="quiet-btn" onClick={copy}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          </dd>
        </div>
        <div>
          <dt>LinkedIn</dt>
          <dd>
            <a href={profile.linkedin} target="_blank" rel="noreferrer">
              {profile.linkedinLabel}
            </a>
          </dd>
        </div>
      </dl>
      <p className="reveal" style={{ '--i': 7 }}>
        <button className="arrow-link" onClick={() => open('cv')}>
          Curriculum Vitae <span aria-hidden="true">→</span>
        </button>
      </p>
    </Panel>
  )
}
