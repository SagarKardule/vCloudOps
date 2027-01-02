import { Geometry, Vec3 } from 'ogl'

// Bake rigid assemblies into a single draw each. Coordinates are in metres,
// Y is up, and the rover exits along the lander's positive Z axis.
const gold = [.92, .65, .24], foil = [.79, .48, .12], alloy = [.68, .71, .74]
const dark = [.056, .064, .075], steel = [.33, .35, .38], cell = [.027, .055, .119]
const glass = [.04, .32, .55], white = [.89, .87, .81]
const tricolor = [[1,.44,.05],white,[.025,.54,.23]]
const signs = [-1, 1]

export function assembly(gl, build) {
  const positions = [], normals = [], colors = []
  const u = new Vec3(), v = new Vec3(), n = new Vec3()
  function tri(a, b, c, tint) {
    n.cross(u.sub(b, a), v.sub(c, a)).normalize()
    positions.push(...a, ...b, ...c)
    normals.push(...n, ...n, ...n)
    colors.push(...tint, ...tint, ...tint)
  }
  function quad(a, b, c, d, tint) {
    tri(a, b, c, tint)
    tri(a, c, d, tint)
  }
  function box(x, y, z, w, h, d, tint) {
    const p = []
    for (let i = 0; i < 8; i++) p.push([
      x + (i & 1 ? w : -w) / 2, y + (i & 2 ? h : -h) / 2, z + (i & 4 ? d : -d) / 2,
    ])
    for (const [a,b,c,d] of [[0,1,3,2],[4,5,7,6],[0,2,6,4],[1,3,7,5],[0,4,5,1],[2,6,7,3]])
      quad(p[a],p[b],p[c],p[d],tint)
  }
  // Tapered circular struts, wheels, antenna dishes and engine bells.
  function tube(a, b, r, tint, end = r, count = 8, caps = true) {
    const axis = new Vec3().sub(b, a).normalize()
    const right = new Vec3().cross(axis, Math.abs(axis.y) > .9 ? [1,0,0] : [0,1,0]).normalize()
    const up = new Vec3().cross(axis, right)
    let lastA, lastB
    for (let i = 0; i <= count; i++) {
      const t = i * 2 * Math.PI / count
      const dir = right.map((x, j) => x * Math.cos(t) + up[j] * Math.sin(t))
      const pa = a.map((x,j) => x + r * dir[j])
      const pb = b.map((x,j) => x + end * dir[j])
      if (i) {
        quad(lastA, pa, pb, lastB, tint)
        if (caps) {
          tri(a, lastA, pa, tint)
          tri(b, lastB, pb, tint)
        }
      }
      lastA = pa
      lastB = pb
    }
  }
  build({ box, tube, tri, quad })
  return new Geometry(gl, {
    position: { size: 3, data: new Float32Array(positions) },
    normal: { size: 3, data: new Float32Array(normals) },
    tint: { size: 3, data: new Float32Array(colors) },
  })
}

export const deck = .82
export const hinge = 1.02
export const rampLength = 1.64
export const wheelRadius = .13

function flag({ box, tube }, x, y, z, scale) {
  const h = .07 * scale
  tricolor.forEach((color,i) =>
    box(x, y + (1-i)*h, z, h*4.5, h, .01, color))
  tube([x,y,z+.005],[x,y,z+.01],h*.45,cell,h*.45,12)
}

