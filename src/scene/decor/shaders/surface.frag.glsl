uniform sampler2D map;
uniform vec4 room;
uniform vec3 night;
uniform float fade, lid;
varying vec3 vInk, vLight, vAt;
varying vec2 vUv;
#ifdef FLOOR
uniform vec4 shown;
uniform vec2 hearth;
uniform vec3 pane;
uniform float paneX;
float within(float at, float wide, float soft) { return 1.0 - smoothstep(wide - soft, wide + soft, abs(at)); }

// Le feu et la fenêtre dans le vernis, d'autant plus flous qu'ils sont loin, et plus vifs en regard rasant.
vec3 shine() {
  vec3 look = normalize(vAt - cameraPosition);
  float fresnel = 0.035 + 0.5 * pow(1.0 - abs(look.y), 4.0);
  float far = max(0.0, (hearth.x - vAt.x) / min(look.x, -0.001));
  vec2 hit = vec2(vAt.z + far * look.z, -far * look.y);
  float soft = 0.1 + 0.22 * far;
  vec3 light = (look.x < 0.0 ? 1.0 : 0.0) * shown.x * hearth.y * flame * ember * within(hit.x, 0.26, soft) * within(hit.y - 0.5, 0.17, soft + 0.1) * 0.3 / (0.3 + soft);
  far = max(0.0, (-room.y - vAt.z) / min(look.z, -0.001));
  hit = vec2(vAt.x + far * look.x, -far * look.y);
  soft = 0.06 + 0.2 * far;
  light += (look.z < 0.0 ? 1.0 : 0.0) * shown.z * pane * within(hit.x - paneX, 0.62, soft) * within(hit.y - 1.6, 0.62, soft + 0.05) * 0.4 / (0.4 + soft);
  return fresnel * light;
}
#endif

void main() {
#ifndef FLOOR
  dissolve(fade);
#endif
  vec3 color = vInk * vLight;
#ifdef MAP
  color *= texture2D(map, vUv).rgb;
#endif
#ifdef FLOOR
  color += shine();
#endif
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // La pièce n'a pas de bord : le sol se perd autour d'elle, et le haut des murs dès qu'on les voit d'au-dessus.
#ifdef FLOOR
  float out_ = smoothstep(0.0, 1.0, length(max(vec2(0.0), abs(vAt.xz) - room.xy + 0.45)) / (room.w + 0.4));
  float veil = 1.0 - pow(1.0 - out_, 1.6);
#else
  float veil = lid * smoothstep(room.z - 0.6, room.z - 0.03, vAt.y);
#endif
  gl_FragColor.rgb = mix(gl_FragColor.rgb, night, veil);
}
