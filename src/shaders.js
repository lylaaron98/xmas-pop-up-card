export const skyVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }`
export const skyFrag = `
varying vec2 vUv;
uniform vec3 uSky[4]; uniform vec2 uRes; uniform vec2 uShift; uniform float uTime, uDay; uniform sampler2D uPaint[3]; uniform sampler2D uLamps[3];
float blob(vec2 p, vec2 c, float r){ return exp(-dot(p-c, p-c)/(r*r)); }
vec3 over(vec3 c, vec4 t, vec4 g, vec3 tint){
  float tw = (.88+.12*sin(uTime*2.2 + vUv.x*17. + vUv.y*11.)) * mix(1., .16, uDay);
  c = c*(1.-t.a) + t.rgb*tint;
  return c*(1.-g.a*tw) + g.rgb*tw;
}
void main(){
  float aspect = uRes.x/uRes.y;
  vec2 p = (vUv-.5)*vec2(aspect, 1.);
  vec2 moon = vec2(min(aspect*.5-.13, .5), min(.5-.13, .34)) + uShift;
  vec2 sun = moon - vec2(0., 1.2*(1.-uDay));
  moon.y += .55*uDay;
  vec2 light = mix(moon, sun, uDay);
  vec3 c = mix(uSky[0], uSky[1], smoothstep(.15, 1.05, length(p*vec2(.8, 1.))));
  c = mix(c, uSky[3], .8*blob(p, light+vec2(.17, -.16), .36));
  c = mix(c, uSky[2], .75*blob(p, light-vec2(.03, .01), .2) + .5*(1.-uDay)*blob(p, vec2(.38*min(aspect,1.4), -.06+.02*sin(uTime*.3)), .2));
  // Northern lights
  float w1 = .27 + .05*sin(p.x*3.1 + uTime*.16) + .025*sin(p.x*7.3 - uTime*.23);
  float w2 = .36 + .04*sin(p.x*2.3 - uTime*.12 + 2.) + .02*sin(p.x*9. + uTime*.2);
  float rays = .65 + .35*sin(p.x*38. + 6.*sin(p.x*4. + uTime*.2));
  float a1 = smoothstep(-.03, .03, p.y-w1)*exp(-max(p.y-w1, 0.)*9.);
  float a2 = smoothstep(-.03, .03, p.y-w2)*exp(-max(p.y-w2, 0.)*11.);
  c += (1.-uDay)*rays*(vec3(.12,.62,.42)*a1*.5 + vec3(.42,.25,.7)*a2*.42)*(.6+.4*sin(p.x*1.7+uTime*.1));
  float s = sin(p.x*72.);
  c += .016*smoothstep(-.12, .12, s) - .008;
  float r = .062*clamp(aspect*1.4, .62, 1.);
  float d = length(p-moon)-r, cut = length(p-moon-vec2(-.34, .42)*r)-r*.98;
  float px = 1.5/uRes.y;
  float cres = smoothstep(px, -px, max(d, -cut));
  c += vec3(.5,1.,1.)*.22*exp(-max(max(d, -cut), 0.)*26.);
  c = mix(c, vec3(.96,1.,1.), cres);
  float sd = length(p-sun)-r*.95;
  c += vec3(1.,.72,.4)*.3*uDay*exp(-max(sd, 0.)*16.);
  c = mix(c, vec3(1.,.95,.76), smoothstep(px, -px, sd));
  vec3 night = mix(vec3(.5,.62,.9), uSky[0]*1.3+.16, .42);
  vec3 tint = mix(night, vec3(1.), uDay);
  c = over(c, texture2D(uPaint[0], vUv-uShift*.6), texture2D(uLamps[0], vUv-uShift*.6), mix(tint, c, .35));
  c = over(c, texture2D(uPaint[1], vUv-uShift*1.4), texture2D(uLamps[1], vUv-uShift*1.4), tint);
  c = over(c, texture2D(uPaint[2], vUv-uShift*2.6), texture2D(uLamps[2], vUv-uShift*2.6), tint*mix(.92, 1., uDay));
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453)-.5)/160.;
  gl_FragColor = vec4(c, 1.);
}`

export const cardVert = `varying vec2 vP; varying vec2 vUv; void main(){ vP = position.xz; vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`
export const cardFrag = `
varying vec2 vP; varying vec2 vUv;
uniform vec3 uA, uB; uniform float uLit, uShade, uKind, uReveal, uHasMap; uniform sampler2D uMap;
void main(){
  vec2 q = abs(vP) - vec2(2., 3.2) + .24;
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .24;
  float w = fwidth(d);
  float a = 1.-smoothstep(-w, w*.4, d);
  if (a < .01) discard;
  if (uKind > 1.5) { gl_FragColor = vec4(uB*.38, a); return; }
  vec2 p = vP;
  vec3 c = mix(uA, uB, smoothstep(-2.6, 2.8, p.y + p.x*.35));
  if (uKind > .5) c = mix(uB*1.04, uA*1.04, smoothstep(-3.2, 0., p.y + p.x*.3));
  c = mix(c, vec3(1.,.74,.66), uLit*.62*exp(-dot(p*vec2(.75,.8), p*vec2(.75,.8))));
  c = mix(c, vec3(.88,.78,.95), uLit*.25*exp(-dot(p-vec2(1.5,-1.), p-vec2(1.5,-1.))*.5));
  if (uKind < .5) c *= p.y > 0. ? 1.-.13*exp(-p.y*2.2) : 1.+.03*exp(p.y*3.);
  float s = (p.x+2.)/1.3 + p.y + 3.2;
  float e = fwidth(s);
  float line = smoothstep(.035+e, .035, abs(s-1.02)) + smoothstep(.012+e, .012, abs(s-.92)) + .8*smoothstep(.05+e, .05, abs(s-.72));
  c += line*.16;
  c += .22*smoothstep(-.05, -.0, d);
  if (uHasMap > .5) {
    vec4 t = texture2D(uMap, vUv);
    float wipe = smoothstep(0., .16, uReveal*1.3 - (1.-vUv.y) - .06*(vUv.x-.5));
    c = mix(c, t.rgb, t.a*wipe);
    c += vec3(1.,.8,.5)*t.a*.5*wipe*(1.-wipe)*4.*step(uKind, .5);
  }
  gl_FragColor = vec4(c*uShade, a*.96);
}`

export const paperVert = `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`
export const paperFrag = `
varying vec3 vP; uniform vec3 uPaper; uniform float uH, uLit, uShade, uWarm;
void main(){
  float k = clamp(vP.y/uH, 0., 1.);
  vec3 c = mix(uPaper, vec3(.99,.99,1.), smoothstep(.0, .85, k)*.85+.1);
  c = mix(c, vec3(1.,.87,.83), uWarm*uLit*.75*(1.-smoothstep(.25, .85, k)));
  c = mix(c, vec3(1.,.95,.78), uWarm*uLit*smoothstep(.78, 1., k));
  c *= uShade - .05*abs(vP.x);
  gl_FragColor = vec4(c, 1.);
}`
export const shadowFrag = `
varying vec3 vP; uniform float uH, uAlpha;
void main(){ gl_FragColor = vec4(.2,.18,.38, uAlpha*(1.-smoothstep(0., uH*1.05, vP.y))); }`

export const ribbonVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`
export const ribbonFrag = `
varying vec2 vUv; uniform float uDraw, uTime, uAlpha;
void main(){
  float head = uDraw*1.05 - vUv.x;
  if (head < 0.) discard;
  float pulse = pow(.5+.5*sin(vUv.x*44. - uTime*2.4), 6.);
  float tip = exp(-head*30.)*(1.-smoothstep(.97, 1., uDraw));
  gl_FragColor = vec4(mix(vec3(1.,.86,.55), vec3(1.), pulse*.6+tip), uAlpha*(.5+.7*pulse+2.*tip));
}`

export const dotFrag = `
varying float vA; varying vec3 vC;
void main(){ float r = length(gl_PointCoord-.5)*2.; float a = smoothstep(1., .35, r); gl_FragColor = vec4(vC, a*vA); }`
export const sparkFrag = `
varying float vA; varying vec3 vC;
void main(){
  vec2 q = abs(gl_PointCoord-.5)*2.; float r = length(q);
  float a = pow(max(1.-r, 0.), 2.6)*1.3 + .9*pow(max(1.-(q.x+q.y+14.*q.x*q.y), 0.), 2.);
  gl_FragColor = vec4(vC, a*vA);
}`
export const snowVert = `
attribute vec4 aSeed; uniform float uTime, uPx; varying float vA; varying vec3 vC;
void main(){
  float fall = fract(aSeed.y - uTime*(.018+.022*aSeed.w));
  vec3 p = vec3((aSeed.x-.5)*15., fall*10.-3.6, (aSeed.z-.5)*15.);
  p.x += .35*sin(uTime*.5+aSeed.w*40.); p.z += .3*cos(uTime*.37+aSeed.x*50.);
  vA = smoothstep(0., .12, fall)*smoothstep(1., .85, fall)*(.45+.55*aSeed.w); vC = vec3(1.);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_PointSize = uPx*(.035+.06*aSeed.w*aSeed.w);
}`
export const lightsVert = `
attribute float aK; uniform float uDraw, uTime, uPx; varying float vA; varying vec3 vC;
void main(){
  float tw = .5+.5*sin(uTime*2.6+aK*173.);
  vA = step(aK, uDraw)*(.2+.5*tw); vC = mix(vec3(1.,.8,.45), vec3(1.), tw*.6);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
  gl_PointSize = uPx*(.13+.12*tw);
}`
export const emberVert = `
attribute vec4 aSeed; uniform float uTime, uPx, uLit; varying float vA; varying vec3 vC;
void main(){
  float k = fract(aSeed.y+uTime*(.09+.1*aSeed.w)); float a = aSeed.x*6.283+uTime*.35;
  vec3 p = vec3(cos(a), 0., sin(a))*(.15+.75*aSeed.z*sqrt(k)); p.y = (k-.35)*1.3;
  vA = .8*uLit*sin(k*3.1416)*(.5+.5*sin(uTime*5.+aSeed.w*60.)); vC = vec3(1.,.9,.66);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_PointSize = uPx*(.07+.13*aSeed.w);
}`
export const trailVert = `
attribute float aK; attribute vec4 aSeed; uniform float uTime, uPx, uShow; varying float vA; varying vec3 vC;
void main(){
  vA = uShow*pow(1.-aK, 1.4)*(.45+.55*sin(uTime*9.+aSeed.w*60.)); vC = mix(vec3(1.,.95,.75), vec3(1.,.7,.4), aK);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
  gl_PointSize = uPx*(.08+.17*aSeed.w*(1.-aK*.5));
}`
export const burstVert = `
attribute vec4 aSeed; uniform float uAge, uPx, uSize; varying float vA; varying vec3 vC;
void main(){
  float a = aSeed.x*6.283, y = aSeed.y*1.7-.5, life = 1.3+1.3*aSeed.w;
  vec3 v = vec3(cos(a), y, sin(a))*(.6+1.5*aSeed.z)*uSize;
  float k = 1.-exp(-uAge*2.4);
  vec3 p = v*k; p.y -= .3*uAge*uAge*uSize;
  vA = smoothstep(life, life*.35, uAge)*step(0.0001, uAge);
  vC = aSeed.w > .6 ? vec3(1.) : aSeed.w > .25 ? vec3(1.,.84,.5) : vec3(1.,.55,.6);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_PointSize = uPx*(.08+.16*aSeed.w);
}`
