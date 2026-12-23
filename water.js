// The pool in the hero, drawn flat like a screenprint.
//
// Light falls through a moving surface onto the floor. A fine sheet of light is pushed around by the tilt of the
// water above each point; where the sheet bunches up or folds over itself the floor is bright, which is what makes
// the net of lines in a real pool. The result is inked in three flat colors, and the name is drawn through the same
// tilt, so a ripple bends the letters as it passes.
//
// The real <h1> stays in the page for readers, search and selection; it is only made transparent while this runs.

const MAX = 8; // ripples alive at once

// The surface: eleven waves plus the ripples. slope() is how much the water tilts at a point, in CSS pixels, y up.
const SURFACE = `
uniform float t; uniform vec4 drops[${MAX}];
vec2 ripples(vec2 at) {
  vec2 s = vec2(0.);
  for (int i = 0; i < ${MAX}; i++) {
    vec4 d = drops[i];
    if (d.w <= 0.) continue;
    vec2 v = at - d.xy; float r = max(length(v), 1.), q = r - d.z * 260.;
    s += v / r * d.w * exp(-d.z * 1.5) * exp(-q * q / 2600.) * cos(q * .085);
  }
  return s;
}
vec2 waves(vec2 at) {
  vec2 p = at / 90., s = vec2(0.);
  p += .35 * sin(p.yx * vec2(.9, 1.1) + t * vec2(.21, -.17)); // breaks up the regularity of plain sine waves
  float a = .3, f = .62, th = .5;
  for (int i = 0; i < 11; i++) {
    vec2 k = vec2(cos(th), sin(th));
    s += a * k * cos(f * dot(k, p) + t * (.4 + .12 * float(i)) + float(i) * 1.7);
    a *= .9; f *= 1.17; th += 2.4;
  }
  return s;
}`;

// Each corner of the light sheet lands on the floor wherever the tilt of the water sends it.
const SHEET_VERT = `#version 300 es
precision highp float;
in vec2 p; uniform vec2 size; out vec2 from;
#define DEEP 115.
${SURFACE}
void main() {
  from = p;
  vec2 lands = p - waves(p) * DEEP - ripples(p) * 30.;
  gl_Position = vec4(lands / size * 2. - 1., 0., 1.);
}`;
// How much sheet has been squeezed into this pixel is how bright it is. Overlapping folds add up.
const SHEET_FRAG = `#version 300 es
precision highp float;
in vec2 from; uniform float px; out vec4 o;
void main() {
  vec2 x = dFdx(from), y = dFdy(from);
  o = vec4(vec3(abs(x.x * y.y - x.y * y.x) / (px * px) * .125), 1.);
}`;

const FULL = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const TILT = `#version 300 es
precision highp float;
uniform float px; out vec4 o;
${SURFACE}
void main() {
  vec2 at = gl_FragCoord.xy * px;
  o = vec4(clamp(ripples(at) * .5, -.5, .5) + 128. / 255., clamp(waves(at) * .2, -.5, .5) + 128. / 255.);
}`;

// The sheet is made of flat triangles; a small blur, at the light's own resolution, hides their edges.
const SOFTEN = `#version 300 es
precision highp float;
uniform sampler2D light; out vec4 o;
void main() {
  vec2 one = 1. / vec2(textureSize(light, 0)), uv = gl_FragCoord.xy * one; float v = 0.;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++)
    v += textureLod(light, uv + vec2(x, y) * one * 2.2, 1.3).r * float((3 - abs(x)) * (3 - abs(y)));
  o = vec4(vec3(v / 81.), 1.);
}`;

const INK = `#version 300 es
precision highp float;
#define LINE 1.45
#define CORE 2.6
uniform sampler2D light, tilt, word; uniform vec2 size; uniform float dpr, give; uniform vec4 box, calm;
uniform vec3 base, line, core, letter;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / size, css = gl_FragCoord.xy / dpr;
  float v = texture(light, uv).r * 8., aa = fwidth(v) * .7 + .02;
  // Fewer lines behind the small text and the nav, so they always sit on nearly flat color.
  vec2 e = smoothstep(calm.xy - 160., calm.xy + 20., css) * (1. - smoothstep(calm.zw - 20., calm.zw + 160., css));
  float quiet = 1. - .85 * max(e.x * e.y, smoothstep(size.y / dpr - 96., size.y / dpr - 50., css.y));
  vec3 c = mix(base, line, smoothstep(LINE - aa, LINE + aa, v) * quiet);
  // The brightest tint is held back behind the name, so the letters keep their contrast.
  vec2 n = smoothstep(box.xy - 20., box.xy + 60., css) * (1. - smoothstep(box.xy + box.zw - 60., box.xy + box.zw + 20., css));
  c = mix(c, core, smoothstep(CORE - aa, CORE + aa, v) * quiet * quiet * (1. - .95 * n.x * n.y));
  vec4 b = texture(tilt, uv) - 128. / 255.;
  vec2 w = (css + (b.xy * 36. + b.zw * 9.) * give - box.xy) / box.zw;
  if (w.x > 0. && w.y > 0. && w.x < 1. && w.y < 1.) c = mix(c, letter, texture(word, w).a);
  o = vec4(c, 1.);
}`;

