'use strict';
/* Refracting glass for the dock on the home page and the gallery arrows on app pages. Safari and Firefox
   cannot put an SVG lens in backdrop-filter, so what lies behind is painted into a texture, and a
   shader frosts the part under the glass and bends it along the rim. Where that isn't possible, or
   isn't ready yet, the plain CSS blur shows instead. */
(() => {
  if (matchMedia('(prefers-reduced-transparency: reduce)').matches) return;

  const VERTEX = `#version 300 es
void main(){vec2 c=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(c,0.,1.);}`;
  // A is the panel being covered, B the one sliding over it; `after` is the footer's colour.
  const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D A,B;uniform vec2 size,view,origin;uniform vec3 after;
uniform float ratio,width,radius,topA,topB,endB;
out vec4 color;
float box(vec2 p){vec2 q=abs(p)-vec2(width,size.y)*.5+radius;return length(max(q,0.))+min(max(q.x,q.y),0.)-radius;}
vec3 page(vec2 s,float lod){
  if(s.y>=endB)return after;
  if(s.y>=topB)return textureLod(B,vec2(s.x,s.y-topB)/view,lod).rgb;
  return textureLod(A,vec2(s.x,s.y-topA)/view,lod).rgb;
}
// a golden-angle spiral of samples: even frost without a second pass
vec3 soft(vec2 s,float r){
  vec3 sum=vec3(0.);float lod=log2(max(1.,r*.55));
  for(int i=0;i<16;i++){float k=float(i)+.5,g=k*2.39996;sum+=page(s+vec2(cos(g),sin(g))*r*sqrt(k/16.),lod);}
  return sum/16.;
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,size.y*ratio-gl_FragCoord.y)/ratio-size*.5;
  float d=box(p),cover=clamp(.5-d*ratio,0.,1.);
  if(cover<=0.){color=vec4(0.);return;}
  float band=min(22.,size.y*.36),t=clamp(1.+d/band,0.,1.);
  vec2 e=vec2(.5,0.),n=normalize(vec2(box(p+e)-box(p-e),box(p+e.yx)-box(p-e.yx))+1e-5);
  float bend=(1.-sqrt(max(0.,1.-t*t)))*band*2.1*min(1.,size.y/77.); // gentler on small glass
  vec2 s=origin+p;
  float frost=mix(6.,1.8,smoothstep(0.,.55,t));
  vec3 c=vec3(soft(s-n*bend*1.03,frost).r,soft(s-n*bend,frost).g,soft(s-n*bend*.97,frost).b);
  float l=dot(c,vec3(.2126,.7152,.0722));
  c=clamp(mix(vec3(l),c,1.45)*1.05,0.,1.);
  c=mix(c,vec3(1.),.13+.2*t*t*abs(n.y));
  color=vec4(c*cover,cover);
}`;
  const NAMES = ['A', 'B', 'size', 'view', 'origin', 'after', 'ratio', 'width', 'radius', 'topA', 'topB', 'endB'];

  // A canvas inside `glass` that draws the lens; `grow` is spare room on each side for it to widen.
  function createLens(glass, grow = 0) {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) return null;
    canvas.setAttribute('aria-hidden', 'true');
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn('glass:', gl.getProgramInfoLog(program)); return null; }
    gl.useProgram(program);
    const at = Object.fromEntries(NAMES.map(name => [name, gl.getUniformLocation(program, name)]));
    gl.uniform1i(at.A, 0); gl.uniform1i(at.B, 1);
    glass.append(canvas);

    let radius = 0, until = 0, frame = 0;
    const lens = {
      gl, at, draw: null,
      show(on) {
        canvas.style.opacity = on ? 1 : 0;
        glass.style.backdropFilter = glass.style.webkitBackdropFilter = on ? 'none' : '';
        glass.style.backgroundColor = on ? 'transparent' : '';
      },
      fit() {
        const ratio = Math.min(devicePixelRatio || 1, 2), width = glass.offsetWidth + grow * 2, height = glass.offsetHeight;
        const corner = getComputedStyle(glass).borderRadius, half = Math.min(glass.offsetWidth, height) / 2;
        radius = corner.endsWith('%') ? half : Math.min(half, parseFloat(corner));
        canvas.style.width = width + 'px'; canvas.style.height = height + 'px';
        canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      },
      upload(texture, source) {
        texture ||= gl.createTexture();
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return texture;
      },
      // `x` and `y` are the middle of the glass in the textures' own pixels.
      render({ a, b, width, height, x, y, topA, topB, endB }) {
        // Measure before any transform: the canvas is scaled along with the glass.
        const bar = glass.getBoundingClientRect(), tall = glass.offsetHeight, wide = bar.width * tall / bar.height;
        lens.show(true);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b);
        gl.uniform2f(at.size, canvas.offsetWidth, tall); gl.uniform2f(at.view, width, height);
        gl.uniform2f(at.origin, x, y);
        gl.uniform1f(at.ratio, canvas.width / canvas.offsetWidth); gl.uniform1f(at.width, wide); gl.uniform1f(at.radius, radius);
        gl.uniform1f(at.topA, topA); gl.uniform1f(at.topB, topB); gl.uniform1f(at.endB, endB);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      // Keep drawing for a moment after anything moves.
      wake(ms = 120) { until = Math.max(until, performance.now() + ms); frame ||= requestAnimationFrame(loop); },
      fail(error) { console.warn('glass:', error); lens.show(false); canvas.remove(); lens.draw = null; },
    };
    const loop = now => { frame = 0; if (lens.draw && !gl.isContextLost()) lens.draw(); if (now < until) frame = requestAnimationFrame(loop); };
    canvas.addEventListener('webglcontextlost', () => lens.fail('context lost'));
    return lens;
  }

  const rgba = text => { const [r, g, b, a = 1] = text.match(/[\d.]+/g).map(Number); return [r / 255, g / 255, b / 255, a]; };
  const loaded = img => img.complete && img.naturalWidth;
  const onTheme = run => new MutationObserver(run).observe(document.documentElement, { attributeFilter: ['data-theme'] });

  function dockGlass(dock) {
    const glass = dock.querySelector('.glass'), footer = document.querySelector('.home-footer'), lens = createLens(glass, 80);
    if (!lens) return;
    const { gl, at, wake } = lens;
    const panels = [...document.querySelectorAll('.panel')].map(el => ({ el, texture: null, stale: true }));
    const brush = document.createElement('canvas'), ctx = brush.getContext('2d', { alpha: false });
    const rounded = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };

    function paint(panel) {
      const { el } = panel, base = el.getBoundingClientRect(), W = base.width, H = base.height;
      const scale = Math.min(1.5, Math.sqrt(1.2e6 / (W * H)));
      brush.width = Math.round(W * scale); brush.height = Math.round(H * scale);
      ctx.setTransform(brush.width / W, 0, 0, brush.height / H, 0, 0);
      const style = getComputedStyle(el);
      ctx.fillStyle = style.backgroundColor; ctx.fillRect(0, 0, W, H);
      const place = node => { const r = node.getBoundingClientRect(); return [r.left - base.left, r.top - base.top, r.width, r.height]; };
      for (const img of el.querySelectorAll('.pics img')) {
        if (!img.offsetWidth || !loaded(img)) continue;
        const [x, y, w, h] = place(img), r = parseFloat(getComputedStyle(img).borderRadius) || 0;
        ctx.save();
        ctx.shadowColor = '#00000030'; ctx.shadowBlur = 60 * scale; ctx.shadowOffsetY = 24 * scale;
        ctx.fillStyle = '#888'; rounded(x, y, w, h, r); ctx.fill();
        ctx.restore(); ctx.save(); rounded(x, y, w, h, r); ctx.clip(); ctx.drawImage(img, x, y, w, h); ctx.restore();
      }
      const icon = el.querySelector('.ic'), mark = icon.firstElementChild;
      if (loaded(mark)) {
        const [x, y, w, h] = place(icon);
        ctx.save(); rounded(x, y, w, h, w * .225); ctx.clip(); ctx.drawImage(mark, ...place(mark)); ctx.restore();
      }
      ctx.fillStyle = ctx.strokeStyle = style.color; ctx.textBaseline = 'middle';
      const walk = document.createTreeWalker(el.querySelector('.tx'), NodeFilter.SHOW_TEXT), range = document.createRange();
      while (walk.nextNode()) {
        const node = walk.currentNode, font = getComputedStyle(node.parentElement);
        ctx.font = `${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
        for (const word of node.data.matchAll(/\S+/g)) {
          range.setStart(node, word.index); range.setEnd(node, word.index + word[0].length);
          const lines = range.getClientRects();
          if (lines.length !== 1) continue; // unspaced Japanese wraps inside a word; the dock sits well below it
          const { left, top, width, height } = lines[0];
          if (width) ctx.fillText(word[0], left - base.left, top - base.top + height / 2, width);
        }
      }
      const [x, y, w, h] = place(el.querySelector('.st'));
      ctx.lineWidth = 2; rounded(x + 1, y + 1, w - 2, h - 2, h / 2); ctx.stroke();

      panel.texture = lens.upload(panel.texture, brush);
      panel.width = W; panel.height = H;
    }

    let job = 0;
    lens.draw = () => {
      if (!dock.classList.contains('on')) return;
      const bar = glass.getBoundingClientRect();
      let next = -1;
      panels.forEach((panel, i) => { panel.top = panel.el.getBoundingClientRect().top; if (panel.top < bar.bottom) next = i; });
      if (next < 0) return;
      const b = panels[next], a = panels[Math.max(0, next - 1)];
      if (!b.texture || !a.texture) { lens.show(false); return; }
      lens.render({ a: a.texture, b: b.texture, width: b.width, height: b.height, x: bar.left + bar.width / 2, y: bar.top + bar.height / 2,
        topA: a.top, topB: b.top, endB: b.top + b.height });
    };

    // Panels nearest the screen first, one at a time, so painting never holds up a scroll for long.
    function work() {
      job = 0;
      const distance = panel => Math.abs(panel.el.getBoundingClientRect().top);
      const panel = panels.filter(p => p.stale).sort((a, b) => distance(a) - distance(b))[0];
      if (!panel) return;
      panel.stale = false;
      try { paint(panel); } catch (error) { lens.fail(error); return; }
      wake(); job = setTimeout(work, 30);
    }
    const queue = () => { job ||= setTimeout(work, 80); };

    let viewWidth = innerWidth, viewHeight = panels[0].el.offsetHeight;
    const resized = () => {
      // iPhone browsers resize as their toolbar hides; only repaint when the panels really changed.
      if (innerWidth === viewWidth && panels[0].el.offsetHeight === viewHeight) { wake(); return; }
      viewWidth = innerWidth; viewHeight = panels[0].el.offsetHeight;
      lens.fit(); for (const panel of panels) panel.stale = true; queue(); wake();
    };
    const tone = () => { gl.uniform3f(at.after, ...rgba(getComputedStyle(footer).backgroundColor).slice(0, 3)); wake(); };

    addEventListener('scroll', () => wake(), { passive: true });
    addEventListener('resize', resized);
    new ResizeObserver(() => wake()).observe(glass);                                      // magnification
    new MutationObserver(() => wake(700)).observe(dock, { attributeFilter: ['class'] });   // sliding in
    onTheme(() => {
      for (const panel of panels) { gl.deleteTexture(panel.texture); panel.texture = null; panel.stale = true; }
      tone(); queue();
    });
    for (const panel of panels) {
      for (const img of panel.el.querySelectorAll('img')) {
        if (!loaded(img)) img.addEventListener('load', () => { panel.stale = true; queue(); }, { once: true });
      }
    }
    lens.fit(); tone();
    document.fonts.ready.then(queue);
  }

  // A gallery arrow: only the screenshots near it are painted, again each time they move.
  function arrowGlass(arrow) {
    const glass = arrow.querySelector('.glass'), page = document.querySelector('.detail'), row = arrow.parentElement.querySelector('.screenshots');
    const lens = createLens(glass);
    if (!lens) return;
    const { wake } = lens;
    const MARGIN = 40, brush = document.createElement('canvas'), ctx = brush.getContext('2d', { alpha: false });
    const items = [...row.children].map(el => ({ el, img: el.firstElementChild }));
    const spot = document.createElement('canvas'), dab = spot.getContext('2d', { willReadFrequently: true });
    spot.width = spot.height = 1;
    let texture = null, ground = '', checked = 0;
    // Black or white, whichever reads better on what is behind the middle of the glass.
    const contrast = (w, h) => {
      const side = w * .24;
      dab.drawImage(brush, (w - side) / 2, (h - side) / 2, side, side, 0, 0, 1, 1);
      const [red, green, blue] = dab.getImageData(0, 0, 1, 1).data, light = (red * .299 + green * .587 + blue * .114) / 255;
      // A wide margin between the two, so the colour doesn't flicker on mid tones.
      if (light > .56) arrow.style.color = '#111'; else if (light < .46) arrow.style.color = '#fff';
      else arrow.style.color ||= '#111';
    };
    lens.draw = () => {
      const box = glass.getBoundingClientRect();
      if (arrow.disabled || !box.width || box.top > innerHeight || box.bottom < 0) return;
      const left = box.left - MARGIN, top = box.top - MARGIN, width = box.width + MARGIN * 2, height = box.height + MARGIN * 2;
      const w = Math.round(width * 1.5), h = Math.round(height * 1.5);
      if (brush.width !== w || brush.height !== h) { brush.width = w; brush.height = h; }
      ctx.setTransform(w / width, 0, 0, h / height, 0, 0);
      ctx.fillStyle = ground; ctx.fillRect(0, 0, width, height);
      for (const { el, img } of items) {
        const r = el.getBoundingClientRect();
        if (!r.width || !loaded(img) || r.right < left || r.left > left + width || r.bottom < top || r.top > top + height) continue;
        ctx.save(); ctx.beginPath(); ctx.roundRect(r.left - left, r.top - top, r.width, r.height, parseFloat(getComputedStyle(el).borderRadius) || 0); ctx.clip();
        ctx.drawImage(img, r.left - left, r.top - top, r.width, r.height); ctx.restore();
      }
      try {
        texture = lens.upload(texture, brush);
        if (performance.now() - checked > 90) { checked = performance.now(); contrast(w, h); }
      } catch (error) { lens.fail(error); return; }
      lens.render({ a: texture, b: texture, width, height, x: width / 2, y: height / 2, topA: 0, topB: 1e6, endB: 1e6 });
    };
    const tone = () => {
      ground = getComputedStyle(page).backgroundColor; wake();
    };
    addEventListener('scroll', () => wake(), { passive: true });
    row.addEventListener('scroll', () => wake(), { passive: true });
    for (const { img } of items) if (!loaded(img)) img.addEventListener('load', () => wake(), { once: true });
    for (const type of ['pointerenter', 'pointerleave']) arrow.addEventListener(type, () => wake(400)); // it grows a little
    new ResizeObserver(() => { if (glass.offsetWidth) { lens.fit(); wake(); } }).observe(glass);
    addEventListener('resize', () => wake());
    new MutationObserver(() => wake(400)).observe(arrow, { attributeFilter: ['disabled'] });
    onTheme(tone);
    tone();
  }

  const dock = document.querySelector('.dock');
  if (dock) dockGlass(dock);
  // Each arrow gets its lens when its row first comes near; phones swipe and have no arrows.
  const near = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) { near.unobserve(target); target.querySelectorAll('.arrow').forEach(arrow => arrow.offsetWidth && arrowGlass(arrow)); }
    }
  }, { rootMargin: '300px' });
  document.querySelectorAll('.strip').forEach(strip => near.observe(strip));
})();
