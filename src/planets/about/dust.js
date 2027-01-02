import { Geometry, Mesh, Program } from 'ogl'
import { randomSequence } from './terrain'

// One tetrahedron per grain. Run the ballistic motion on the GPU so a
// complete plume costs one draw with no per-frame geometry uploads.
export function dustCloud(gl, clock, count) {
  const random = randomSequence(), coords = [], launch = []
  const corners = [[0,1,0],[-1,-.5,.6],[1,-.5,.6],[0,-.5,-1]]
  for (let i=0;i<count;i++) {
    const angle=random()*Math.PI*2, speed=1.4+random()*4.7
    const data=[Math.sin(angle)*speed, .28+random()*1.07, Math.cos(angle)*speed, random()*1.22]
    // Mix fine, low ejecta with a few brighter chunks of regolith.
    const fine=i%3===0
    const size=fine ? .055+random()*.078 : .004+random()**3*.016
    if (fine) data[1]*=.72
    for (const k of [0,1,2,0,2,3,0,3,1,1,3,2]) {
      for (const c of corners[k]) coords.push(c*size)
      launch.push(...data)
    }
  }
  return new Mesh(gl,{
    frustumCulled:false,
    geometry:new Geometry(gl,{
      position:{size:3,data:new Float32Array(coords)},
      launch:{size:4,data:new Float32Array(launch)},
    }),
    program:new Program(gl,{
      uniforms:{clock,rolling:{value:0}}, transparent:true, depthWrite:false, cullFace:null,
      vertex:`
        attribute vec3 position;
        attribute vec4 launch;
        uniform mat4 modelViewMatrix, projectionMatrix;
        uniform float clock, rolling;
        varying float opacity;
        void main(){
          if(abs(rolling)>.001){
            float age=fract(clock*1.8+launch.w);
            vec3 trail=vec3(sign(launch.x)*.39+launch.x*.055*age,
                            .025+launch.y*.52*age*(1.-age),
                            -sign(rolling)*(.34+(.65+abs(launch.z)*.17)*age));
            opacity=abs(rolling)*.22*(1.-age)*mix(1.,.2,step(.04,length(position)));
            gl_Position=projectionMatrix*modelViewMatrix*vec4(trail+position*.53,1.);
            return;
          }
          float age=max(0.,clock-launch.w);
          vec3 p=launch.xyz*age;
          p.xz+=normalize(launch.xz)*.66;
          p.y+=.035-.81*age*age;
          float density=mix(.45,.045,step(.04,length(position)));
          opacity=smoothstep(0.,.09,age)*(1.-smoothstep(.32,1.42,age))*density;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p+position*(1.+age),1.);
        }`,
      fragment:`precision mediump float;
        varying float opacity;
        void main(){gl_FragColor=vec4(.83,.82,.78,opacity);}`,
    }),
  })
}