export function vikram(parts) {
  const { box, tube } = parts
  box(0,.73,0,2.06,.17,2.04,steel)
  box(0,.84,-.06,2.12,.065,2.05,gold)
  box(0,1.51,-.55,1.96,1.32,.85,foil)
  box(0,1.51,-.01,1.24,1.34,.08,dark)
  // Thermal blanket seams, electronics trays and insulated wiring.
  for (let i=-3;i<=3;i++) {
    box(i*.16,1.51,.04,.018,1.25,.03,steel)
    box(i*.16,2.315,-.62,.13,.026,.55,dark)
  }
  for (let i=0;i<3;i++) {
    box(-.52+i*.29,2.37,.62,.26,.12,.44,steel)
    box(-.52+i*.29,2.44,.62,.24,.025,.39,foil)
  }
  box(0,2.2,0,2.05,.12,2.03,gold)
  box(0,2.28,0,1.95,.055,1.9,alloy)
  for (const s of signs) {
    box(s*.8,1.52,.04,.38,1.3,1.93,gold)
    box(s*.805,1.51,1.015,.32,1.21,.045,foil)
    for(let i=0;i<5;i++) {
      box(s*.81,1.005+i*.202,1.046,.29,.011,.012,steel)
      tube([s*.91,.98+i*.202,1.04],[s*.91,.98+i*.202,1.064],.018,alloy)
    }
    tube([s*.706,.94,1.077],[s*.706,1.91,1.077],.02,dark)
    tube([s*.706,1.91,1.077],[s*.79,2,1.077],.02,dark)
    box(s*.615,1.52,1.04,.044,1.38,.07,alloy)
    box(s*.81,2.03,1.054,.23,.11,.04,dark)
    tube([s*.81,2.03,1.078],[s*.81,2.03,1.094],.04,glass)
    // Side solar arrays and their aluminium grid.
    box(s*1.014,1.56,0,.06,1.12,1.8,steel)
    box(s*1.05,1.56,0,.024,1.065,1.74,cell)
    for (let i = -5; i <= 5; i++) box(s*1.068,1.56,i*.157,.012,1.07,.009,steel)
    for (let i = -3; i <= 3; i++) box(s*1.068,1.56+i*.15,0,.012,.009,1.74,steel)
    for (const f of signs) {
      const ankle = [s*1.51,.115,f*1.48]
      tube([s*.85,1.68,f*.89],ankle,.052,alloy)
      tube([s*1.15,.97,f*1.16],ankle,.078,gold,.055)
      for (const h of [.14,.21,.8,.91]) {
        const collar = y => [s*(1.51-.42*y),.115+.855*y,f*(1.48-.37*y)]
        tube(collar(h),collar(h+.045),.084,steel,.084,12)
      }
      tube([s*1.51,.12,f*1.48],[s*1.51,.19,f*1.48],.089,dark)
      tube([s*.63,.68,f*.64],[s*.63,.51,f*.64],.24,steel,.19,16)
      tube([s*.45,.75,f*.94],ankle,.027,steel)
      tube([s*.99,.78,f*.32],ankle,.03,alloy)
      tube([ankle[0],.012,ankle[2]],ankle,.208,foil,.135,16)
      tube([ankle[0],0,ankle[2]],[ankle[0],.035,ankle[2]],.216,alloy,.216,16)
      const x=s*.7, z=f*.7
      tube([x,.69,z],[x,.35,z],.073,dark,.16,16)
      tube([x,.39,z],[x,.35,z],.157,alloy,.17,16)
    }
  }
  // Steerable high-gain dish, radiator, telemetry masts and star tracker.
  tube([-.35,2.29,-.22],[-.35,2.64,-.22],.063,steel)
  tube([-.35,2.61,-.22],[-.44,2.76,-.12],.074,alloy,.41,28,false)
  tube([-.44,2.76,-.12],[-.445,2.769,-.114],.41,white,.41,28,false)
  tube([-.35,2.61,-.22],[-.55,2.95,0],.019,dark)
  tube([-.52,2.9,-.03],[-.56,2.96,.01],.049,gold)
  box(.48,2.39,.47,.52,.19,.45,dark)
  box(.48,2.51,.47,.56,.055,.5,white)
  tube([.48,2.4,.7],[.48,2.4,.77],.07,glass)
  for (const s of signs) {
    tube([s*.82,2.22,-.76],[s*.82,2.87,-.76],.018,alloy)
    tube([s*.82,2.87,-.76],[s*.82,2.96,-.76],.038,gold)
  }
  flag(parts,0,2.18,1.04,.86)
}

