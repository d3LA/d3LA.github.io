// The programs that run on the graphics card, in GLSL.
// The lighting is a studio: five soft light boxes around the rack and one key light with a shadow.

/** Places every corner on the screen and looks up the paint of its part. */
export const VERTEX_SHADER = `#version 300 es
precision highp float;
precision highp int;
layout(location = 0) in vec3 aP;
layout(location = 1) in vec4 aN;
layout(location = 2) in vec2 aT;
layout(location = 3) in vec4 aC;
layout(location = 4) in vec4 aM;
uniform mat4 uVP, uSM;
uniform vec3 uOff;
uniform vec3 uEye;
uniform float uBase, uTurn, uSwell;
uniform highp sampler2D uHi;
out vec3 vW, vN;
out vec2 vT;
out vec4 vC;
out vec4 vM;
out vec4 vS;
flat out vec4 vH;
out float vAO;
void main() {
  // Half a turn around the vertical axis when uTurn is -1.
  vec3 k = vec3(uTurn, 1., uTurn), n = aN.xyz*k;
  vec3 w = aP*k+uOff;
  if (uSwell > 0.)w += n*uSwell*distance(uEye, w);
  vW = w;
  vN = n;
  vAO = aN.w;
  vT = aT;
  vC = aC;
  float pe = floor(aM.w*255.+.5);
  float e = step(128., pe);
  float id = pe-e*128.;
  vM = vec4(aM.xyz, e);
  int i = int(uBase+id+.5);
  vH = texelFetch(uHi, ivec2(i&63, i>>6), 0);
  vS = uSM*vec4(w+n*.03, 1.);
  gl_Position = uVP*vec4(w, 1.);
}`

