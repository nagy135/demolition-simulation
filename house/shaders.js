// Surfaces, light and sky of the page. The materials are those of the demolition scene (scanned textures laid on by
// position, blotches and streaks from a noise volume), lit by a photographed sky, the sun and, in the evening, lamps.
import { MAT } from '../src/contracts';
import { TABLE } from './materials.js';
import { CELL, PANES, ROOMS, SIZE } from '../src/light';
import { ANNEX, HOUSE, garageRoof } from '../src/props/home/plan.ts';
import { ABOVE } from './cuts.ts';

const consts = Object.entries(MAT).map(([k, v]) => `const int ${k} = ${v};`).join('\n');
const other = [4, 1 / 1.2, 1, 0, .48, .455, .41, .7, .6, .4];
const f = (v) => (Number.isInteger(v) ? v + '.' : String(+v.toFixed(5)));
/** What the cuts take away. */
const GONE = /* glsl */ `uniform float cutX, cutY;
bool gone(vec3 p) { return p.x > cutX || p.y > cutY && (${ABOVE.map(([y, x0, z0, x1, z1]) => `p.y > ${f(y)} && p.x > ${f(x0)} && p.z > ${f(z0)} && p.x < ${f(x1)} && p.z < ${f(z1)}`).join(' || ')}); }`;
const byId = Array.from({ length: 32 }, (_, i) => TABLE[Object.keys(MAT).find((k) => MAT[k] === i)] ?? other);
const table = (a, b) => `vec4[32](${byId.map((m) => `vec4(${[...m, 0, 0].slice(a, b).map(f).join(',')})`).join(',')})`;

const COMMON = (means) => /* glsl */ `
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler3D; precision highp sampler2DShadow;
${consts}
const vec4 MA[32] = ${table(0, 4)};
const vec4 MB[32] = ${table(4, 8)};
const vec4 MC[32] = ${table(8, 12)};
const vec3 MEAN[${means.length}] = vec3[${means.length}](${means.map((m) => `vec3(${m.join(',')})`).join(',')});
#define PI 3.14159265
#define saturate(x) clamp(x, 0.0, 1.0)
uniform sampler2D envDay, envEve;
uniform float eve, turnDay, turnEve, haze, gain;
uniform vec2 exposure; // day, evening
uniform vec3 eye, sunDir, sunColor;
uniform vec2 size;
float luma(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
float hash1(uint n) { uint x = n * 747796405u + 2891336453u; x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u; return float((x >> 22u) ^ x) / 4294967296.0; }
vec3 turned(vec3 d, float a) { float c = cos(a), s = sin(a); return vec3(c * d.x + s * d.z, d.y, -s * d.x + c * d.z); }
vec2 skyUv(vec3 d) { return vec2(atan(d.x, -d.z) / (2.0 * PI) + 0.5, acos(clamp(d.y, -1.0, 1.0)) / PI); }
vec3 envAt(vec3 d, float rough) {
  vec3 c = vec3(0);
  if (eve < 1.0) c += (1.0 - eve) * exposure.x * textureLod(envDay, skyUv(turned(d, turnDay)), rough * 4.0).rgb;
  if (eve > 0.0) c += eve * exposure.y * textureLod(envEve, skyUv(turned(d, turnEve)), rough * 4.0).rgb;
  return c;
}
vec3 hazeAt(vec3 d) {
  vec3 h = envAt(normalize(vec3(d.x, max(d.y, 0.0) + 0.09, d.z)), 0.3);
  return h * 0.9 + sunColor * (0.05 + 0.04 * pow(max(dot(d, sunDir), 0.0), 12.0));
}
vec3 curve(vec3 x) { vec3 x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; }
// AgX after Troy Sobotka, fitted by Benjamin Wrensch
vec3 agx(vec3 c) {
  const mat3 a = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104);
  const mat3 b = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116);
  vec3 v = clamp(log2(max(a * c, vec3(1e-10))), vec3(-12.47393), vec3(4.026069));
  vec3 o = curve((v + 12.47393) / 16.5);
  o = pow(max(o, vec3(0)), vec3(1.3)) * 1.1;
  float l = luma(o);
  return b * (l + (o - l) * 1.06);
}
vec3 shown(vec3 c) {
  vec2 e = gl_FragCoord.xy / size - 0.5;
  vec3 o = saturate(agx(max(c, vec3(0)) * gain * (1.0 - 0.3 * dot(e, e))));
  return o + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - 0.5) / 255.0;
}
`;

export const VERTEX = /* glsl */ `
in vec4 surface; in vec3 tint;
out vec3 vWorld; out vec3 vN; out vec3 vTint; out float vAo; flat out ivec2 vMat; flat out float vRand;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz; vN = mat3(modelMatrix) * normal; vTint = tint; vAo = max(surface.z, 0.02);
  vMat = ivec2(surface.xy * 255.0 + 0.5); vRand = surface.w;
  gl_Position = projectionMatrix * viewMatrix * w;
  // Of surfaces in one plane always the same one is seen, and of two back to back the one that faces the eye: each is
  // drawn 0.1 to 0.6 mm in front of where it is, less within 10 m. The demolition's shaders do the same.
  if ((vMat.y & 3) == 0) {
    vec3 to = cameraPosition - w.xyz; float h = dot(normalize(vN), to), d = (1e-4 + 5e-4 * fract(vRand * 255.0 / 256.0 + float(vMat.x) * 0.618)) * min(0.1 * length(to), 1.0);
    gl_Position.z += projectionMatrix[3][2] * (1.0 / (1.0 - sign(h) * d / max(abs(h), max(0.03 * length(to), 4e-3))) - 1.0);
  }
}`;

