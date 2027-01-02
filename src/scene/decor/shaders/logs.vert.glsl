attribute float _kind;
varying float vKind;
varying vec3 vAt, vTo;
varying vec2 vUv;
// Où est l'œil, vu du foyer.
varying vec3 vEye;
void main() {
  vKind = _kind;
  vAt = position;
  vTo = normal;
  vUv = uv;
  vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