/** Colors every pixel: metal, plastic, see-through shells, the floor and the moving light. */
export const FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
in vec3 vW, vN;
in vec2 vT;
in vec4 vC;
in vec4 vM;
in vec4 vS;
flat in vec4 vH;
in float vAO;
uniform sampler2D uCol, uMat;
uniform sampler2DShadow uShadow;
uniform vec3 uEye, uKey, uBg, uGhostCol, uFx;
uniform float uGhost, uDim, uVis, uLy, uExpo, uTime, uMode, uDark;
uniform float uFoot, uHead, uMelt;
uniform vec2 uTx;
out vec4 o;
float sbox(vec3 d, vec3 a, vec3 u, vec2 s, float r) {
  float k = dot(d, a);
  if (k <= 0.)return 0.;
  vec3 w = cross(a, u);
  vec2 p = vec2(dot(d, u), dot(d, w))/k;
  float e = .04+r*1.5;
  vec2 q = smoothstep(s+e, s-e, abs(p));
  return q.x*q.y;
}
vec3 env(vec3 d, float r) {
  float c = cos(uLy), s = sin(uLy);
  d = vec3(c*d.x-s*d.z, d.y, s*d.x+c*d.z);
  vec3 g = mix(vec3(.075, .07, .065), vec3(.42, .43, .45), smoothstep(-.5-r, .8+r, d.y));
  g += vec3(1.25, 1.21, 1.15)*sbox(d, normalize(vec3(-.15, 1., -.45)), normalize(vec3(1., .15, 0.)), vec2(1.05, .7), r+.12);
  g += vec3(1.5, 1.45, 1.38)*sbox(d, normalize(vec3(-1., .2, .45)), vec3(0, 1, 0), vec2(1.4, .32), r);
  g += vec3(.95, 1., 1.1)*sbox(d, normalize(vec3(1., .15, -.75)), vec3(0, 1, 0), vec2(1.5, .4), r+.1);
  g += vec3(.6, .62, .68)*sbox(d, normalize(vec3(-1., .1, -.9)), vec3(0, 1, 0), vec2(1.5, .3), r+.1);
  g += vec3(1.0, .97, .92)*sbox(d, normalize(vec3(.15, .25, 1.)), vec3(1, 0, 0), vec2(1.1, .55), r+.25);
  return g;
}
float D(float nh, float a) {
  float a2 = a*a, k = nh*nh*(a2-1.)+1.;
  return a2/(3.14159*k*k);
}
float Vis(float nl, float nv, float a) {
  float k = a*.5;
  return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));
}
vec3 aces(vec3 x) {
  return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.);
}
float shadow() {
  vec3 p = vS.xyz/vS.w*.5+.5;
  if (any(lessThan(p, vec3(0.)))||any(greaterThan(p, vec3(1.))))return 1.;
  float s = 0.;
  float t = 1./2048.;
  for (int i = 0; i < 8; i++) {
    float a = float(i)*2.4+.7, r = sqrt(float(i)+.5)*.85;
    s += texture(uShadow, vec3(p.xy+vec2(cos(a), sin(a))*r*t, p.z-.0009));
  }
  return s/8.;
}
void main() {
  vec3 N = normalize(vN), E = normalize(uEye-vW);
  if (!gl_FrontFacing)N = -N;
  if (uMode>2.5) {
    // light that grows along a route, with pulses that leave a tail
    if (vC.r*.996109+vC.g*.003891 > uHead)discard;
    float f = fract(uTime*.5-vT.x);
    float p = max(exp(-f*6.), smoothstep(.96, 1., f));
    float rim = .7+.3*max(dot(N, E), 0.);
    vec3 c = uDark>.5 ? mix(uFx*.3, mix(uFx, vec3(1.), .5), p):mix(uFx, vec3(1.), p*.6);
    o = vec4(pow(c*rim, vec3(1./2.2)), uVis);
    return;
  }
  if (uMode>1.5) {
    // light paths
    float f = fract(vT.x-uTime*.5+vT.y);
    float p = smoothstep(.0, .05, f)*smoothstep(.34, .05, f);
    vec3 c = mix(uFx, vec3(1.), p*(uDark>.5 ? .75:.6));
    float rim = .72+.28*max(dot(N, E), 0.);
    o = vec4(pow(c*rim*(1.-.45*(1.-p)*uDark), vec3(1./2.2)), uVis);
    return;
  }
  if (uMode>.5) {
    // floor
    float d = length(vW.xz)/(12.6+uFoot);
    float s = shadow();
    vec3 f = mix(uBg*(uDark>.5 ? 1.55:.97), uBg, smoothstep(.15, 1., d));
    vec2 g = abs(fract(vW.xz/3.)-.5);
    float l = smoothstep(.492, .5, max(g.x, g.y))*(1.-smoothstep(.3, .95, d));
    f *= 1.+l*(uDark>.5 ? .5:-.07);
    f *= mix(uDark>.5 ? .45:.72, 1., s);
    float ct = 1.-.55*smoothstep(1.25, .55, max(1.+(abs(vW.x)-uFoot)/3.4, abs(vW.z)/5.4))*step(-1., vW.y);
    f *= ct;
    o = vec4(pow(f, vec3(1./2.2)), 1.);
    return;
  }
  vec3 alb = pow(vC.rgb, vec3(2.2));
  float me = vC.a, ro = vM.x, em = vM.y;
  if (vT.x>0.) {
    vec4 c = texture(uCol, vT);
    vec3 m = texture(uMat, vT).rgb;
    alb = c.rgb;
    me = m.r;
    ro = m.g;
    if (m.g<.02) {
      em = 1.;
      ro = .5;
    }
    vec3 T = abs(N.y)>.5 ? vec3(1, 0, 0):vec3(N.z, 0, -N.x), B = abs(N.y)>.5 ? vec3(0, 0, -N.y):vec3(0, 1, 0);
    float hx = texture(uMat, vT+vec2(uTx.x, 0)).b-texture(uMat, vT-vec2(uTx.x, 0)).b, hy = texture(uMat, vT-vec2(0, uTx.y)).b-texture(uMat, vT+vec2(0, uTx.y)).b;
    N = normalize(N-(T*hx+B*hy)*1.6);
  }
  float hs = vH.a;
  vec3 hc = pow(vH.rgb, vec3(2.2));
  if (uGhost>.5) {
    // see-through shell
    float f = pow(1.-abs(dot(N, E)), 2.5);
    float a = (vM.w>.5 ? .34:.018+.1*f)*(1.-uDim);
    vec3 c = uGhostCol;
    if (hs>.02) {
      c = mix(c, hc, hs);
      a = mix(a, vM.w>.5 ? .95:.3, hs);
    }
    o = vec4(pow(c, vec3(1./2.2)), a*uVis);
    return;
  }
  ro = clamp(ro, .07, 1.);
  float a = ro*ro;
  vec3 F0 = mix(vec3(.04), alb, me), df = alb*(1.-me);
  float nv = max(dot(N, E), .001);
  float sh = shadow(), ao = vAO;
  vec3 L = uKey, H = normalize(L+E);
  float nl = max(dot(N, L), 0.);
  vec3 F = F0+(1.-F0)*pow(1.-max(dot(H, E), 0.), 5.);
  vec3 c = (df/3.14159+F*D(max(dot(N, H), 0.), max(a, .03))*Vis(max(nl, .001), nv, a))*nl*sh*vec3(3.9, 3.75, 3.5);
  vec3 R = reflect(-E, N);
  vec4 k = ro*vec4(-1., -.0275, -.572, .022)+vec4(1., .0425, 1.04, -.04);
  float a4 = min(k.x*k.x, exp2(-9.28*nv))*k.x+k.y;
  vec2 ab = vec2(-1.04, 1.04)*a4+k.zw;
  float so = mix(.55, 1., sh)*ao;
  c += env(R, ro)*(F0*ab.x+ab.y)*so*1.15;
  float up = N.y*.5+.5;
  c += df*mix(vec3(.10, .095, .09), vec3(.62, .63, .66), up)*ao*mix(.8, 1., sh)*.72;
  c += alb*em*2.2;
  if (uDim>0.) {
    float k2 = uDim*(1.-hs);
    c = mix(c, vec3(dot(c, vec3(.3, .6, .1)))*.32, k2*.86);
  }
  if (hs>.02) {
    c = mix(c, hc*(.25+.75*max(dot(N, E), 0.))*1.25+c*.22, hs*.82);
  }
  c = aces(c*uExpo);
  if (uMelt>.5) {
    o = vec4(pow(c, vec3(1./2.2)), uVis);
    return;
  }
  o = vec4(mix(pow(uBg, vec3(1./2.2)), pow(c, vec3(1./2.2)), uVis), 1.);
}`

/** Draws the scene from the light, which gives the distances for the shadows. */
export const SHADOW_VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec3 aP;
uniform mat4 uVP;
uniform vec3 uOff;
uniform float uTurn;
void main() {
  gl_Position = uVP*vec4(aP*vec3(uTurn, 1., uTurn)+uOff, 1.);
}`

