attribute vec4 color, _light;
varying vec3 vInk, vLight, vAt;
varying vec2 vUv;
#ifdef FLOOR
// La lumière du sol quand plus rien ne lui fait d'ombre autour.
attribute vec4 _open;
uniform vec4 shown, room;
uniform float cornered;
uniform vec2 nook;
float beside(float at, float wall) { return smoothstep(wall - 1.1, wall - 0.3, at); }
#endif

void main() {
  vec4 at = modelMatrix * vec4(position, 1.0);
  vAt = at.xyz;
  vUv = uv;
  vInk = color.rgb * color.rgb;
  vLight = baked(_light);
#ifdef FLOOR
  vec4 gone = (1.0 - shown) * vec4(beside(-at.x, room.x), beside(at.x, room.x), beside(-at.z, room.y), beside(at.z, room.y));
  float corner = (1.0 - cornered) * (1.0 - smoothstep(0.7, 1.2, distance(at.xz, nook)));
  vLight = mix(vLight, baked(_open), max(max(max(gone.x, gone.y), max(gone.z, gone.w)), corner));
#endif
  gl_Position = projectionMatrix * viewMatrix * at;
}
