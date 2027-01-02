varying vec3 vTo, vEye;
varying float vHigh;
void main() {
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  vTo = normalMatrix * normal;
  vEye = -at.xyz;
  vHigh = uv.y;
  gl_Position = projectionMatrix * at;
}