export const FRAGMENT = (means) => /* glsl */ `
${COMMON(means)}
in vec3 vWorld; in vec3 vN; in vec3 vTint; in float vAo; flat in ivec2 vMat; flat in float vRand;
out vec4 color;
uniform sampler2DArray colors, normals;
uniform sampler3D noise, openness, opennessCut;
uniform sampler2DShadow shadowMap;
uniform mat4 shadowMatrix;
uniform vec3 shDay[9], shEve[9];
uniform vec3 openLo, openDims; uniform float openCell, cut, shadowTexel;
${GONE}
uniform int lamps; uniform vec4 lampAt[LAMPS]; uniform vec3 lampColor[LAMPS];
uniform float grow; // share of the light that lamps give
uniform sampler3D bounceColor, bounceWay; // light in the rooms, from house/light.mjs: by day, behind it in the evening
uniform vec4 paneAt[PANES], paneRoom[PANES]; uniform vec3 paneTall[PANES];
uniform sampler2D glassMap; uniform mat4 glassMatrix; uniform vec4 glassAt; uniform vec3 glassTall; // the looking glass in view: x, z from, to, on; y from, to

/** Which of the grids holds a place, and how far inside the building it is. */
float roomAt(vec3 p, out int r) {
  r = 0; vec3 a = p - vec3(${f(0.27 - HOUSE.side)}, 3.72, -11.2), b = vec3(${f(HOUSE.side - 0.27)}, 12.9, ${f(HOUSE.front - 0.2)}) - p; float d;
  if (a.x > 0.0 && a.y > 0.0 && a.z > 0.0 && b.x > 0.0 && b.z > 0.0) {
    d = min(min(a.x, a.z), min(b.x, b.z));
    float roof = 9.83 + min(3.38 - .7333 * (p.z + 4.5), 3.505 + .32 * (p.z + 4.5)) + .12; d = min(d, roof - p.y);
    if (p.z < ${f(HOUSE.rear + 0.2)}) d = min(min(d, p.y - 6.72), max(p.z + ${f(-HOUSE.rear - 0.14)}, p.x - ${f(ANNEX + 0.15)}));
    if (p.y > 9.62) d = min(d, min(4.8 - abs(p.x), max(p.z + 8.5, p.x - ${f(ANNEX + 0.15)}))); // under the roof the walls stand further in
    return saturate(d * 14.0);
  }
  r = 1; a = p - vec3(-10.29, -.06, -3.17); b = vec3(-7.09, 0, 7.97) - p; d = min(min(min(a.x, a.y), min(b.x, b.z)), min(a.z, ${f(garageRoof(-10.32))} + (p.x + 10.32) * .2569 - p.y));
  return saturate(d * 14.0);
}
struct Bounce { vec3 c; vec3 way; };
/** Light around a place on a surface. Points of the grid behind the surface belong to the next room. */
Bounce gather(vec3 p, vec3 n, int r, int layer) {
  vec3 lo = r == 0 ? vec3(${ROOMS[0].lo.map(f)}) : vec3(${ROOMS[1].lo.map(f)}), dims = r == 0 ? vec3(${ROOMS[0].n.map(f)}) : vec3(${ROOMS[1].n.map(f)});
  vec3 g = clamp((p - lo) / ${f(CELL)}, vec3(0.001), dims - 1.001), c = floor(g), t = g - c, col = vec3(0), way = vec3(0); ivec3 base = ivec3(c) + ivec3(0, 0, layer + (r == 0 ? 0 : ${ROOMS[1].from})); float w = 0.0, bright = 0.0;
  for (int k = 0; k < 8; k++) {
    vec3 o = vec3(k & 1, (k >> 1) & 1, k >> 2), q = mix(1.0 - t, t, o); float side = dot(o - t, n) * ${f(CELL)};
    vec4 a = texelFetch(bounceColor, base + ivec3(o), 0); float m0 = (q.x * q.y * q.z + 0.001) * (0.002 + smoothstep(-0.05, 0.06, side)) * a.a, m = m0;
    vec4 b = texelFetch(bounceWay, base + ivec3(o), 0); vec3 tone = vec3(a.rg, max(1.0 - a.r - a.g, 0.0)); m *= exp2((a.b * 65280.0 + b.a * 255.0) / 65535.0 * 16.0 - 13.0);
    col += tone / max(luma(tone), 1e-3) * m; way += (b.rgb * 2.0 - 1.0) * m; bright += m; w += m0;
  }
  return Bounce(col / w, way / max(bright, 1e-9));
}
/** What of it a surface facing n gets. */
float share(vec3 way, vec3 n) { float l = clamp(length(way), 1e-3, 0.97), q = 0.5 + 0.5 * dot(way, n) / l, p = 1.0 + 2.0 * l, a = (1.0 - l) / (1.0 + l); return a + (1.0 - a) * (p + 1.0) * pow(saturate(q), p); }
/** What a shining surface mirrors: the light of the room, and its windows. */
vec3 mirrored(vec3 p, vec3 r, float rough, vec3 c, vec3 way) {
  vec3 room = c * clamp(1.0 + 2.2 * dot(way, r), 0.25, 3.5), sky = vec3(0); float open = 0.0;
#ifndef LITE
  for (int k = 0; k < PANES; k++) {
    vec4 R = paneRoom[k], A = paneAt[k]; vec3 Y = paneTall[k];
    if (p.x < R.x || p.z < R.y || p.x > R.z || p.z > R.w || p.y < Y.z - .3 || p.y > Y.z + 2.9) continue;
    float t = A.x < 1.0 ? (A.y - p.x) / r.x : (A.y - p.z) / r.z; if (t <= 0.0) continue;
    vec3 q = p + r * t; float u = A.x < 1.0 ? q.z : q.x, blur = 0.02 + rough * rough * 1.6 * t;
    vec4 e = saturate(vec4(u - A.z, A.w - u, q.y - Y.x, Y.y - q.y) / blur + 0.5);
    // the bar between two sashes
    float mid = (A.z + A.w) * 0.5, bar = 1.0 - (1.0 - smoothstep(0.05, 0.05 + blur, abs(u - mid))) * 0.8 / (1.0 + blur * 12.0);
    open = max(open, e.x * e.y * e.z * e.w * bar);
  }
  if (open > 0.0) sky = envAt(normalize(vec3(r.x, abs(r.y) + 0.1, r.z)), max(rough, 0.35)) * 0.8;
#endif
  return mix(room, max(sky, room), open);
}

/** Light at a place in a room, by day and in the evening, as a camera would show it. */
Bounce around(vec3 p, vec3 n, int grid) {
  Bounce b = Bounce(vec3(0), vec3(0));
  if (eve < 1.0) { b = gather(p, n, grid, 0); b.c *= (1.0 - eve) * exposure.x; }
  if (eve > 0.0) { Bounce e = gather(p, n, grid, ${SIZE[2]}); e.c *= eve * exposure.y; float w = luma(e.c) / max(luma(e.c) + luma(b.c), 1e-5); b = Bounce(b.c + e.c, mix(b.way, e.way, w)); }
  // a phone's camera lifts what is dark and holds back what is bright; so does this
  float all = luma(b.c); b.c = mix(vec3(all), b.c, 0.58) * mix(1.7, 0.72, eve) * pow(max(all, 1e-3), -0.63);
  return b;
}

struct Scan { vec3 col; vec3 bump; float rough; };
Scan plane(int layer, vec3 p, vec3 dx, vec3 dy, vec3 U, vec3 W) {
  vec2 uv = vec2(dot(p, U), -dot(p, W)), gx = vec2(dot(dx, U), -dot(dx, W)), gy = vec2(dot(dy, U), -dot(dy, W));
  vec3 c = textureGrad(colors, vec3(uv, float(layer)), gx, gy).rgb, n = textureGrad(normals, vec3(uv, float(layer)), gx, gy).rgb;
  vec2 t = n.xy * 2.0 - 1.0;
  return Scan(c, (t.x * U + t.y * W) / sqrt(max(1.0 - dot(t, t), 0.15)), n.z);
}
Scan along(int layer, vec3 p, vec3 dx, vec3 dy, int axis, vec3 n) {
  float s = n[axis] >= 0.0 ? 1.0 : -1.0;
  return plane(layer, p, dx, dy, axis == 0 ? vec3(0, 0, -s) : axis == 1 ? vec3(1, 0, 0) : vec3(s, 0, 0), axis == 1 ? vec3(0, 0, -s) : vec3(0, 1, 0));
}
Scan scan(int layer, vec3 p, vec3 n, vec3 dx, vec3 dy, bool rows) {
  if (rows && abs(n.y) < 0.95) { vec3 U = normalize(vec3(n.z, 0, -n.x)); return plane(layer, p, dx, dy, U, cross(n, U)); }
  vec3 w = n * n; w *= w; w *= w;
  int one = w.x >= max(w.y, w.z) ? 0 : w.y >= w.z ? 1 : 2;
  Scan a = along(layer, p, dx, dy, one, n);
#ifndef LITE
  int i = (one + 1) % 3, j = (one + 2) % 3, two = w[i] >= w[j] ? i : j;
  float k = max(w[two] / (w.x + w.y + w.z) - 0.06, 0.0) / 0.88;
  if (k > 0.0) { Scan b = along(layer, p, dx, dy, two, n); return Scan(mix(a.col, b.col, k), mix(a.bump, b.bump, k), mix(a.rough, b.rough, k)); }
#endif
  return a;
}
vec4 cloudy(vec3 p, float lod) { return textureLod(noise, p, max(lod, 0.0)); }

vec4 openIn(sampler3D map, vec3 p) {
  vec3 q = p / openDims;
  if (p.y > openDims.y - 0.5 || p.x < 0.5 || p.z < 0.5 || p.x > openDims.x - 0.5 || p.z > openDims.z - 0.5) return vec4(0, 0.5, 0, 1);
  float e = min(min(p.x, p.z), min(openDims.x - p.x, openDims.z - p.z));
  vec4 t = textureLod(map, vec3(q.x, max(q.y, 0.5 / openDims.y), q.z), 0.0);
  return mix(vec4(0, 0.5, 0, 1), vec4(t.xyz * 2.0 - 1.0, t.w), saturate((e - 0.5) / 6.0));
}
vec4 openAt(vec3 world, vec3 n) {
  vec3 p = (world + n * openCell * 1.1 - openLo) / openCell;
  vec4 o = openIn(openness, p); return cut > 0.0 ? mix(o, openIn(opennessCut, p), cut) : o;
}
float openTo(vec4 o, vec3 n) { return mix(0.13, 1.0, smoothstep(0.0, 1.0, saturate(o.w + 1.9 * dot(o.xz, n.xz)))); }

vec3 sphere(vec3 s[9], vec3 n) {
  return max(vec3(0), s[0] + s[1] * n.y + s[2] * n.z + s[3] * n.x + s[4] * n.x * n.y + s[5] * n.y * n.z + s[6] * (3.0 * n.z * n.z - 1.0) + s[7] * n.x * n.z + s[8] * (n.x * n.x - n.y * n.y));
}
vec3 irradiance(vec3 n) {
  vec3 c = vec3(0);
  if (eve < 1.0) c += (1.0 - eve) * exposure.x * sphere(shDay, turned(n, turnDay));
  if (eve > 0.0) c += eve * exposure.y * sphere(shEve, turned(n, turnEve));
  return c;
}
vec3 envBrdf(vec3 f0, float rough, float nv) {
  vec4 r = rough * vec4(-1, -.0275, -.572, .022) + vec4(1, .0425, 1.04, -.04);
  float a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
  vec2 ab = vec2(-1.04, 1.04) * a + r.zw;
  return f0 * ab.x + ab.y;
}
vec3 ggx(vec3 n, vec3 v, vec3 l, float a2, vec3 f0) {
  vec3 h = normalize(v + l);
  float nh = saturate(dot(n, h)), nl = saturate(dot(n, l)), nv = max(dot(n, v), 1e-3), d = nh * nh * (a2 - 1.0) + 1.0;
  float vis = 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2) + 1e-5);
  return (f0 + (1.0 - f0) * pow(1.0 - saturate(dot(v, h)), 5.0)) * min(a2 / (PI * d * d) * vis, 60.0);
}
float sunlight(vec3 world, vec3 n) {
  float slope = 1.0 - max(dot(n, sunDir), 0.0);
  vec4 h = shadowMatrix * vec4(world + n * shadowTexel * (1.0 + 2.0 * slope), 1.0);
  vec3 p = h.xyz * 0.5 + 0.5;
  if (any(lessThan(p, vec3(0.005))) || any(greaterThan(p, vec3(0.995)))) return 1.0;
  float a = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), s = 0.0;
  float r = 1.6 / float(textureSize(shadowMap, 0).x);
  for (int i = 0; i < TAPS; i++) { float t = a + float(i) * 2.399963, q = sqrt((float(i) + 0.5) / float(TAPS)) * r; s += texture(shadowMap, vec3(p.xy + vec2(cos(t), sin(t)) * q, p.z - 0.00004)); }
  return s / float(TAPS);
}
const mat3 ODD = mat3(vec3(0.47860, 0.79810, -0.36603), vec3(-0.60726, 0.60197, 0.51853), vec3(0.63418, -0.02589, 0.77275));

#ifdef LEAF
/** Leaves and twigs from afar: no pattern, no relief, no gloss. The long way round gives nearly the same colour. */
void main() {
  vec3 p = vWorld, toEye = eye - p; float dist = length(toEye); vec3 v = toEye / dist, rn = normalize(vN);
  vec3 diffuse = MB[vMat.x].rgb * (vTint * vTint * (vTint * 0.305306011 + 0.682171111) + vTint * 0.012522878);
  bool leaf = vMat.x == FOLIAGE; if (leaf) diffuse *= mix(vec3(.7, .8, .7), vec3(1.45, 1.2, 1.1), vRand);
  vec3 direct = vec3(0); float side = dot(rn, sunDir), sheen = leaf ? 0.016 : 0.03;
  if (sunColor.g > 0.02) direct = sunColor * (diffuse + sheen) / PI * sunlight(p, side < 0.0 ? -rn : rn) * (side > 0.0 ? vec3(side) : -side * vec3(.78, .78, .36));
  if (grow > 0.0) for (int k = 0; k < lamps; k++) {
    vec3 l = lampAt[k].xyz - p; float d2 = dot(l, l), R = lampAt[k].w; if (d2 > R * R) continue;
    float q = d2 / (R * R); direct += lampColor[k] * grow * (1.0 - q) * (1.0 - q) / (d2 + 0.25) * diffuse * abs(dot(rn, l)) / sqrt(d2 + 1e-4) * 0.8;
  }
  vec4 open = openAt(p, rn); float vis = openTo(open, rn), vao = vAo;
  if (leaf) { vis = mix(vis, 1.0, 0.4); vao = sqrt(vao); direct += sunColor * diffuse * vec3(.015, .017, .008); }
  vec3 ambient = mix(irradiance(rn), irradiance(-rn), 0.4) * (diffuse + sheen) / PI * vis * vao;
  float T = exp(-dist * haze);
  color = vec4(shown((direct + ambient) * T + hazeAt(-v) * (1.0 - T) * mix(1.0, 0.3, eve)), T * luma(ambient) / max(luma(ambient + direct), 1e-5));
}
#else
void main() {
#ifdef CUT
  if (gone(vWorld)) discard;
#endif
  int m = vMat.x; bool thin = (vMat.y & 2) != 0; float rand = vRand;
  vec3 p = vWorld, dx = dFdx(p), dy = dFdy(p), toEye = eye - p;
  float dist = length(toEye); vec3 v = toEye / dist;
  vec3 rn = normalize(vN);
#ifdef THIN
  if (!thin && !gl_FrontFacing) rn = -rn;
#endif
#if !defined(LITE) && !defined(PANE) && !defined(CAP) && !defined(EARTH)
  if (m == CHROME && glassAt.w > 0.0 && abs(p.x - glassAt.x) < 0.003 && p.z > glassAt.y && p.z < glassAt.z && p.y > glassTall.x && p.y < glassTall.y) {
    vec4 q = glassMatrix * vec4(p, 1); color = vec4(textureLod(glassMap, q.xy / q.w, 0.0).rgb * vec3(.95, .965, .955), 0); return;
  }
#endif
  vec4 A = MA[m], B = MB[m], C = MC[m];
  vec3 linear = vTint * vTint * (vTint * 0.305306011 + 0.682171111) + vTint * 0.012522878;
#ifdef CAP
  // a solid seen from inside: that is where it was sawn through
  vec3 raw = m == FOLIAGE ? vec3(.055, .065, .03) : m == GRASS || m == LITTER || m == DIRT || m == PEBBLE ? vec3(.20, .15, .105) : m == WOOD || m == BARK ? vec3(.36, .22, .12) : m == CONCRETE ? vec3(.33, .30, .27) : m == METAL ? vec3(.12) : vec3(.42, .22, .15);
  color = vec4(shown(raw * (0.75 * mix(exposure.x * 1.1, exposure.y * 1.5, eve)) + raw * grow * 0.1), cutY < 1e3 ? 0.0 : 1.0); // from above these faces lie in one plane: no corners in them
  return;
#endif
  float foot = log2(max(max(length(dx), length(dy)), 1e-4) * 64.0);
#ifdef EARTH
  {
    // layers that follow the slope, bent and of uneven thickness; stones in some of them; humus on top
    const mat3 O = mat3(vec3(0.47860, 0.79810, -0.36603), vec3(-0.60726, 0.60197, 0.51853), vec3(0.63418, -0.02589, 0.77275));
    vec3 o = O * p; vec4 big = cloudy(p * vec3(.02, .023, .017), foot - 5.5), mid = 0.5 * (cloudy(o * .071, foot - 3.8) + cloudy(o.zxy * .23, foot - 2.1)); mid = (mid - 0.5) * 1.35 + 0.5;
    float s = p.y + 0.36 * p.z + (big.r - 0.5) * 7.0 + (mid.g - 0.5) * 0.5, l = s * 0.62, k = floor(l), t = fract(l);
    float h = hash1(uint(int(k) + 900)), h2 = hash1(uint(int(k) + 901)), tone = mix(h, h2, smoothstep(0.78, 1.0, t));
    Scan e = scan(12, p * .5, rn, dx * .5, dy * .5, false), st = scan(3, p * .55, rn, dx * .55, dy * .55, false);
    // far away the scans would show that they repeat
    float plain = smoothstep(-1.2, 1.4, foot); e.col = mix(e.col, MEAN[12], plain * 0.9); st.col = mix(st.col, MEAN[3], plain * 0.75);
    vec3 soil = mix(vec3(.120, .078, .050), vec3(.225, .155, .098), tone) * mix(vec3(1), e.col / MEAN[12], 0.75);
    bool lying = abs(rn.y) > 0.5; vec2 q2 = lying ? p.xz : abs(rn.x) > 0.5 ? p.zy : p.xy; float px = exp2(foot) / 64.0, stones = 0.0; vec3 lean = vec3(0), U = abs(rn.x) > 0.5 ? vec3(0, 0, 1) : vec3(1, 0, 0), W = lying ? vec3(0, 0, 1) : vec3(0, 1, 0);
    for (int k2 = 0; k2 < 2; k2++) {
      float cell = k2 == 0 ? 0.74 : 0.31; vec2 g = q2 / cell + float(k2) * 7.3; g.x += 0.37 * floor(g.y); vec2 id = floor(g), f = g - id - 0.5;
      uint key = uint(int(id.x) + 4096) * 1973u + uint(int(id.y) + 4096) * 9277u + uint(k2) * 77u; float a = hash1(key), b = hash1(key + 11u), c = hash1(key + 23u);
      if (a > (h2 > 0.45 ? 0.5 : 0.1)) continue;
      vec2 r = vec2(0.13 + 0.2 * b, 0.10 + 0.12 * c), w = f - (vec2(b, c) - 0.5) * 0.36; float t2 = (c - 0.5) * 1.2; w = mat2(cos(t2), sin(t2), -sin(t2), cos(t2)) * w / r;
      float d = length(w) + (cloudy(vec3(q2 * 1.1, c * 9.0), foot + 0.1).r - 0.5) * 0.5, aa = 0.05 + px / (cell * 0.18), on = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, d);
      on *= 1.0 - smoothstep(0.35, 1.2, px / (cell * 0.2));
      if (on > stones) { stones = on; lean = (U * w.x + W * w.y) * 0.55; soil = mix(soil, mix(vec3(.17, .15, .13), vec3(.36, .32, .27), b) * st.col / MEAN[3], on); }
    }
    float humus = smoothstep(0.35, 0.8, vAo + (mid.a - 0.5) * 0.7); soil = mix(soil, vec3(.105, .072, .046) * e.col / MEAN[12], humus * step(0.02, vAo));
    vec3 nn = normalize(rn + mix(e.bump * 0.9, st.bump * 0.5 + lean, stones));
    soil *= 0.62 + 0.5 * (cloudy(o * .31, foot - 1.7).g);
    vec3 lit = irradiance(nn) / PI + sunColor * max(dot(nn, sunDir), 0.0) / PI;
    color = vec4(shown(soil * lit * mix(0.95, 1.25, eve)), 1);
    return;
  }
#endif
  int layer = int(A.x); float scale = A.y;
  vec3 odd = ODD * p;
  vec2 blotch = 0.5 * (cloudy(odd * .043, foot - 4.5).rg + cloudy(odd.zxy * .0117, foot - 6.4).ba);
  vec3 fine = cloudy(odd * .31 + blotch.x * 0.1, foot - 1.7).rgb;
  vec3 albedo, bump = vec3(0); float rough, metal = A.w;
  if (m == GLASS) {
    albedo = B.rgb; rough = C.x; metal = 0.0;
    bump = (vec3(rand, fract(rand * 7.3), fract(rand * 13.7)) - 0.5) * 0.014 + (fine - 0.5) * 0.01;
  } else if (m == CLINKER) {
    vec3 r = abs(rn); bool lying = r.y > 0.7;
    vec2 at = vec2(lying ? p.x : r.x > r.z ? p.z : p.x, lying ? p.z : p.y) / vec2(.25, .0762);
    float row = floor(at.y), x = at.x + 0.5 * mod(row, 2.0), col = floor(x);
    vec2 off = vec2(x - col, at.y - row), edge = (0.5 - abs(off - 0.5)) * vec2(.25, .0762);
    float px = exp2(foot) / 64.0, wide = 0.0042 + 0.002 * (fine.b - 0.5);
    vec2 gap = 1.0 - smoothstep(vec2(wide - 0.6 * px), vec2(wide + 0.6 * px + 0.0012), edge);
    float away = smoothstep(0.012, 0.045, px), joint = mix(max(gap.x, gap.y), 0.14, away);
    uint k = uint(int(row) + 4096) * 1973u + uint(int(col) + 4096) * 9277u + (r.x > r.z ? 5u : 0u);
    float h = hash1(k), h2 = hash1(k * 3u + 7u);
    Scan s = scan(0, p / 0.9 + (px < 0.01 ? vec3(h, h2, h) * 3.0 : vec3(0)), rn, dx / 0.9, dy / 0.9, false);
    vec3 c = mix(vec3(.36, .150, .105), vec3(.50, .245, .175), h);
    c = mix(c, vec3(.29, .118, .092), step(0.84, h2)); c = mix(c, vec3(.52, .30, .215), step(h2, 0.12)); c = mix(c, vec3(.42, .195, .138), away);
    albedo = mix(c, vec3(.40, .355, .30), joint) * mix(vec3(1), vec3(luma(s.col / MEAN[0])), 0.55);
    rough = 0.55 + 0.4 * s.rough;
    vec2 lean = px < 0.012 ? sign(off - 0.5) * (1.0 - smoothstep(vec2(wide), vec2(wide + 0.004), edge)) * (1.0 - away) : vec2(0);
    bump = s.bump * 0.7 + ((!lying && r.x > r.z ? vec3(0, 0, 1) : vec3(1, 0, 0)) * lean.x + (lying ? vec3(0, 0, 1) : vec3(0, 1, 0)) * lean.y) * 0.45;
  } else if (m >= WALL) {
    float px = exp2(foot) / 64.0;
    if (m <= GRAIN_Z && m != WALL) {
      // sawn from one trunk: the rings are layers that wander along the grain, fibres and pores run with it
      int k = m - GRAIN_X; float l = p[k]; vec2 q = (k == 0 ? p.yz : k == 1 ? p.xz : p.xy) + vec2(3.7, 1.9) * rand;
      float far = cloudy(vec3(q * .62, l * .13 + rand), foot - .7).r, ring = (q.x * .8 + q.y * 1.05 + (far - .5) * .34 + (blotch.x - .5) * .05) / .013, t = fract(ring), each = hash1(uint(int(floor(ring)) + 40000));
      float late = smoothstep(.15, .9, t) * (1.0 - smoothstep(.93, 1.0, t)), near = 1.0 - smoothstep(.0022, .007, px);
      vec2 fibre = vec2(cloudy(vec3(q * 13.0, l * .7), foot + 2.2).g, cloudy(vec3(q.yx * 37.0, l * 1.9), foot + 3.6).b);
      float tone = 1.0 + ((.42 - late) * .26 * (.3 + each)) * near + (fibre.x - .5) * .5 + (fibre.y - .5) * .26 + (far - .5) * .25;
      albedo = B.rgb * pow(vec3(max(tone, .25)), vec3(1.0, 1.18, 1.42)); rough = C.x + C.y * fibre.x + .05 * late;
      bump = (vec3(fibre.y, fibre.x, fibre.y) - .5) * .05 * near; bump[k] = 0.0;
    } else if (m == WALL) {
      // rolled on: a skin like an orange's
      vec3 skin = cloudy(odd * 6.1, foot + 2.6).rgb; bump = (skin - .5) * .11 * (1.0 - smoothstep(.0015, .006, px));
      albedo = B.rgb * (1.0 + (blotch.x - .5) * .05); rough = C.x;
    } else if (m == TILE) {
      float cloud = cloudy(odd * .8, foot - .3).r, grit = cloudy(odd * 5.3, foot + 2.4).g;
      albedo = B.rgb * (1.0 + (cloud - .5) * .17 + (grit - .5) * .12 + (rand - .5) * .04); rough = C.x + C.y * cloud; bump = (fine - .5) * .01;
    } else { albedo = B.rgb; rough = C.x + C.y * fine.r; bump = (fine - .5) * (m == CHROME ? .03 : .008); }
  } else {
    vec3 at = p;
    bool clay = m == ROOF_TILE && (abs(rn.y) < 0.35 || abs(rn.y) > 0.94);
    if (clay) { layer = 4; scale = 1.0; at += rand * vec3(7.1, 3.3, 9.7); }
    if (m == BRICK || m == FABRIC) at += rand * vec3(7.1, 3.3, 9.7);
    Scan s = scan(layer, at * scale, rn, dx * scale, dy * scale, layer == 5 || layer == 8);
    vec3 c = s.col / MEAN[layer];
    if (m == GRASS || m == DIRT || m == LITTER || m == ASPHALT || m == ROAD_PAINT) {
      float k = scale * 0.37;
      vec3 c2 = textureGrad(colors, vec3(vec2(at.z * .8 + at.x * .6, at.z * .6 - at.x * .8) * k + 0.4, float(layer)), vec2(dx.z * .8 + dx.x * .6, dx.z * .6 - dx.x * .8) * k, vec2(dy.z * .8 + dy.x * .6, dy.z * .6 - dy.x * .8) * k).rgb;
      c = mix(c, c2 / MEAN[layer], 0.45);
      c = mix(c, vec3(1), 0.7 * smoothstep(-0.5, 2.2, foot));
    }
    if (m == METAL || m == PLASTER || m == GLOW) c = mix(vec3(luma(c)), c, 0.3);
    if (m == WOOD) c = mix(vec3(1), c, 0.6);
    if (m == BRICKWORK) { c = mix(vec3(luma(c)), c, 0.75); c = mix(vec3(1), c, 0.8); }
    if (m == METAL || m == GLOW || m == FOLIAGE || m == RUBBER || m == FABRIC || m == RENDER) c = mix(vec3(1), c, 0.35);
    albedo = B.rgb * c; rough = C.x + C.y * s.rough; bump = s.bump * A.z;
    if (m == FABRIC) {
      // threads over and under each other, and the unevenness of cloth that is used
      vec3 r = abs(rn); vec2 u = (r.x > max(r.y, r.z) ? p.zy : r.y > r.z ? p.xz : p.xy) / .0055, g = fract(u) - .5; float px = exp2(foot) / 64.0, near = 1.0 - smoothstep(.0009, .0032, px), over = mod(floor(u.x) + floor(u.y), 2.0);
      float yarn = over > .5 ? cos(g.y * 3.0) : cos(g.x * 3.0); vec2 lean = over > .5 ? vec2(g.x * .3, g.y) : vec2(g.x, g.y * .3);
      bump += (r.x > max(r.y, r.z) ? vec3(0, lean.y, lean.x) : r.y > r.z ? vec3(lean.x, 0, lean.y) : vec3(lean, 0)) * .75 * near;
      vec3 worn = cloudy(odd * 2.3, foot + 1.2).rgb; bump += (worn - .5) * .16;
      albedo *= mix(1.0, .74 + .4 * yarn, near) * (.93 + .14 * worn.g);
    }
    if (clay) albedo *= mix(vec3(.62, .66, .72), vec3(1.25, 1.2, 1.15), rand);
    if (m == BRICK) albedo *= mix(vec3(.62, .58, .6), vec3(1.25, 1.3, 1.3), rand);
    if (m == FOLIAGE) {
      albedo *= mix(vec3(.7, .8, .7), vec3(1.45, 1.2, 1.1), rand);
      if (!thin) {
        vec3 far = cloudy(p * .055, foot - 4.1).rgb, crowns = cloudy(p * .19, foot - 2.4).rgb, leaves = cloudy(p * 1.7, foot + 0.8).rgb;
        bump = (crowns - 0.5) * 1.8 + (far - 0.5) * 1.2 + (leaves - 0.5) * 2.5;
        albedo *= saturate(0.25 + 1.1 * crowns.g) * (0.35 + 1.3 * leaves.r) * mix(vec3(1), vec3(1.25, 1.05, .8), far.b);
      }
    }
  }
  albedo *= linear;
  if (B.a > 0.0) {
    float k = (blotch.x - 0.5) * 0.55 + (fine.g - 0.5) * 0.22;
    if (abs(rn.y) < 0.9) k += (cloudy(p * vec3(.42, .035, .42), foot - 1.2).b - 0.55) * 0.5 * (1.0 - abs(rn.y));
    albedo *= max(1.0 + k * B.a, 0.3);
    if (m == GRASS) albedo = mix(albedo, albedo * vec3(1.7, 1.25, 1.2), saturate((blotch.y - 0.5) * 3.0));
  }

  vec3 n = normalize(rn + bump);
  // relief seen at a flat angle must not turn away from the eye, or it mirrors the sky from pixel to pixel
  if (dot(rn, v) > 0.0) n = normalize(n + v * max(0.12 - dot(n, v), 0.0));
  float a2 = saturate(pow(max(rough, 0.03), 4.0) + (m == GLASS ? 0.0 : min(dist * 0.0002, 0.05))), r2 = pow(a2, 0.25);
  vec3 f0 = mix(vec3(m == FOLIAGE ? 0.015 : 0.04), albedo, metal), diffuse = albedo * (1.0 - metal);
  float nl = dot(n, sunDir), sun = 0.0, side = dot(rn, sunDir);
  if (sunColor.g > 0.02 && (side > 0.0 || thin)) sun = sunlight(p, thin && side < 0.0 ? -rn : rn);
  vec3 direct = sunColor * sun * max(nl, 0.0) * (diffuse / PI + ggx(n, v, sunDir, a2, f0));
  if (thin) direct += sunColor * sun * max(-nl, 0.0) * diffuse * vec3(1.3, 1.3, .6) * 0.6 / PI;
  int grid; float room = roomAt(p, grid);
  if (grow > 0.0 && room < 1.0) for (int k = 0; k < lamps; k++) {
    vec3 l = lampAt[k].xyz - p; float d2 = dot(l, l), R = lampAt[k].w;
    if (d2 > R * R) continue;
    float q = d2 / (R * R), fall = (1.0 - q) * (1.0 - q) / (d2 + 0.25) * (1.0 - room), c = dot(n, l) / sqrt(d2 + 1e-4);
    direct += lampColor[k] * grow * fall * diffuse * (thin ? abs(c) * 0.8 : saturate(c * 0.9 + 0.1));
  }
  vec4 open = openAt(p, rn);
  float vis = openTo(open, rn), vao = vAo;
  vis += (1.0 - vis) * 0.5 * openAt(p + rn * openCell * 9.0, rn).w * (1.0 - smoothstep(0.1, 0.5, open.w));
  if (m == FOLIAGE) { vis = mix(vis, 1.0, 0.4); vao = sqrt(vao); direct += sunColor * diffuse * vec3(.015, .017, .008); }
  // a ceiling faces the floor of its room, not the ground outside: it gets back what comes in through the windows
  float bounce = saturate(-rn.y) * (1.0 - smoothstep(0.1, 0.4, open.w));
  vec3 ambient = mix(irradiance(n), irradiance(vec3(n.x, 0.25, n.z)) * vec3(1.9, 1.76, 1.58), bounce) * diffuse / PI * vis;
  if (thin) ambient = mix(ambient, irradiance(-n) * diffuse / PI * vis, 0.4);
  float nv = saturate(dot(n, v)); vec3 r = reflect(-v, n), shine = envBrdf(f0, r2, nv) * saturate(1.0 + dot(r, rn) * 3.0);
  ambient += envAt(r, r2) * shine * openTo(open, r);
  if (room > 0.0) {
    Bounce b = around(p, rn, grid);
    vec3 soft = b.c * share(b.way, n) * diffuse; if (thin) soft = mix(soft, b.c * share(b.way, -n) * diffuse, 0.4);
    if (m == FABRIC) soft *= 1.0 + 0.7 * pow(1.0 - nv, 3.0); // fluff catches light at the rim
    ambient = mix(ambient, soft + mirrored(p, r, r2, b.c, b.way) * shine * mix(.6, 1.0, metal), room);
  }
  ambient *= vao;
  if (m == GLOW) direct += linear * (0.35 + 2.4 * grow);
  float T = exp(-dist * haze); vec3 air = hazeAt(-v) * (1.0 - T) * mix(1.0, 0.3, eve);
#ifdef PANE
  // evening: light in every window of the house, in some of the neighbours', none in cars
  float lit = p.x > -6.4 && p.x < 6.4 && p.z < 7.0 && p.z > -12.0 ? 1.0 : p.y < 1.75 && p.z > 2.6 && p.z < 18.0 ? 0.0 : step(0.52, rand) * 0.8;
  float fres = 0.04 + 0.96 * pow(1.0 - nv, 5.0), both = 2.0 * fres / (1.0 + fres), through = (1.0 - both) * 0.72, dirt = 0.03;
  // inside a building a pane mirrors the room, not the sky
  vec3 seen = envAt(r, r2), hither = p + r * 0.3; int here; float inside = roomAt(hither, here);
  if (inside > 0.0) { Bounce b = around(hither, r, here); seen = mix(seen, mirrored(hither, r, r2, b.c, b.way), inside); }
  vec3 gleam = seen * both + sunColor * sun * max(nl, 0.0) * ggx(n, v, sunDir, max(a2, 0.0004), vec3(0.04));
  int own; if (roomAt(eye, own) > 0.0) lit = 0.0; // from inside there is no lit room behind the pane
  gleam += (direct + ambient) * dirt + vec3(1.0, .55, .22) * grow * 0.07 * lit; through *= 1.0 - dirt;
  color = vec4(shown(gleam * T + air), through * T);
#else
  // how much of it the corners may darken
  color = vec4(shown((direct + ambient) * T + air), T * (1.0 - 0.45 * room) * luma(ambient) / max(luma(ambient + direct), 1e-5));
#endif
}
#endif`;

