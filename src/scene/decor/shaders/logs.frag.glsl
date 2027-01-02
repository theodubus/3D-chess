// Le bois, le fer et les braises, éclairés par les flammes toutes proches et par un peu de la pièce. Chaque point dit sa
// matière : 0 l'écorce, 1 le bois coupé, 2 le fer, 3 le laiton, 4 les braises.
varying float vKind;
varying vec3 vAt, vTo, vEye;
varying vec2 vUv;
uniform sampler2D bark;
uniform float time, fade, power, coals;
uniform vec3 flames[3];
uniform vec3 ember;
const float burnt = 0.62, ambient = 0.045, wide = 0.2, hot = 0.8;
float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { return 0.55 * noise(p) + 0.28 * noise(2.1 * p + 7.0) + 0.17 * noise(4.3 * p + 19.0); }
// Les morceaux d'un tas : la distance au plus proche, celle du suivant, et son tirage.
vec3 lumps(vec2 p) { vec2 i = floor(p); float a = 9.0, b = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = i + vec2(x, y); vec2 o = vec2(hash(vec3(c, 3.0)), hash(vec3(c, 9.0))); float d = length(c + 0.15 + 0.7 * o - p); if (d < a) { b = a; a = d; id = hash(vec3(c, 21.0)); } else if (d < b) b = d; }
  return vec3(a, b, id); }

void main() {
  dissolve(fade);
  vec3 n = normalize(vTo);
  if (!gl_FrontFacing) n = -n;
  float grain = fbm(vAt * vec3(38.0, 90.0, 90.0));
  float fine = fbm(vAt * 150.0);
  float middle = exp(-pow(abs(vAt.x) / wide, 2.4));
  vec3 ink; float glow = 0.0; float shiny = 0.0;
  if (vKind > 3.5) {
    // Un tas de morceaux de toutes tailles : gris de cendre au-dessus, rouges entre eux et là où le feu couve.
    vec2 spot = vAt.xz + 0.012 * (vec2(noise(vAt * 47.0), noise(vAt * 53.0 + 9.0)) - 0.5);
    vec3 big = lumps(spot * vec2(34.0, 46.0)), cell = lumps(spot * vec2(83.0, 97.0) + 7.0);
    float gap = max(1.0 - smoothstep(0.0, 0.28, big.y - big.x), 0.6 - 0.6 * smoothstep(0.0, 0.3, cell.y - cell.x));
    float heart = smoothstep(1.1, 0.1, length(vUv));
    float couve = smoothstep(0.35, 0.75, fbm(vec3(vAt.xz * 19.0, 0.07 * time)));
    float breath = 0.78 + 0.22 * sin(0.7 * time + 17.0 * big.z + 4.0 * grain);
    ink = mix(vec3(0.03, 0.025, 0.022), vec3(0.2, 0.185, 0.175), smoothstep(0.45, 0.9, 0.7 * fine + 0.45 * cell.z)) * (1.0 - 0.8 * gap);
    glow = heart * breath * (0.12 + 0.88 * couve) * (0.6 * gap + 0.95 * smoothstep(0.2, 0.95, big.z) * smoothstep(0.85, 0.3, fine) + 0.35 * gap * gap);
  } else if (vKind > 2.5) { ink = vec3(0.55, 0.38, 0.14); shiny = 1.0; }
  else if (vKind > 1.5) { ink = vec3(0.022) + 0.02 * fine; shiny = 0.3; }
  else {
    float rough = texture2D(bark, vUv).r;
    if (vKind > 0.5) {
      // Le bois coupé : des cernes au bout, du fil le long de la fente.
      float ring = vUv.y > 9.0 ? sin(95.0 * (vUv.y - 10.0) + 9.0 * grain) : sin(9.0 * grain + 260.0 * (vAt.y + vAt.z));
      ink = mix(vec3(0.34, 0.19, 0.085), vec3(0.5, 0.31, 0.15), 0.5 + 0.5 * ring) * (0.72 + 0.5 * grain);
    } else ink = vec3(0.17, 0.11, 0.075) * pow(rough * 2.0, 2.2) * (0.6 + 0.8 * grain);
    // Là où le feu a pris : du charbon craquelé, et du rouge au fond de ses fentes, surtout dessous.
    float low = 0.5 - 0.5 * n.y;
    float coal = clamp(burnt * (1.5 * middle + 0.35 * low + 1.1 * (grain - 0.5)) - 0.18, 0.0, 1.0);
    coal = smoothstep(0.12, 0.55, coal);
    // Les fentes du charbon suivent le fil du bois, serrées en travers, et ne luisent que par endroits.
    vec2 skin = vec2(vAt.x * 30.0, atan(n.y, n.z) * 2.6) + 2.4 * (vec2(noise(vAt * 41.0), noise(vAt * 37.0 + 4.0)) - 0.5);
    vec3 cell = lumps(skin);
    float here = smoothstep(0.46, 0.8, fbm(vAt * 17.0 + 3.0) + 0.3 * low - 0.1);
    float crack = pow(1.0 - smoothstep(0.0, 0.16, cell.y - cell.x), 1.6) * here;
    float ash = smoothstep(0.42, 0.9, 0.6 * fine + 0.4 * grain + 0.28 * n.y) * coal * 0.42;
    ink = mix(ink, vec3(0.018, 0.015, 0.014) * (1.0 + 2.0 * fine), coal);
    ink = mix(ink, vec3(0.2, 0.185, 0.175), ash);
    float breath = 0.7 + 0.3 * sin(0.8 * time + 11.0 * cell.z + 6.0 * grain);
    glow = coal * hot * breath * (crack * (0.3 + 0.8 * low) + 0.6 * low * low * here);
  }
  vec3 light = vec3(0.0);
  vec3 look = normalize(vEye - vAt);
  for (int k = 0; k < 3; k++) {
    vec3 way = flames[k] - vAt; float far = dot(way, way); way /= sqrt(far);
    float lit = max(0.0, 0.25 + 0.75 * dot(n, way)) / (far + 0.012);
    light += lit * (1.0 + shiny * 9.0 * pow(max(0.0, dot(n, normalize(way + look))), 26.0));
  }
  vec3 color = ink * (min(light, 42.0) * power * 0.0085 * ember + ambient * (0.55 + 0.45 * n.y));
  float heat = min(1.35, glow * coals);
  color += vec3(0.95, 0.13, 0.006) * heat + vec3(0.8, 0.34, 0.03) * heat * heat * 0.5;
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
