// L'air éclairé sous l'abat-jour : plus dense vu dans son épaisseur, et vers l'ampoule.
uniform float fade;
varying vec3 vTo, vEye;
varying float vHigh;
void main() {
  float deep = abs(dot(normalize(vTo), normalize(vEye)));
  gl_FragColor = vec4(vec3(1.0, 0.8, 0.55) * 0.05 * deep * deep * vHigh * vHigh * fade, 1.0);
}
