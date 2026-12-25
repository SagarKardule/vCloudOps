import { useRef, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { ArrowDown } from '@phosphor-icons/react'
import { getLenis, scrollToTarget } from '../utils/smoothScroll'
import './AboutTeaser.css'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const topics = [
  {
    label: 'Our mission',
    title: 'We build',
    accent: 'on AWS.',
    text: 'We’re the AWS Student Builder Group at VIT Pune. We turn what we learn in class into cloud projects that other students can use, test and improve.',
  },
  {
    label: 'AWS labs',
    title: 'Your first',
    accent: 'deployment.',
    text: 'In our AWS labs, we publish sites with Amazon S3 and build APIs with Lambda. Then we explore how to keep those services running when something fails.',
  },
  {
    label: 'DevOps',
    title: 'From commit',
    accent: 'to release.',
    text: 'We package apps with Docker, run them on Kubernetes and automate the tests that decide whether a change is ready to deploy.',
  },
  {
    label: 'AI projects',
    title: 'Give a chatbot',
    accent: 'context.',
    text: 'We connect language models to documents using Amazon Bedrock. Then we check the answers against the sources and investigate what the model missed.',
  },
  {
    label: 'Community',
    title: 'Pass it',
    accent: 'forward.',
    text: 'Join a team at a campus hackathon, get help with your first pull request or mentor another student through their first deployment.',
  },
]

const step = 360 / topics.length
const start = step / 2
const sweep = 360 - start

function Rocket() {
  return (
    <svg viewBox="-30 -18 60 36" aria-hidden="true">
      <defs>
        <linearGradient id="hull" x2="0" y2="1">
          <stop stopColor="#85beef" />
          <stop offset=".32" stopColor="white" />
          <stop offset=".63" stopColor="#c2e2ff" />
          <stop offset="1" stopColor="#3466a2" />
        </linearGradient>
        <linearGradient id="fins" x2="0" y2="1">
          <stop stopColor="#8dfaff" />
          <stop offset=".5" stopColor="#168cfa" />
          <stop offset="1" stopColor="#123883" />
        </linearGradient>
        <linearGradient id="exhaust">
          <stop stopColor="white" />
          <stop offset=".24" stopColor="#40edff" />
          <stop offset="1" stopColor="#008cff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path className="about-plume" fill="url(#exhaust)" d="M21 -5 Q54 -1 100 21 Q58 8 21 5Z" />
      <path fill="white" d="M21 -2 Q34 0 49 5 L21 2Z" />
      <path fill="url(#fins)" d="M2 -6 Q13 -18 24 -17 L16 -4V4L24 17Q13 18 2 6Z" />
      <path fill="#2075be" stroke="#84eaff" d="M15 -5 L22 -6V6L15 5Z" />
      <path fill="url(#hull)" d="M-30 0 Q-9 -16 18 -7V7Q-9 16 -30 0Z" />
      <path fill="url(#fins)" d="M-30 0 Q-22 -6 -14 -8V8Q-22 6 -30 0Z" />
      <circle cx="-4" r="5.6" fill="#0b3266" stroke="#559dd9" strokeWidth="1.4" />
      <circle cx="-5" cy="-1" r="3.3" fill="url(#fins)" />
      <path fill="url(#fins)" d="M5 0 Q14 -3 22 0 Q14 3 5 0" />
    </svg>
  )
}

export default function AboutTeaser() {
  const section = useRef(null)
  const flight = useRef(null)
  const [active, setActive] = useState(0)

  useGSAP(() => {
    const root = section.current
    const orbit = root.querySelector('.about-orbit')
    const media = gsap.matchMedia()
    // The sticky panel keeps its natural place in the page for anchor navigation.
    media.add('(prefers-reduced-motion: no-preference) and (min-height: 600px)', () => {
      let previous = -1
      function update({ progress }) {
        const angle = start + sweep * progress
        orbit.style.setProperty('--flight', angle)
        const current = Math.min(topics.length - 1, Math.floor(angle / step))
        if (current !== previous) {
          previous = current
          setActive(current)
        }
      }
      flight.current = ScrollTrigger.create({
        trigger: root,
        start: 'top top',
        end: () => '+=' + (root.offsetHeight - root.firstElementChild.offsetHeight),
        onRefresh: update,
        onUpdate: update,
      })
      return () => {
        orbit.style.removeProperty('--flight')
        flight.current = null
      }
    })
    return () => media.revert()
  }, { scope: section })

  function selectTopic(index) {
    const trigger = flight.current
    if (!trigger) {
      setActive(index)
      return
    }
    const y = trigger.start + (trigger.end - trigger.start) * index * step / sweep
    const lenis = getLenis()
    if (lenis) lenis.scrollTo(y, { duration: 0.85 })
    else window.scrollTo({ top: y, behavior: 'smooth' })
  }

  return (
    <section id="about" aria-label="About vCloudOps" ref={section}
      style={{ '--selected': start + active * step }}>
      <div className="about-stage">
        <div className="about-layout">
          <div className="about-copy">
            <p className="about-eyebrow">About vCloudOps</p>
            <div className="about-stories" aria-live="polite" aria-atomic="true">
              {topics.map(({ label, title, accent, text }, index) => (
                <div className="about-story" key={label} aria-hidden={active !== index}>
                  <h2>{title} <span>{accent}</span></h2>
                  <p>{text}</p>
                </div>
              ))}
            </div>
            <a href="#events" onClick={event => {
              event.preventDefault()
              scrollToTarget('#events')
            }}>
              Explore events <ArrowDown weight="bold" />
            </a>
          </div>

          <div className="about-orbit" role="group" aria-label="About topics">
            <img src="/about-earth.webp" alt="" loading="lazy" />
            <svg viewBox="-250 -250 500 500" aria-hidden="true">
              <circle r="250" fill="none" stroke="#87bbef66" vectorEffect="non-scaling-stroke" />
              <circle className="about-trail" r="250" pathLength="360"
                transform="rotate(-90) scale(1 -1)" fill="none" stroke="#70daff"
                strokeWidth="2" />
              {topics.map(({ label }, i) => (
                <circle key={label} cy="-250" r="4" transform={`rotate(${-start - i * step})`}
                  fill={i <= active ? '#d9faff' : '#7790b5'} />
              ))}
            </svg>
            <div className="about-rocket"><Rocket /></div>
            {topics.map(({ label }, i) => {
              const angle = (start + i * step) * Math.PI / 180
              return (
                <button key={label} type="button" aria-pressed={i === active}
                  className={i < active ? 'is-visited' : ''}
                  style={{
                    left: `${50 - 50 * Math.sin(angle)}%`,
                    top: `${50 - 50 * Math.cos(angle)}%`,
                  }}
                  onClick={() => selectTopic(i)}>
                  {label}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
