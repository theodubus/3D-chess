uniform sampler2D map, marks;
uniform float fade;
uniform vec3 lamp;
varying vec3 vLight, vAt, vAlong;
varying vec2 vUv;
varying float vHigh, vRim, vLong;
vec3 hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
void main() {
  dissolve(fade);
  // Les brins d'une mèche se rejoignent vers leur pointe.
  vec2 spread = vUv * WIDE / LOCK, near = vec2(0.0); float least = 9.0; vec3 lock = vec3(0.5);
  for (int i = -1; i < 2; i += 1) for (int j = -1; j < 2; j += 1) { vec2 at = floor(spread) + vec2(i, j); vec3 h = hash(at + 7.0); vec2 to = at + 0.15 + 0.7 * h.xy - spread; float far = dot(to, to); if (far < least) { least = far; near = to; lock = h; } }
  vec2 root = vUv - near * (LOCK / WIDE) * 0.55 * vHigh * vHigh;
  vec2 cell = root * WIDE / STRAND, id = floor(cell);
  vec3 die = hash(id);
  // Plus fins qu'un point, les brins se fondent en leur moyenne au lieu de scintiller.
  vec2 step_ = fwidth(vUv) * WIDE / STRAND; float fine = 1.0 - smoothstep(0.35, 1.1, max(step_.x, step_.y)); die = mix(vec3(0.5), die, 0.25 + 0.75 * fine);
  float tall = (0.45 + 0.55 * die.x) * (0.72 + 0.38 * lock.z), bare = texture2D(marks, root).g;
  vec2 off = fract(cell) - 0.5 - 0.34 * (die.yz - 0.5);
  float wide = 0.68 * sqrt(max(0.0, 1.0 - vHigh / tall));
  float cover = vHigh == 0.0 ? 1.0 : mix(min(1.0, 2.6 * wide * wide), smoothstep(wide + 0.16, wide - 0.16, length(off)), fine) * step(vHigh, tall) * (1.0 - step(0.5, bare));
  if (cover < 0.08) discard;
  vec3 ink = texture2D(map, root).rgb;
  // Un brin est clair ou sombre ; un clair est gris au pied, doré plus haut, et souvent sombre à la pointe.
  float mark = texture2D(marks, root).r, dark = mix(mark, smoothstep(-0.16, 0.16, mark - 0.08 - 0.84 * mix(hash(id + 91.0).x, lock.y, 0.35)), 0.3 + 0.7 * fine), up = vHigh / tall, white = smoothstep(0.30, 0.62, ink.b);
  vec3 pale = ink * mix(mix(vec3(0.62, 0.60, 0.60), vec3(1.14, 1.08, 1.0), smoothstep(0.25, 0.7, up)), vec3(0.95), white);
  pale *= 1.0 - 0.55 * (1.0 - white) * smoothstep(0.78, 0.95, up) * step(0.55, die.z);
  vec3 tone = mix(pale, vec3(0.030, 0.021, 0.015) * (1.0 + 0.5 * up), dark * (1.0 - bare));
  // Au pied des brins, l'ombre des autres ; à leur pointe, la lumière, et un peu plus à contre-jour.
  float deep = mix(1.0, mix(0.34, 1.18, smoothstep(0.0, 0.9, vHigh)), smoothstep(0.02, 0.3, vLong) * (1.0 - bare));
  vec3 color = tone * vLight * deep * (0.78 + 0.18 * die.y + 0.28 * lock.x) * (1.0 + 0.8 * vRim * vHigh) * mix(0.74, 1.0, fine);
  // Le reflet court en travers des brins, comme sur un vrai pelage.
  vec3 along = normalize(vAlong), between = normalize(normalize(lamp - vAt) + normalize(cameraPosition - vAt));
  float across = dot(along, between); color += vLight * 0.034 * vHigh * (1.0 - bare) * pow(max(0.0, 1.0 - across * across), 24.0) * (0.6 + 0.8 * die.y);
  gl_FragColor = vec4(color, cover);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
