// Une moustache est trop fine pour avoir sa lumière cuite : elle prend celle du museau.
uniform vec4 muzzle;
uniform float fade;
void main() {
  dissolve(fade);
  gl_FragColor = vec4(0.744 * baked(muzzle), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
