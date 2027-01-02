import { startZ, stride } from './route'

export const vertex = `
  attribute vec3 position, normal, tint;
  uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
  varying vec3 p, n, color, local;
  void main(){
    local = position;
    p = (modelMatrix * vec4(position,1.)).xyz;
    n = mat3(modelMatrix)*normal;
    color = tint;
    gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
  }
`

export const fragment = `
  precision highp float;
  varying vec3 p, n, color, local;
  uniform vec3 cameraPosition;
  uniform vec3 projector;
  uniform bool shadowPass;
  float grain(vec3 v) {
    vec3 q = fract(v*.1031);
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  void main(){
    if(shadowPass){gl_FragColor=vec4(1.);return;}
    vec3 eye = normalize(cameraPosition-p);
    vec3 N = normalize(n);
    if(dot(N,eye)<0.) N=-N;
    vec3 L = normalize(vec3(-.86,.74,.37));
    float foil = step(.69,color.r)*step(color.b,.25);
    float rim = pow(1.-clamp(dot(N,eye),0.,1.),3.);
    vec3 reflected = reflect(-eye,N);
    // Wrinkled thermal insulation reflects the sun in narrow broken bands.
    if (foil>.5) {
      vec3 q=local*63.;
      vec3 creases=sin(q.yzx+sin(q.zxy*1.47)*2.+q*.67+sin(q*.42)*3.);
      N=normalize(N+.19*creases+.33*(grain(floor(q*1.6))-.5));
    }
    float sun = max(0.,dot(N,L));
    float gloss = pow(max(0.,dot(normalize(eye+L),N)),48.);
    float lunarBounce = smoothstep(-.05,.2,-reflected.y);
    vec3 light = vec3(.17,.185,.215)+vec3(.91,.9,.87)*sun;
    vec3 rgb = color*(light+.13*lunarBounce);
    if (color.b>.11 && color.b<.13 && color.r<.04) {
      vec2 uv=vec2(abs(local.x)>1.?local.z:local.x,local.y);
      float cell=grain(vec3(floor(uv*6.5),1.));
      rgb*=.65+cell*.55;
      rgb+=vec3(.085,.11,.17)*(.25+lunarBounce+rim);
    }
    rgb += gloss*mix(vec3(.37),vec3(.94,.76,.35),foil) + vec3(.13,.16,.21)*rim;
    if (color.r<.05 && color.b>.5) rgb+=vec3(.18,.39,.56)*gloss;
    rgb *= 1.-.78*step(.85,local.y)*step(local.y,2.15)*step(abs(local.x),.62)*step(local.z,.97);
    vec3 beam = vec3(projector.x,1.9,projector.z)-p;
    float spill=projector.y*max(0.,dot(normalize(beam),N))/(1.+.13*dot(beam,beam));
    rgb += vec3(.13,.49,.76)*spill*(.34+color);
    if (color.b>.99 && color.r<.2) rgb+=color;
    gl_FragColor=vec4(rgb,1.);
  }
`

export const groundFragment = `
  precision highp float;
  varying vec3 p, n, color, local;
  uniform float altitude, roverZ, roverX, power;
  uniform vec3 projector;
  uniform sampler2D shadowMap;
  uniform mat4 sunMatrix;
  float grain(vec2 st){
    vec3 v=fract(st.xyx*vec3(.1031,.103,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  float rock(vec2 uv) {
    vec2 i=floor(uv),f=fract(uv);
    f=f*f*(3.-2.*f);
    return mix(mix(grain(i),grain(i+vec2(1.,0.)),f.x),
      mix(grain(i+vec2(0.,1.)),grain(i+1.),f.x),f.y);
  }
  void main(){
    vec3 N=normalize(n);
    if(N.y<0.) N=-N;
    vec2 uv=p.xz;
    float albedo=.52+.31*rock(uv*.84)+.22*rock(uv*5.)+.24*rock(uv*34.)+.16*grain(floor(uv*172.));
    float sun=max(0.,dot(N,normalize(vec3(-.86,.74,.37))));
    vec3 rgb=color*albedo*(vec3(.16,.21,.31)+sun*vec3(.94,.91,.88));
    vec2 coord=(sunMatrix*vec4(p,1.)).xy*.5+.5;
    float shade=0.;
    if(altitude<7. && max(abs(coord.x-.5),abs(coord.y-.5))<.49){
      vec2 d=vec2(.0008+altitude*.00052,0.);
      shade=.25*(texture2D(shadowMap,coord+d).r+texture2D(shadowMap,coord-d).r+
                 texture2D(shadowMap,coord+d.yx).r+texture2D(shadowMap,coord-d.yx).r);
    }
    float contact=exp(-dot(uv,uv)*.46-altitude*2.);
    vec2 rover=uv-vec2(roverX+.13,roverZ-.08);
    float s=(uv.y-${startZ})/${stride}.0;
    float turn=s*3.141593;
    float entry=smoothstep(0.,1.,s);
    float offset=-3.1*cos(turn)*entry;
    float slope=3.1*(3.141593*sin(turn)*entry-cos(turn)*6.*max(0.,s*(1.-s)))/${stride}.0;
    float across=abs(uv.x-offset)*inversesqrt(1.+slope*slope);
    float track=smoothstep(2.36,2.5,uv.y)*step(uv.y,roverZ)*(1.-smoothstep(.044,.08,abs(across-.39)));
    rgb*=1.-.34*track*(.6+.4*sin(uv.y*90.));
    rgb*=1.-.78*max(shade*(1.-smoothstep(4.,7.,altitude)),contact*.7);
    rgb*=1.-.75*exp(-dot(rover,rover)*3.)*step(2.,roverZ);
    rgb+=vec3(1.,.55,.27)*power*exp(-dot(uv,uv)*.45-altitude*.88);
    vec2 pad = uv-projector.xz;
    rgb += vec3(.02,.37,.63)*projector.y*exp(-dot(pad,pad)*.91);
    gl_FragColor=vec4(mix(rgb,vec3(.27,.28,.31),smoothstep(8.,36.,length(uv))*.38),1.);
  }
`

export const exhaustFragment = `
  precision highp float;
  varying vec3 local;
  uniform float power;
  void main(){
    float heat = smoothstep(-1.,.02,local.y);
    gl_FragColor=vec4(mix(vec3(.51,.42,1.),vec3(1.,.85,.54),heat),heat*power*.7);
  }
`
