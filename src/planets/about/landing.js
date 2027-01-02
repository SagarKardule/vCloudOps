import { Camera, Mesh, Program, RenderTarget, Transform, Vec3 } from 'ogl'
import { assembly, vikram, ramp, pragyan, wheel, arrayPanel, deck, hinge, wheelRadius, rampLength } from './models'
import { terrain } from './terrain'
import { dustCloud } from './dust'
import { vertex, fragment, groundFragment, exhaustFragment } from './shaders'

import { ease, sites, startZ, travel } from './route'
import { projectorPads, projection } from './projectors'
import { lunarSound } from './sound'

const mix = (a,b,t) => a + (b-a)*t

const rampRun = Math.sqrt(rampLength ** 2 - deck ** 2)
const floorAt = z => deck * Math.max(0, Math.min(1, 1 - (z - hinge) / rampRun))

// Use the hub's ray-sphere Moon for the orbit, then push its limb down
// behind the actual landing site as the camera follows Vikram.
export function lunarOrbit(placement, zoom, width, height) {
  const frame = ease(zoom, 0, .19)
  const dive = ease(zoom, .16, .45)
  const radius = placement.radius * (1 - frame) + frame * Math.min(width,height)*.31 + width*1.7*dive*dive
  // Track the limb itself as it flattens. The distant ridge rises through
  // this same horizon instead of replacing a full-screen globe.
  const horizon = -.14 + .62*Math.min(width/height,1) - .83*ease(zoom,.21,.39)
  // Incline the orbital plane relative to the viewer. Its depth determines
  // both the apparent size of the vehicle and which side of the Moon it's on.
  const angle = -1.42 + zoom * 9.5
  const x = Math.cos(angle)
  const y = Math.sin(angle) * Math.sin(.42)
  const depth = Math.sin(angle) * Math.cos(.42)
  return {
    ...placement, radius,
    orbitX: x*Math.cos(.38) - y*Math.sin(.38),
    orbitY: x*Math.sin(.38) + y*Math.cos(.38),
    orbitZ: depth,
    cx: placement.cx*(1-frame) - .23*frame*(1-dive),
    cy: placement.cy*(1-frame) + frame*(horizon - 2*radius/height),
    intensity: placement.intensity*(1-.94*dive),
    opacity: 1 - ease(zoom,.365,.46),
  }
}