/** Shadows need no color. */
export const SHADOW_FRAGMENT_SHADER = `#version 300 es
precision mediump float;
void main() {
}`

/** One glowing dot for every pulse. The dot faces the visitor and sits just in front of its cable. */
export const GLOW_VERTEX_SHADER = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aDot;
layout(location = 1) in vec4 aTint;
uniform mat4 uVP;
uniform vec3 uEye;
uniform float uPixels, uLeast;
out vec4 vTint;
void main() {
  vec3 d = uEye-aDot.xyz;
  gl_Position = uVP*vec4(aDot.xyz+d*min(.5, aDot.w*.35/max(length(d), .001)), 1.);
  gl_PointSize = clamp(uPixels*aDot.w/max(gl_Position.w, .001), uLeast, uLeast*9.);
  vTint = aTint;
}`

export const GLOW_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec4 vTint;
uniform float uDark;
out vec4 o;
void main() {
  float d = length(gl_PointCoord-.5)*2.;
  if (d > 1.)discard;
  float halo = exp(-d*d*4.5)*(1.-d*d), core = smoothstep(.42, .16, d);
  vec3 c = pow(uDark>.5 ? mix(vTint.rgb, vec3(1.), core*.85):mix(vTint.rgb, vec3(1.), core*.9), vec3(1./2.2));
  o = vec4(c, vTint.a*max(halo*(uDark>.5 ? .75:.85), core));
}`