export const DEPTH_VERTEX = /* glsl */ `varying vec3 at; void main() { vec4 w = modelMatrix * vec4(position, 1.0); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const DEPTH_FRAGMENT = /* glsl */ `varying vec3 at; ${GONE}
void main() {
#ifdef CUT
  if (gone(at)) discard;
#endif
  gl_FragColor = vec4(1);
}`;

export const SKY_VERTEX = /* glsl */ `
out vec2 ndc;
void main() { ndc = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }`;
export const SKY_FRAGMENT = (means) => /* glsl */ `
${COMMON(means)}
in vec2 ndc; out vec4 color;
uniform sampler2D baseDay, detailDay, baseEve, detailEve; uniform float plain; // 1: no sky, only a backdrop
uniform mat4 unproject; uniform float rows; uniform vec3 groundColor;
vec3 dome(sampler2D base, sampler2D detail, vec3 d, float turn) {
  vec2 uv = skyUv(turned(d, turn)) * vec2(1, 1.0 / rows), e = 0.5 / vec2(textureSize(base, 0)), at = vec2(uv.x, min(uv.y, 1.0 - 4.0 * e.y));
  vec3 c = textureLod(base, at, 0.0).rgb * exp2((textureLod(detail, at, 0.0).rgb - 0.5) * 4.0);
  return max(mix(vec3(luma(c)), c, 1.15), vec3(0)) * (1.0 + 0.3 * saturate(2.5 * (c.b - c.r) / max(c.b, 1e-4)));
}
void main() {
  vec4 q = unproject * vec4(ndc, 1.0, 1.0);
  vec3 d = normalize(q.xyz / q.w - eye), c = vec3(0);
  if (eve < 1.0) c += (1.0 - eve) * exposure.x * dome(baseDay, detailDay, d, turnDay);
  if (eve > 0.0) c += eve * exposure.y * dome(baseEve, detailEve, d, turnEve);
  vec3 low = hazeAt(d);
  c = mix(c, low, 1.0 - smoothstep(-0.01, 0.10, d.y) * (1.0 - exp(-max(d.y, 0.0) / max(haze * 900.0, 0.01))));
  c = mix(c, groundColor * mix(exposure.x, exposure.y, eve) * 0.6 + low * 0.35, smoothstep(-0.02, -0.35, d.y));
  vec3 s = shown(c); vec2 at = (ndc - vec2(0.0, 0.2)) * vec2(0.75, 0.8);
  s = mix(s, mix(mix(vec3(.875, .905, .90), vec3(.69, .755, .755), smoothstep(0.0, 1.3, length(at))), mix(vec3(.30, .355, .47), vec3(.105, .13, .20), smoothstep(0.0, 1.3, length(at))), eve), plain);
  color = vec4(s, 0);
}`;


/* ----- the finished picture: corners where things meet, light that spills from bright places ----- */
export const FULL_VERTEX = /* glsl */ `out vec2 at01; void main() { at01 = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const AHEAD = /* glsl */ `
precision highp float; precision highp sampler2D;
#define PI 3.14159265
in vec2 at01; out vec4 color; uniform vec2 near, lens; // near and far, half width and height of the picture at one metre
float metres(float d) { return near.x * near.y / (near.y - d * (near.y - near.x)); }
`;
/** Distances at half size. */
export const SHRINK = /* glsl */ `${AHEAD}
uniform sampler2D depth;
void main() { ivec2 p = ivec2(gl_FragCoord.xy) * 2, top = textureSize(depth, 0) - 1; float d = 1.0; for (int k = 0; k < 4; k++) d = min(d, texelFetch(depth, min(p + ivec2(k & 1, k >> 1), top), 0).r); color = vec4(d >= 1.0 ? 1e6 : metres(d), 0, 0, 1); }`;
/** How open every place is to what stands around it (GTAO after Jimenez et al.). */
export const OCCLUDE = /* glsl */ `${AHEAD}
uniform sampler2D src;
const float RADIUS = 1.1;
float at0(ivec2 p) { return texelFetch(src, clamp(p, ivec2(0), textureSize(src, 0) - 1), 0).r; }
vec3 at(vec2 p, float z, vec2 size) { return vec3(((p + 0.5) / size * 2.0 - 1.0) * lens, -1.0) * z; }
void main() {
  vec2 size = vec2(textureSize(src, 0)); ivec2 p = ivec2(gl_FragCoord.xy); vec2 c = vec2(p); float z = at0(p);
  if (z > 400.0) { color = vec4(1); return; }
  vec3 P = at(c, z, size); float l = at0(p - ivec2(1, 0)), r = at0(p + ivec2(1, 0)), b = at0(p - ivec2(0, 1)), t = at0(p + ivec2(0, 1));
  vec3 ex = abs(r - z) < abs(l - z) ? at(c + vec2(1, 0), r, size) - P : P - at(c - vec2(1, 0), l, size), ey = abs(t - z) < abs(b - z) ? at(c + vec2(0, 1), t, size) - P : P - at(c - vec2(0, 1), b, size);
  vec3 n = normalize(cross(ex, ey)), v = normalize(-P); if (dot(n, v) < 0.0) n = -n;
  float pixels = min(RADIUS / z * size.y / (2.0 * lens.y), size.y * 0.3); int cell = (p.x & 3) * 4 + (p.y & 3);
  float turn = (float((cell * 7 + 3) % 16) + 0.5) / 16.0, jitter = (float((cell * 11 + 5) % 16) + 0.5) / 16.0, seen = 0.0;
  for (int s = 0; s < SLICES; s++) {
    float phi = (float(s) + turn) / float(SLICES) * PI; vec3 dir = vec3(cos(phi), sin(phi), 0), od = dir - dot(dir, v) * v, axis = normalize(cross(od, v)), pn = n - axis * dot(n, axis);
    float len = length(pn), cosN = clamp(dot(pn, v) / len, 0.0, 1.0), g = sign(dot(od, pn)) * acos(cosN); vec2 low = vec2(cos(g + PI / 2.0), cos(g - PI / 2.0)), h = low;
    for (int k = 0; k < STEPS; k++) {
      float q = (float(k) + jitter) / float(STEPS); vec2 o = round(dir.xy * max(q * q * pixels, float(k) + 1.0));
      vec3 da = at(c + o, at0(p + ivec2(o)), size) - P, db = at(c - o, at0(p - ivec2(o)), size) - P; float la = length(da), lb = length(db);
      h.x = max(h.x, mix(low.x, dot(da / la, v), clamp(2.0 - 2.0 * la / RADIUS, 0.0, 1.0))); h.y = max(h.y, mix(low.y, dot(db / lb, v), clamp(2.0 - 2.0 * lb / RADIUS, 0.0, 1.0)));
    }
    float h0 = -acos(clamp(h.y, -1.0, 1.0)), h1 = acos(clamp(h.x, -1.0, 1.0));
    seen += len * ((cosN + 2.0 * h0 * sin(g) - cos(2.0 * h0 - g)) + (cosN + 2.0 * h1 * sin(g) - cos(2.0 * h1 - g))) / 4.0;
  }
  color = vec4(clamp(seen / float(SLICES), 0.0, 1.0));
}`;
/** Evens out the grain, but not across edges. */
export const EVEN = /* glsl */ `${AHEAD}
uniform sampler2D src, ao; uniform int stride;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), top = textureSize(ao, 0) - 1; float z = texelFetch(src, p, 0).r, s = 0.0, w = 0.0;
  float gx = texelFetch(src, min(p + ivec2(1, 0), top), 0).r - z, hx = z - texelFetch(src, max(p - ivec2(1, 0), ivec2(0)), 0).r, gy = texelFetch(src, min(p + ivec2(0, 1), top), 0).r - z, hy = z - texelFetch(src, max(p - ivec2(0, 1), ivec2(0)), 0).r;
  vec2 slope = vec2(abs(gx) < abs(hx) ? gx : hx, abs(gy) < abs(hy) ? gy : hy);
  for (int y = -2; y <= 3 - stride; y++) for (int x = -2; x <= 3 - stride; x++) { ivec2 i = ivec2(x, y) * stride, q = clamp(p + i, ivec2(0), top); float e = texelFetch(src, q, 0).r - z - dot(slope, vec2(i)), k = exp(-abs(e) / (0.004 * z + 0.012)); s += texelFetch(ao, q, 0).r * k; w += k; }
  color = vec4(s / max(w, 1e-4));
}`;
/** What is bright, blurred: each step halves the picture. */
export const SPILL = /* glsl */ `
precision highp float; in vec2 at01; out vec4 color; uniform sampler2D src; uniform float first;
void main() {
  vec2 e = 1.0 / vec2(textureSize(src, 0)); vec3 c = vec3(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 q = texture(src, at01 + vec2(x, y) * e * 1.6).rgb; if (first > 0.5) q *= smoothstep(0.72, 1.0, max(q.r, max(q.g, q.b))); c += q * float((2 - abs(x)) * (2 - abs(y))) / 16.0; }
  color = vec4(c, 1);
}`;
export const FINISH = /* glsl */ `${AHEAD}
uniform sampler2D picture, depth, src, ao, spillA, spillB; uniform float strength;
void main() {
  vec2 P = at01 * vec2(textureSize(picture, 0)) - 0.5; ivec2 p = ivec2(P + 0.5), top = textureSize(src, 0) - 1; vec4 c = texture(picture, at01); float a = 1.0; // it may be smaller than the screen
  if (c.a > 0.004) {
    float d = texelFetch(depth, p, 0).r, z = metres(d), s = 0.0, w = 0.0; vec2 h = (P - 0.5) * 0.5, b = floor(h), t = h - b;
    for (int k = 0; k < 4; k++) { ivec2 o = ivec2(k & 1, k >> 1), q = clamp(ivec2(b) + o, ivec2(0), top); float g = ((o.x == 1 ? t.x : 1.0 - t.x) * (o.y == 1 ? t.y : 1.0 - t.y) + 0.02) / (abs(texelFetch(src, q, 0).r - z) / z + 0.002); s += texelFetch(ao, q, 0).r * g; w += g; }
    a = s / w; a = mix(1.0, a, c.a * strength);
  }
  // pale things throw light back into their corners, in their own colour; the picture is no longer linear, hence the root
  vec3 o = c.rgb * pow(vec3(a), mix(vec3(1.0), vec3(0.62), c.rgb)), glow = texture(spillA, at01).rgb * 0.5 + texture(spillB, at01).rgb * 0.5;
  color = vec4(1.0 - (1.0 - o) * (1.0 - glow * 0.16), 1.0);
}`;