export function createLanding(gl, mobile) {
  const camera = new Camera(gl,{ fov:36, near:.1, far:1000 })
  const scene = new Transform()
  const geometries = new Set()
  const altitude={value:0}, roverZ={value:0}, roverX={value:0}, power={value:0}, clock={value:0}
  const time = {value:0}
  const projector = {value:new Vec3(0,0,0)}
  const anchor = new Vec3()
  // Orthographic silhouette from the sun. Only the vehicle casts onto
  // the ground, so this pass needs neither a depth texture nor a CPU copy.
  const size = mobile ? 384 : 640
  const shadow = new RenderTarget(gl,{width:size,height:size,depth:false})
  const sun = new Camera(gl,{left:-6,right:6,top:6,bottom:-6,near:.1,far:40})
  sun.position.set(-8.6,7.4,4.7)
  sun.lookAt([0,0,1])
  const shadowPass = {value:false}
  const metal = new Program(gl,{vertex,fragment,cullFace:null,uniforms:{shadowPass,projector}})
  const soil = new Program(gl,{vertex,fragment:groundFragment,cullFace:null,uniforms:{
    altitude,roverZ,roverX,power,projector,shadowMap:{value:shadow.texture},sunMatrix:{value:sun.projectionViewMatrix},
  }})
  const flame = new Program(gl,{
    vertex,fragment:exhaustFragment,cullFace:null,transparent:true,depthWrite:false,uniforms:{power},
  })
  function part(parent, geometry, program=metal) {
    geometries.add(geometry)
    const mesh = new Mesh(gl,{geometry, program, frustumCulled:false})
    mesh.setParent(parent)
    return mesh
  }
  const ground = part(scene,terrain(gl),soil)
  const pads = part(ground,projectorPads(gl))
  const beam = projection(gl,roverZ,time)
  for (const {x,z} of sites) part(pads,beam.geometry,beam.program).position.set(x,0,z)
  const hull = part(scene,assembly(gl,vikram))
  const door = part(hull,assembly(gl,ramp))
  door.position.set(0,deck,hinge)
  const chassis = new Transform()
  chassis.setParent(hull)
  const rover = part(chassis,assembly(gl,pragyan))
  const solar = part(rover,assembly(gl,arrayPanel))
  solar.position.set(0,.51,-.42)
  const wheels = []
  const tyre = assembly(gl,wheel)
  for (const x of [-.39,.39]) for (const z of [-.34,0,.34]) {
    const mesh = part(chassis,tyre)
    wheels.push({mesh,x,z})
  }
  const jets = part(hull,assembly(gl,({tube})=>{
    for (const x of [-.7,.7]) for(const z of [-.7,.7])
      tube([x,0,z],[x,-1,z],.105,[1,1,1],.21,12,false)
  }),flame)
  jets.position.y = .35
  const grainCount = mobile ? 1600 : 3400
  const dust = dustCloud(gl,clock,grainCount)
  dust.setParent(scene)
  geometries.add(dust.geometry)

  let parkedShadow = false
  let shadowZ = -1
  let lastDistance = 0
  let lastTime = 0
  function draw(flight, placement, width, height) {
    const leaving = flight.phase === 'TAKEOFF'
    const zoom = flight.zoom
    const t = leaving ? 1 : zoom
    const aspect = width/height
    const portrait = aspect <= 1
    const follow = ease(t,.145,.305)
    const down = ease(t,.27,.612)
    const drive = ease(t,.742,.957)
    const settle = ease(t,.805,1)
    const tour = flight.tour
    const progress = t === 1 && tour ? tour.progress : 0
    const pose = travel(progress)
    const chase = ease(progress,0,.7)
    const site = sites[Math.round(progress)-1]
    const align = site ? 1-ease(Math.abs(progress-Math.round(progress)),.145,.49) : 0
    const side = (site?.side ?? 0)*align
    const z = .416+3.58*drive+pose.z-startZ
    const x = pose.x
    projector.value.set(site?.x ?? 0,align,site?.z ?? 0)
    const orbitDistance = 1 - .21*placement.orbitZ*(1-follow)
    const orbitalRadius = 1.45 * Math.min(placement.radius,.32*Math.min(width,height)) / orbitDistance
    const orbitX = placement.cx + 2*orbitalRadius*placement.orbitX/width
    const orbitY = placement.cy + 2*orbitalRadius*placement.orbitY/height
    const screenX = (1-follow)*orbitX - (portrait ? .31 : .51)*settle - .09*drive*(1-settle)
    const screenY = (1-follow)*orbitY + .07*follow - (portrait ? .32 : .13)*settle
    altitude.value = 12*(1-down) + 24*(1-ease(t,.215,.4))
    hull.position.y = altitude.value
    hull.rotation.set(.27*(1-follow),.42*(1-down),-.77*(1-down))
    // Track the vehicle from orbit to a low three-quarter surface view.
    const yaw = -.32 - .47*ease(t,.23,.72) - .14*drive
    const pitch = -.09 + .265*ease(t,.36,.74) - .035*drive
    // Ease projected size, not model scale. The camera catches up with
    // the distant lander and matches its speed on final approach.
    const distance = (1/(.0065 + .0935*ease(t,.055,.435)) - 2*ease(t,.43,.72) + 2.4*settle)
      * orbitDistance * Math.max(1, (portrait ? 1.03+.2*drive : 1.35)/aspect)
    const aim = [0,altitude.value+1.34,1.36*drive*(1-settle)]
    // Swing behind the rover while it clears the ramp, then follow the
    // tangent of the route. Ease sideways to frame the projector on arrival.
    const bearing = pose.yaw*.68 + side*(portrait ? .38 : -.24 - .12*ease(aspect,1.78,2.25))
    const azimuth = mix(yaw,-Math.PI+ bearing,chase)
    const elevation = mix(pitch-.055*settle, portrait ? .123 : .112,chase)
    const range = mix(distance, (portrait ? 8.9 : 6.3)+.42*align,chase)
    const center = ease(progress,0,portrait ? .435 : .6)
    aim[0] = x*center
    aim[1] = mix(aim[1],.6,chase)
    aim[2] = mix(aim[2],z,center)
    if (tour) tour.skyYaw = (azimuth-yaw)*.105
    camera.position.set(aim[0]+range*Math.sin(azimuth)*Math.cos(elevation),
      aim[1]+range*Math.sin(elevation), aim[2]+range*Math.cos(azimuth)*Math.cos(elevation))
    camera.lookAt(aim)
    camera.perspective({aspect})
    const offset = portrait ? .27 : .24 - .08*ease(aspect,1.78,2.25)
    camera.projectionMatrix[8] = -mix(screenX,side*offset,chase)
    camera.projectionMatrix[9] = mix(-screenY,portrait ? .44 : .37,chase) + (leaving ? 3.5*(1-ease(zoom,.48,1)) : 0)
    ground.visible = t > .275
    time.value = flight.reduced ? 0 : performance.now()*.001
    power.value = ease(t,.232,.36)*(1-ease(t,.596,.62))
    jets.visible = power.value > .001
    jets.scale.y = Math.min(.34+altitude.value,1.6+.12*Math.sin(t*630))*power.value
    clock.value = (t-.495)*flight.world.approachSeconds
    dust.visible = clock.value > 0 && clock.value < 2.75
    // Reuse a small subset of the landing plume behind the moving wheels.
    const speed = (pose.distance-lastDistance)/Math.max(.008,time.value-lastTime)
    const rolling = progress && !flight.reduced && !leaving ? Math.max(-1,Math.min(1,speed*.16)) : 0
    dust.program.uniforms.rolling.value = rolling
    lastDistance = pose.distance
    lastTime = time.value
    if (Math.abs(rolling)>.001) {
      dust.visible = true
      clock.value = time.value
      dust.position.set(x,0,z)
      dust.rotation.y = pose.yaw
      dust.geometry.setDrawRange(0, 12*(mobile ? 96 : 182))
    } else if (dust.visible) {
      dust.position.set(0,0,0)
      dust.rotation.y = 0
      dust.geometry.setDrawRange(0,12*grainCount)
    }

    const open = ease(t,.636,.748)
    door.rotation.x = -Math.PI/2 + open*(Math.PI/2+Math.asin(deck/rampLength))
    rover.visible = open > 0
    roverZ.value = z
    roverX.value = x
    chassis.position.set(x,0,z)
    chassis.rotation.y = pose.yaw
    const back = floorAt(z-.34), front = floorAt(z+.34)
    rover.position.set(0,(front+back)*.5,0)
    rover.rotation.x = Math.atan2(back-front,.68)
    solar.rotation.x = 1.32*(1-ease(drive,.55,.95)) - .16 - .46*chase
    for (const wheel of wheels) {
      wheel.mesh.visible = rover.visible
      if (!rover.visible) continue
      const axle = z + wheel.z
      wheel.mesh.position.set(wheel.x,floorAt(axle)+wheelRadius,wheel.z)
      const roll = .416 + 3.58*drive + pose.distance - pose.yaw*wheel.x
      wheel.mesh.rotation.x = (roll+(deck-floorAt(axle))*(rampLength-rampRun)/deck)/wheelRadius
    }
    if (ground.visible && altitude.value < 7 && (!parkedShadow || t < .96 || z !== shadowZ)) {
      const track = ease(z,4,8)
      const tx = x*track, tz = mix(1,z,track)
      sun.position.set(tx-8.6,7.4,tz+3.7)
      sun.lookAt([tx,0,tz])
      shadowZ = z
      shadowPass.value = true
      jets.visible = false
      gl.renderer.render({scene:hull,camera:sun,target:shadow,clear:true})
      gl.renderer.bindFramebuffer()
      jets.visible = power.value > .001
      shadowPass.value = false
      parkedShadow = t >= .96
    }
    gl.renderer.setDepthMask(true)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.renderer.render({scene,camera,clear:false})
    lunarSound.update(flight, power.value, altitude.value, open, drive)
    if (site && align && tour) {
      anchor.set(site.x,.22,site.z)
      camera.project(anchor)
      tour.project(.5+.5*anchor.x,.5-.5*anchor.y)
    }
  }

  return {
    draw,
    dispose() {
      lunarSound.stop()
      geometries.forEach(geometry => geometry.remove())
      gl.deleteTexture(shadow.texture.texture)
      gl.deleteFramebuffer(shadow.buffer)
      for(const program of [metal,soil,flame,dust.program,beam.program]) program.remove()
    },
  }
}
