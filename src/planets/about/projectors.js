import { sites } from './route'
import { assembly } from './models'
import { vertex } from './shaders'
import { Program } from 'ogl'

export function projectorPads(gl) {
  return assembly(gl, ({ tube, box }) => {
    for (const {x,z} of sites) {
      const cylinder = (a,b,r,top,color) => tube([x,a,z],[x,b,z],r,color,top,32)
      cylinder(-.04,.09,.72,.68,[.13,.16,.2])
      cylinder(.09,.14,.67,.65,[.58,.65,.71])
      cylinder(.14,.19,.58,.49,[.08,.11,.14])
      cylinder(.19,.21,.36,.36,[.32,.52,.72])
      for (const side of [-1,1]) {
        box(x+.69*side,.13,z,.13,.26,.26,[.28,.32,.36])
        box(x+.69*side,.28,z,.09,.04,.21,[.93,.55,.11])
      }
    }
  })
}

// The same emitter mesh is used for distant guide lights and the near projection.
export function projection(gl, roverZ, time) {
  const geometry = assembly(gl, ({tube}) => {
    tube([0,.21,0], [0,1.85,0], .19, [0,0,0], 1.48, 40, false)
    tube([0,.14,0], [0,.17,0], .625, [1,0,0], .625, 40, false)
    tube([0,.21,0], [0,.22,0], .33, [1,0,0], .33, 36)
    tube([0,.22,0], [0,1.85,0], .013, [0,1,0], .006, 6)
  })
  const program = new Program(gl, {
    vertex, uniforms: { roverZ, time }, transparent:true, depthWrite:false, cullFace:null,
    fragment: `
      precision highp float;
      varying vec3 p, local, color;
      uniform float time, roverZ;
      void main(){
        float nearPad = 1.-smoothstep(.3,2.8,abs(p.z-local.z-roverZ-2.85));
        float h = clamp((local.y-.2)/1.65,0.,1.);
        float pulse = .5+.5*sin(11.*local.y-3.*time);
        vec3 tint = mix(vec3(.19,.79,1.),vec3(.55,.43,1.),h*.75);
        float alpha = (.07+nearPad*.37)*pow(1.-h,1.6)*(.65+.35*pulse);
        if(color.r>.5) alpha=.85;
        if(color.g>.5) alpha=(1.-h)*(.65+.35*pulse);
        gl_FragColor=vec4(tint,alpha);
      }
    `,
  })
  program.setBlendFunc(gl.SRC_ALPHA, gl.ONE)
  return { program, geometry }
}
