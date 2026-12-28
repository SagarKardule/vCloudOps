import { assembly } from './models'
import { ease, pathX, sites } from './route'

export function randomSequence() {
  let seed = 34
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}

// The centre is flat for the landing legs and wheel tracks. Sample farther
// apart at the rim to build a mountain horizon without a dense distant mesh.
export function terrain(gl) {
  const random = randomSequence()
  const craters = Array.from({length: 36}, () => [random()*42-21, random()*70-21, .6+random()*2.6])
  function clearance(x,z) {
    let distance = Math.hypot(x-pathX(z), Math.max(0,-z,z-38))
    for (const site of sites) distance = Math.min(distance, Math.hypot(x-site.x,z-site.z))
    return distance
  }
  function height(x,z) {
    const r = Math.hypot(x,z)
    const rough = Math.min(1, Math.max(0, (r-3)/6))
    let h = .16*Math.sin(x*.88+z*.29) + .17*Math.cos(z*.95+x*.31) + .07*Math.sin(x*2.2-z)
    for (const [cx,cz,radius] of craters) {
      const d = Math.hypot(x-cx,z-cz)/radius
      if (d<1.4) h += radius * (.17*Math.exp(-45*(d-1)**2) - .28*Math.max(0,1-d*d))
    }
    const mountains = Math.max(0, (Math.hypot(x,Math.max(0,-z,z-40))-10)*.088)
    h += mountains*(.68+.25*Math.sin(x*.19-z*.15)+.18*Math.sin(z*.28)+.06*Math.cos(x*.6+z*.48))
    return h*rough*ease(clearance(x,z),1.32,3.1)
  }
  return assembly(gl, ({tri,tube}) => {
    const tint = [.54,.535,.53]
    let prev
    const edge = i => Math.sign(i) * (.34*Math.abs(i) + .072*Math.max(0, Math.abs(i)-22)**2)
    for (let j=-44; j<=144; j++) {
      const row = []
      for (let i=-44; i<=44; i++) {
        const x=edge(i), z=j<0 ? edge(j) : j<=100 ? j*.4 : 40+edge(j-100), k=i+44
        row.push([x,height(x,z),z])
        if (prev && k) {
          tri(prev[k-1],row[k-1],row[k],tint)
          tri(prev[k-1],row[k],prev[k],tint)
        }
      }
      prev = row
    }
    for (let i=0;i<1050;i++) {
      const x=random()*23-11.5,z=random()*58-11.5
      if (Math.hypot(x,z)<2 || clearance(x,z)<1.12) continue
      const r=.013+random()**4*.21, y=height(x,z)
      const shade=.21+random()*.22
      tube([x,y-r*.41,z],[x+r*.3,y+r*.67,z],r,[shade,shade,shade*1.06],r*.53,5)
    }
  })
}
