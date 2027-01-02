// La peau, puis son poil en couches minces l'une sur l'autre : chaque copie est une couche.
attribute vec4 _light;
attribute vec3 _flow;
attribute vec2 _hair;
uniform float swell, layers;
varying vec3 vLight, vAt, vAlong;
varying vec2 vUv;
varying float vHigh, vRim, vLong;
void main() {
  float high = float(gl_InstanceID) / (layers - 1.0);
  vec3 to = normalize(normal), at = position + to * _hair.y * swell;
  // Chaque brin sort de la peau, puis se couche dans le sens du poil.
  at += (to * high * (1.0 - 0.42 * high) + _flow * (0.30 * high + 0.80 * high * high)) * _hair.x * LONGEST;
  vec4 p = modelMatrix * vec4(at, 1.0);
  vLight = 1.2 * baked(_light);
  vHigh = high; vUv = uv; vLong = _hair.x; vAt = p.xyz;
  vAlong = mat3(modelMatrix) * (to * (1.0 - 0.84 * high) + _flow * (0.30 + 1.60 * high));
  vRim = pow(1.0 - abs(dot(normalize(mat3(modelMatrix) * to), normalize(cameraPosition - p.xyz))), 2.0);
  gl_Position = projectionMatrix * viewMatrix * p;
}
