// Trois langues de feu, du rouge au jaune, d'un bruit qui monte ; une langue trop haute s'efface avant le bord.
varying vec2 vUv;
uniform float time, power, seed, fade;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + seed) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
void main() {
  float x = 2.0 * vUv.x - 1.0, t = 1.25 * time;
  float n = 0.6 * noise(vec2(x * 3.2, vUv.y * 2.6 - t)) + 0.4 * noise(vec2(x * 7.0, vUv.y * 5.5 - 1.7 * t));
  float tongues = 0.62 + 0.38 * sin(x * 7.5 + seed + 0.6 * sin(t));
  float height = (1.0 - x * x) * tongues * (0.55 + 0.75 * n);
  float body = smoothstep(0.0, 0.4, height - vUv.y * 0.92);
  vec3 color = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.72, 0.25), smoothstep(0.1, 0.75, body * (1.15 - vUv.y)));
  gl_FragColor = vec4(color * body * smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.72, vUv.y) * power * fade, 1.0);
}
