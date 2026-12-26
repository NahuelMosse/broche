// The laundry of the photograph moves with the wind: each garment is cut from the wall and sways from its pegs.
import { blowBrand } from './brand.js';

const SCENES = {
  // `right`: where the window cuts the picture. `laundry`: left, top, right and bottom of what hangs in it.
  // The wall goes on past the picture, mirrored from `wall`: its left and its top.
  wide: { size: [1536, 1024], right: 1392 / 1536, least: 0.93, top: 0.3, wall: [0, 0] },
  tall: { size: [1024, 1536], laundry: [0.065, 0.395, 0.935, 0.868], wall: [0, 0.08] },
};
const WIND = { calm: 1, gust: 2.6, eases: 1.4 };
const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;
const FRAGMENT = `#version 300 es
precision highp float; out vec4 color;
uniform sampler2D photo, wall, map; uniform vec2 view, size; uniform vec4 box; uniform vec2 origin; uniform float time, wind;
void main() {
  vec2 p = (vec2(gl_FragCoord.x, view.y - gl_FragCoord.y) - box.xy) / box.zw;
  vec2 at = 1. - abs(1. - (origin + abs(p - origin)));
  vec3 here = texture(map, at).rgb, seen = texture(wall, at).rgb;
  float hang = here.g * here.g;
  // From the last garment to the first, each with its own sway.
  for (float own = 2.; own >= 0.; own--) {
    float t = time * (1. + own * .13) + own * 2.1, gust = .55 + .45 * sin(t * .43) * sin(t * .29 + 1.7);
    float wave = p.x * 26. + hang * 5. - t * 1.9, fold = sin(wave) + .5 * sin(wave * 1.7 + t * .8), sway = sin(t * .8 - hang * 1.6);
    vec2 from = at - vec2(9. * gust * sway + 4.5 * fold * gust, -5. * gust * (1. + sway) + 2. * fold) * hang * wind / size;
    vec3 there = texture(map, from).rgb;
    float cloth = any(lessThan(p, origin)) ? 0. : there.r * smoothstep(.6, .4, abs(there.b * 2.55 - own));
    seen = mix(seen, texture(photo, from).rgb * (1. + .075 * wind * gust * hang * cos(wave)), cloth);
  }
  color = vec4(seen, 1);
}`;

function createProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  return (name) => gl.getUniformLocation(program, name);
}

async function loadScene(gl, name) {
  const images = await Promise.all(['photo', 'wall', 'map'].map(async (part) => {
    const image = new Image();
    image.src = `assets/${name}-${part}.webp`;
    await image.decode();
    return image;
  }));
  return images.map((image) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    for (const [key, value] of [['MIN_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) {
      gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${key}`], gl[value]);
    }
    return texture;
  });
}

// On a wide screen the picture is as tall as the window and its laundry stands on the right.
function placeOnRight({ size, right, least, top }, [width, height]) {
  const [w, h] = size.map((side) => (side * height) / (size[1] * least));
  return [width - w * right, (height - h) * top, w, h];
}

// On a phone the laundry is as large as it fits, whole, between the words and the button.
function placeBetween({ size, laundry: [left, top, right, bottom] }, [width], density) {
  const start = document.querySelector('.offer').getBoundingClientRect().bottom + window.scrollY + 10;
  const end = document.querySelector('.cta').getBoundingClientRect().top + window.scrollY - 6;
  const scale = Math.min(width / ((right - left) * size[0]), ((end - start) * density) / ((bottom - top) * size[1]));
  const [w, h] = size.map((side) => side * scale);
  return [width / 2 - (w * (left + right)) / 2, ((start + end) * density) / 2 - (h * (top + bottom)) / 2, w, h];
}

async function start(canvas) {
  const gl = canvas.getContext('webgl2');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!gl) return;
  const uniform = createProgram(gl);
  const wide = window.matchMedia('(min-width: 840px)');
  const scenes = {};
  let [wind, target, time, before] = [WIND.calm, WIND.calm, 0, performance.now()];
  ['photo', 'wall', 'map'].forEach((name, i) => gl.uniform1i(uniform(name), i));

  const frame = (now) => {
    requestAnimationFrame(frame);
    const name = wide.matches ? 'wide' : 'tall';
    scenes[name] ??= loadScene(gl, name).then((textures) => { scenes[name] = textures; });
    const passed = Math.min(0.05, (now - before) / 1000);
    before = now;
    if (!Array.isArray(scenes[name]) || window.scrollY > window.innerHeight) return;
    if (!still.matches) time += passed;
    wind += (target - wind) * Math.min(1, passed * WIND.eases);
    if (!still.matches) blowBrand(time, wind);
    const density = Math.min(2, window.devicePixelRatio);
    const view = [canvas.clientWidth, canvas.clientHeight].map((side) => Math.round(side * density));
    if (canvas.width !== view[0] || canvas.height !== view[1]) [canvas.width, canvas.height] = view;
    gl.viewport(0, 0, ...view);
    scenes[name].forEach((texture, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, texture); });
    gl.uniform2fv(uniform('view'), view);
    gl.uniform2fv(uniform('size'), SCENES[name].size);
    gl.uniform4fv(uniform('box'), name === 'tall' ? placeBetween(SCENES.tall, view, density) : placeOnRight(SCENES.wide, view));
    gl.uniform2fv(uniform('origin'), SCENES[name].wall);
    gl.uniform1f(uniform('time'), time);
    gl.uniform1f(uniform('wind'), still.matches ? 0 : wind);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  requestAnimationFrame(frame);

  // The laundry takes a gust when somebody is about to order.
  const cta = document.querySelector('.cta');
  for (const type of ['pointerenter', 'focus']) cta.addEventListener(type, () => { target = WIND.gust; });
  for (const type of ['pointerleave', 'blur']) cta.addEventListener(type, () => { target = WIND.calm; });
}

start(document.querySelector('.yard canvas'));
