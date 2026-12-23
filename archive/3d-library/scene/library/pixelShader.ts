export const pixelVertex = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/** Turns the small 3D picture into pixel art: dark outlines, a limited set of colours, ordered dots between them. */
export const pixelFragment = /* glsl */ `
uniform sampler2D picture;
uniform sampler2D depth;
uniform vec2 size;
uniform float near;
uniform float far;

float distanceAt(ivec2 p) {
  float d = texelFetch(depth, clamp(p, ivec2(0), ivec2(size) - 1), 0).x;
  return near * far / (far - d * (far - near));
}

float dots(ivec2 p) {
  int x = p.x & 3;
  int y = p.y & 3;
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[y * 4 + x]) + 0.5) / 16.0 - 0.5;
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec3 light = texelFetch(picture, p, 0).rgb;
  light = light / (1.0 + max(max(light.r, light.g), light.b) * 0.22);
  vec3 color = pow(clamp(light, 0.0, 1.0), vec3(1.0 / 2.2));

  float here = distanceAt(p);
  float nearest = min(min(distanceAt(p + ivec2(1, 0)), distanceAt(p - ivec2(1, 0))),
                      min(distanceAt(p + ivec2(0, 1)), distanceAt(p - ivec2(0, 1))));
  float edge = step(0.55, here - nearest);
  color *= 1.0 - 0.38 * edge;

  float levels = 20.0;
  color = floor(color * levels + 0.5 + dots(p) * 0.45) / levels;
  gl_FragColor = vec4(color, 1.0);
}`;
