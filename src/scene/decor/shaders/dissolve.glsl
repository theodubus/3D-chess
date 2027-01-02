// Un côté qui s'efface se crible de trous : cela ne demande ni tri, ni transparence.
void dissolve(float fade) {
  if (fade < 1.0 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) >= fade) discard;
}
