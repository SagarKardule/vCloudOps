import { Suspense } from 'react'
import { Socials } from './SpaceHud'
import LunarTour from '../planets/about/LunarTour'

export default function Surface({ world, takeoff, ready, flightRef }) {
  const { Content } = world
  return (
    <main className="surface" data-station={world.station} data-world={world.id} inert={!ready}>
      <header>
        <strong>
          AWS <b>SBG</b> × VIT <span>/ {world.planet}</span>
        </strong>
        <button className="takeoff" onClick={takeoff}>
          {world.station ? 'Undock' : 'Take off'} ↗
        </button>
      </header>
      <section className="vista">
        {world.station && (
          <div className="station-view" aria-hidden="true">
            <span className="globe" data-rings={!!world.rings}>
              <span className="backup-globe" style={{ '--map': 'url(' + world.texture + ')' }} />
            </span>
          </div>
        )}
        <img className="ridge" src={world.horizon} alt="" />
        <div className="arrival">
          <div className="caption">
            {world.planet} / {world.station || world.id}
          </div>
          <h1 tabIndex={-1}>{world.title}</h1>
          <p>{world.intro}</p>
        </div>
        <button
          onClick={() => {
            if (flightRef.current.tour && !document.querySelector('.flight.fallback')) {
              flightRef.current.tour.go(1)
              return
            }
            const section = document.getElementById('details')
            section.focus({ preventScroll: true })
            section.scrollIntoView()
          }}
        >
          Explore {world.id === 'home' ? 'pillars' : world.id === 'about' ? 'our mission' : world.id} ↓
        </button>
      </section>
      {world.id === 'about' && <LunarTour flightRef={flightRef} ready={ready} />}
      <div id="details" tabIndex={-1}>
        <Suspense fallback={<p role="status">Loading {world.id}…</p>}>
          <Content world={world} />
        </Suspense>
        <footer>
          <a href="mailto:vcloudops@vit.edu">vcloudops@vit.edu</a>
          <Socials />
        </footer>
      </div>
    </main>
  )
}
