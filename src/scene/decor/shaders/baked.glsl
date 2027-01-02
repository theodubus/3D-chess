// La lumière cuite : chaque octet garde la racine de ce qu'il vaut, pour que les plus sombres aient assez de nuances.
// Les trois premiers sont celle des lampes, le quatrième celle du feu seul, que sa couleur teinte et que son éclat dose.
uniform float flame, lamps;
uniform vec3 ember;
vec3 baked(vec4 kept) { return 4.0 * (kept.rgb * kept.rgb * lamps + kept.a * kept.a * flame * ember); }