export function ramp({ box, tube }) {
  box(0,-.034,rampLength/2,1.18,.065,rampLength,gold)
  for (const s of signs) {
    box(s*.39,.002,.82,.28,.01,1.63,steel)
    box(s*.565,.028,.82,.025,.07,1.64,alloy)
    for (let i=1;i<18;i++) box(s*.39,.012,i*.09,.28,.012,.024,alloy)
  }
  box(0,-.072,.82,1.12,.022,1.56,cell)
  for (let i=1;i<12;i++) box(0,-.088,i*.136,1.12,.01,.009,steel)
  for (const s of [-.36,0,.36]) box(s,-.088,.82,.012,.01,1.58,steel)
  // Outer face of the folded ramp, visible throughout descent.
  tricolor.forEach((color,i) => box(0,-.098,.94+(1-i)*.12,.54,.012,.12,color))
  tube([0,-.105,.94],[0,-.109,.94],.05,cell,.05,16)
}

export function pragyan(parts) {
  const { box, tube } = parts
  box(0,.315,0,.62,.27,.89,foil)
  box(0,.22,0,.64,.06,.91,dark)
  tricolor.forEach((color,i) => box(-.314,.352+(1-i)*.056,0,.01,.056,.252,color))
  tube([-.32,.352,0],[-.324,.352,0],.024,cell,.024,12)
  box(0,.465,0,.67,.055,.94,alloy)
  box(0,.31,.456,.54,.16,.055,dark)
  box(0,.34,-.455,.57,.18,.03,steel)
  for (let j=-3;j<=3;j++) box(j*.046,.34,-.477,.022,.12,.017,dark)
  for (const s of signs) {
    box(s*.23,.36,-.48,.09,.068,.034,dark)
    box(s*.23,.36,-.5,.065,.035,.014,[.1,.8,1])
    tube([s*.34,.19,-.34],[s*.34,.34,0],.026,alloy)
    tube([s*.34,.34,0],[s*.34,.19,.34],.026,alloy)
    tube([s*.33,.31,0],[s*.37,.31,0],.05,steel)
    box(s*.205,.52,-.14,.17,.08,.34,steel)
    for (let i=0;i<5;i++) box(s*.205,.566,-.27+i*.06,.16,.018,.026,alloy)
    tube([s*.182,.32,.48],[s*.182,.32,.515],.057,steel)
    tube([s*.182,.32,.514],[s*.182,.32,.52],.039,glass)
    for (const z of [-.34,0,.34]) {
      tube([s*.27,.29,z*.45],[s*.4,wheelRadius,z],.029,steel)
    }
  }
  box(0,.57,.18,.5,.16,.14,white)
  flag(parts,0,.57,.26,.72)
  tube([.22,.49,.31],[.22,.78,.31],.012,alloy)
}

export function arrayPanel({ box, tube }) {
  box(0,.42,0,.95,.84,.044,alloy)
  box(0,.42,.024,.91,.8,.016,cell)
  for(let i=-3;i<=3;i++) box(i*.115,.42,.035,.009,.8,.009,steel)
  for(let i=1;i<7;i++) box(0,i*.12,.035,.91,.009,.009,steel)
  box(0,.42,-.025,.9,.79,.01,dark)
  for (const side of signs) {
    tube([0,.025,-.04],[side*.435,.785,-.04],.014,steel)
    box(side*.34,.07,-.04,.12,.08,.04,foil)
  }
  box(0,.41,-.055,.38,.23,.022,steel)
  tricolor.forEach((color,i) => box(0,.41+(1-i)*.067,-.07,.31,.067,.01,color))
  tube([0,.41,-.077],[0,.41,-.08],.029,cell,.029,12)
}

export function wheel({ tube }) {
  tube([-.065,0,0],[.065,0,0],wheelRadius,dark,wheelRadius,16)
  for(const side of signs) {
    tube([side*.064,0,0],[side*.071,0,0],.094,steel,.094,16)
    tube([side*.071,0,0],[side*.078,0,0],.05,alloy)
    for (let i=0;i<8;i++) {
      const y=.071*Math.sin(i*Math.PI/4), z=.071*Math.cos(i*Math.PI/4)
      tube([side*.071,y,z],[side*.073,y,z],.016,dark,.016,6)
    }
  }
  for(let i=0;i<12;i++){
    const y=.128*Math.sin(i*Math.PI/6), z=.128*Math.cos(i*Math.PI/6)
    tube([-.065,y,z],[.065,y,z],.009,steel,.009,4)
  }
}