const rgb = css => { const c = new Option(); c.style.color = css; document.body.append(c); const m = getComputedStyle(c).color.match(/[\d.]+/g); c.remove(); return m.slice(0, 3).map(v => v / 255); };

export function water(host, { word, calm }) {
  const canvas = document.createElement('canvas');
  // Safari's engine can lose a WebGL canvas from the screen (after a rotation, or when it is drawn only once), and the
  // name with it. There, each finished frame is copied to an ordinary canvas, which stays put.
  const copy = navigator.vendor.startsWith('Apple') ? document.createElement('canvas').getContext('2d') : null;
  const view = copy ? copy.canvas : canvas;
  view.className = 'water';
  view.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  const float = gl?.getExtension('EXT_color_buffer_float'); // smoother edges where the GPU allows it
  if (!gl) return null; // the flat colour underneath and the real heading are already there

  const program = (vert, frag) => {
    const pr = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(pr, s);
    }
    gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
    const at = {}; // uniform locations by name
    for (let i = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i--;) { const { name } = gl.getActiveUniform(pr, i); at[name] = gl.getUniformLocation(pr, name); }
    return { ...at, use: () => gl.useProgram(pr) };
  };
  let sheet, tilt, soften, ink;
  try { sheet = program(SHEET_VERT, SHEET_FRAG); tilt = program(FULL, TILT); soften = program(FULL, SOFTEN); ink = program(FULL, INK); } catch (e) { console.warn('water:', e.message); return null; }
  const full = gl.createBuffer(), corners = gl.createBuffer(), order = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, full);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  const texture = () => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    return t;
  };
  const lightTex = texture(), tiltTex = texture(), softTex = texture(), wordTex = texture(), fbo = gl.createFramebuffer();

  const PX = 2, PAD = 260, CORNERS = 60000; // CSS pixels per light sample and of sheet beyond the edges; corners in the sheet
  let W = 0, H = 0, dpr = 1, lw = 0, lh = 0, box = [0, 0, 1, 1], quiet = [0, 0, 0, 0], colors = {}, drops = [], count = 0, give = 1;
  let running = false, visible = true, lost = false, frame = 0, clock = 12, last = 0;

  // The name, drawn exactly where the real heading's lines sit.
  function drawWord() {
    const o = view.getBoundingClientRect(), r = word.getBoundingClientRect(), pad = 40;
    box = [r.left - o.left - pad, H - (r.bottom - o.top) - pad, r.width + pad * 2, r.height + pad * 2];
    const c = document.createElement('canvas'), x = c.getContext('2d'), s = getComputedStyle(word);
    c.width = Math.ceil(box[2] * dpr); c.height = Math.ceil(box[3] * dpr);
    x.scale(dpr, dpr);
    give = Math.min(1, parseFloat(s.fontSize) / 200); // smaller letters bend less, so they stay readable
    x.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    if ('letterSpacing' in x) x.letterSpacing = s.letterSpacing;
    x.textBaseline = 'alphabetic'; x.fillStyle = '#fff';
    for (const span of word.children) {
      const b = span.getBoundingClientRect(), m = x.measureText(span.textContent);
      const asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
      x.save();
      x.translate(b.left - r.left + pad, b.top - r.top + pad + (b.height - asc - desc) / 2 + asc);
      x.scale(b.width / m.width, 1);
      x.fillText(span.textContent, 0, 0);
      x.restore();
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, wordTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  }
  function layout() {
    const r = host.getBoundingClientRect();
    W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 2);
    view.width = canvas.width = Math.round(W * dpr); view.height = canvas.height = Math.round(H * dpr);
    lw = Math.ceil(W / PX); lh = Math.ceil(H / PX);
    for (const tex of [lightTex, tiltTex, softTex]) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, lw, lh, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, lw, lh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    // The sheet of light: a plain grid of corners, joined into triangles.
    // The same number of them on any screen, so a big monitor costs no more than a laptop.
    const CELL = Math.max(5, Math.sqrt((W + PAD * 2) * (H + PAD * 2) / CORNERS));
    const nx = Math.ceil((W + PAD * 2) / CELL), ny = Math.ceil((H + PAD * 2) / CELL);
    const at = new Float32Array((nx + 1) * (ny + 1) * 2), tri = new Uint32Array(nx * ny * 6);
    let i = 0;
    for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { at[i++] = x * CELL - PAD; at[i++] = y * CELL - PAD; }
    i = 0;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const c = y * (nx + 1) + x, d = c + nx + 1;
      tri.set([c, c + 1, d, d, c + 1, d + 1], i); i += 6;
    }
    gl.bindTexture(gl.TEXTURE_2D, lightTex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    count = tri.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferData(gl.ARRAY_BUFFER, at, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tri, gl.STATIC_DRAW);
    const q = calm.getBoundingClientRect();
    quiet = [q.left - r.left, H - (q.bottom - r.top), q.right - r.left, H - (q.top - r.top)];
    const s = getComputedStyle(host);
    for (const k of ['base', 'line', 'core', 'letter']) colors[k] = rgb(s.getPropertyValue('--pool-' + k));
    drawWord();
    draw();
  }
  const from = (buffer, target, w, h) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? fbo : null);
    if (target) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    gl.viewport(0, 0, w, h);
  };
  function draw() {
    if (gl.isContextLost()) return;
    const d = new Float32Array(MAX * 4);
    drops.forEach((p, i) => d.set([p.x, H - p.y, p.age, p.amp], i * 4));
    const surface = pr => { pr.use(); gl.uniform1f(pr.t, clock); gl.uniform1f(pr.px, PX); gl.uniform4fv(pr['drops[0]'], d); };

    from(corners, lightTex, lw, lh);
    surface(sheet); gl.uniform2f(sheet.size, lw * PX, lh * PX);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    gl.disable(gl.BLEND);
    gl.bindTexture(gl.TEXTURE_2D, lightTex); gl.generateMipmap(gl.TEXTURE_2D);

    from(full, tiltTex, lw, lh);
    surface(tilt);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    from(full, softTex, lw, lh);
    soften.use(); gl.bindTexture(gl.TEXTURE_2D, lightTex); gl.uniform1i(soften.light, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    from(full, null, canvas.width, canvas.height);
    ink.use();
    [[softTex, 'light'], [tiltTex, 'tilt'], [wordTex, 'word']].forEach(([tex, name], i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(ink[name], i);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(ink.size, canvas.width, canvas.height); gl.uniform1f(ink.dpr, dpr); gl.uniform1f(ink.give, give);
    gl.uniform4fv(ink.box, box); gl.uniform4fv(ink.calm, quiet);
    for (const k in colors) gl.uniform3fv(ink[k], colors[k]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    copy?.drawImage(canvas, 0, 0);
  }
  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (now - last < 14) return; // 60 a second is plenty, also on a 144Hz screen
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    clock += dt;
    for (const p of drops) p.age += dt;
    drops = drops.filter(p => p.age < 3.2);
    draw();
  }
  const wake = () => {
    const go = running && visible && !lost && !document.hidden;
    cancelAnimationFrame(frame);
    if (go) { last = performance.now(); frame = requestAnimationFrame(tick); }
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(host);
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(layout).observe(host);
  // A lost context shows the plain hero instead of a frozen or black one.
  canvas.addEventListener('webglcontextlost', () => { lost = true; wake(); view.remove(); host.classList.remove('wet'); });

  host.prepend(view);
  layout();
  host.classList.add('wet');

  return {
    // x and y are viewport coordinates; amp is how hard the drop lands (0 to 1).
    drop(x, y, amp = .6) {
      if (!running) return;
      const r = view.getBoundingClientRect();
      if (drops.length === MAX) drops.shift();
      drops.push({ x: x - r.left, y: y - r.top, age: 0, amp });
    },
    // Off leaves one still frame of the pool on screen.
    play(on) { running = on; if (!on) { drops = []; draw(); } wake(); },
    repaint: layout,
  };
}
