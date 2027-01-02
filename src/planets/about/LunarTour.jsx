import { useLayoutEffect, useRef, useState } from 'react'
import { Socials } from '../../components/SpaceHud'
import { stops } from './route'
import './tour.css'

const chapters = [
  ['Our mission', 'We’re the AWS Student Builder Group at VIT Pune. We help students turn classroom ideas into working cloud applications, alongside peers who build and test with them.'],
  ['Cloud systems', 'In our AWS labs, we design serverless services and deploy them across regions. Then we test what happens when part of the system fails.'],
  ['Automated delivery', 'We package applications with Docker, automate tests and deployments with CI/CD, and learn how Kubernetes keeps services running.'],
  ['Student community', 'Bring an idea to a weekly AWS Builder Workshop. Meet a mentor, find teammates and build your first prototype at a campus sprint or hackathon.'],
]

export default function LunarTour({ flightRef, ready }) {
  const run = useRef(null)
  const panel = useRef(null)
  const [active, setActive] = useState(0)
  const [chapter, setChapter] = useState(0)

  useLayoutEffect(() => {
    const flight = flightRef.current
    const root = run.current
    const intro = root.previousElementSibling
    let range = root.offsetHeight
    const tour = {
      goal: 0, progress: 0, moving: false, skyYaw: 0,
      go(step) {
        window.scrollTo({ top: range * step / stops, behavior: 'instant' })
      },
      advance(dt) {
        const error = tour.goal - tour.progress
        // Cap the camera speed even on a fast fling or a scrollbar jump.
        if (!tour.moving && !error && tour.active !== undefined) return
        const delta = Math.min(Math.abs(error) * (1 - Math.exp(-8 * dt)), dt * .5)
        tour.moving = !flight.reduced && Math.abs(error) > .001
        tour.progress = tour.moving ? tour.progress + Math.sign(error) * delta : tour.goal
        const p = tour.progress
        const nearest = Math.round(p)
        // Finish the reveal even if the wheel stops right at the threshold.
        // A wider exit radius prevents flicker on small touch corrections.
        const radius = nearest === tour.active ? .2 : .165
        const current = Math.abs(p - nearest) <= radius ? nearest : -1
        if (current !== tour.active) {
          tour.active = current
          setActive(current)
          if (current > 0) setChapter(current)
          intro.style.opacity = current === 0 ? 1 : 0
          intro.inert = current !== 0
          root.inert = current === 0
          root.style.setProperty('--show', current === 0 ? 0 : 1)
          panel.current.style.setProperty('--signal', current > 0 ? 1 : 0)
        }
        root.style.setProperty('--distance', p / stops)
      },
      project(x, y) {
        panel.current.style.setProperty('--px', x * 100 + '%')
        panel.current.style.setProperty('--py', y * 100 + '%')
      },
    }
    flight.tour = tour
    const read = () => {
      if (flight.phase !== 'LANDED' || !range) return
      tour.goal = Math.min(stops, Math.max(0, window.scrollY / range * stops))
      tour.moving = true
      flight.wake()
    }
    const resize = () => {
      const next = root.offsetHeight
      if (range === next) return
      range = next
      if (flight.phase === 'LANDED' && range) tour.go(tour.goal)
    }
    window.addEventListener('scroll', read, { passive: true })
    window.addEventListener('resize', resize)
    read()
    return () => {
      window.removeEventListener('scroll', read)
      window.removeEventListener('resize', resize)
      delete flight.tour
      intro.style.removeProperty('opacity')
      intro.inert = false
    }
  }, [flightRef])

  return (
    <div className="lunar-run" ref={run}>
      <div className="lunar-overlay">
        <div className="lunar-signal" ref={panel} aria-live="polite" inert={active < 1}>
          {chapter > 0 && (
            <article className="lunar-card">
              <div className="lunar-id">
                <span>Pragyan &nbsp; / &nbsp; 0{chapter}</span>
                <span>AWS SBG × VIT</span>
              </div>
              <h2>{chapters[chapter - 1][0]}</h2>
              <p>{chapters[chapter - 1][1]}</p>
              {chapter === stops && (
                <div className="lunar-contact">
                  <a href="mailto:vcloudops@vit.edu">vcloudops@vit.edu</a>
                  <Socials />
                </div>
              )}
            </article>
          )}
        </div>
        <nav className="lunar-route" aria-label="Rover stops" inert={!ready}>
          <span>Pragyan</span>
          <div className="lunar-track">
            {['Landing site', ...chapters.map(([title]) => title)].map((title, i) => (
              <button key={title} title={title} aria-label={title}
                aria-current={i === active ? 'step' : undefined}
                onClick={() => flightRef.current.tour.go(i)}>0{i}</button>
            ))}
          </div>
          <span>{active === stops ? 'Complete' : 'Scroll ↓'}</span>
        </nav>
      </div>
    </div>
  )
}
