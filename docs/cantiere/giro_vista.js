// Giro del cantiere: vista a 360° con due immagini a confronto e una riga da trascinare. Lo stesso file sta nell'app di cantiere e in PVM-FEE-AI.
// Una sorgente è { img, tipo: 'sfera' | 'piana', yaw, pitch, fov, asp }. Angoli in gradi: yaw 0 = nord del modello (y+ nell'IFC), positivo verso est; pitch positivo in alto.
(() => {
  const G = Math.PI / 180, giro = (a) => ((a + 180) % 360 + 360) % 360 - 180;
  const base = (y, p) => { const sy = Math.sin(y * G), cy = Math.cos(y * G), sp = Math.sin(p * G), cp = Math.cos(p * G); return { f: [sy * cp, sp, -cy * cp], r: [cy, 0, sy], u: [-sy * sp, cp, cy * sp] }; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const angoli = (d) => { const n = Math.hypot(...d); return { yaw: Math.atan2(d[0], -d[2]) / G, pitch: Math.asin(d[1] / n) / G }; };
  const VS = 'attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;varying vec2 q;uniform vec2 T;uniform vec3 F,R,U;uniform float K,M;
    uniform sampler2D A,B;uniform vec4 Pa,Pb;uniform vec3 Fa,Ra,Ua,Fb,Rb,Ub;
    vec4 uno(sampler2D s,vec4 P,vec3 f,vec3 r,vec3 u,vec3 d){
      if(P.x<.5)return vec4(.86,.89,.88,1.);
      if(P.x<1.5){float y=atan(d.x,-d.z)-P.y;return texture2D(s,vec2(fract(y/6.2831853+.5),.5-asin(clamp(d.y,-1.,1.))/3.1415927));}
      float k=dot(d,f);vec2 v=vec2(dot(d,r)/k/P.z,dot(d,u)/k/P.w);
      if(k<=0.||abs(v.x)>1.||abs(v.y)>1.){float z=mod(floor((gl_FragCoord.x+gl_FragCoord.y)/9.),2.);return vec4(vec3(.80+.05*z),1.);}
      return texture2D(s,vec2(v.x*.5+.5,.5-v.y*.5));}
    void main(){vec3 d=normalize(F+q.x*T.x*R+q.y*T.y*U);float x=q.x*.5+.5;vec4 a=uno(A,Pa,Fa,Ra,Ua,d);
      if(M>0.){gl_FragColor=mix(a,uno(B,Pb,Fb,Rb,Ub,d),M);return;}
      gl_FragColor=x<K?a:uno(B,Pb,Fb,Rb,Ub,d);}`;

  function crea(box, o = {}) {
    const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
    if (!gl) throw new Error('Qui il confronto non si può mostrare: manca la grafica 3D.');
    const riga = document.createElement('div'), man = document.createElement('button'), ea = document.createElement('span'), eb = document.createElement('span');
    box.classList.add('gv'); riga.className = 'gv-r'; ea.className = 'gv-a'; eb.className = 'gv-b'; man.type = 'button'; man.textContent = '‹ ›'; man.setAttribute('aria-label', 'Sposta la riga fra le due immagini: frecce a sinistra e a destra'); riga.append(man); box.append(cv, ea, eb, riga); cv.tabIndex = 0; cv.setAttribute('role', 'img');
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); const lp = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
    const L = {}, u = (n) => (L[n] ??= gl.getUniformLocation(pr, n)), MAX = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const S = { a: null, b: null, yaw: 0, pitch: 0, fov: 75, taglio: 0.5, mix: 0, segni: [] }, tex = {};
    let chiusa = false, coda = 0; const segni = document.createElement('div'); segni.className = 'gv-s'; box.append(segni);
    const metti = (k, s, nome = '') => {
      S[k] = s; (k === 'a' ? ea : eb).textContent = nome; if (!s) { rifai(); return; }
      if (tex[k]?.img !== s.img) {
        if (tex[k]) gl.deleteTexture(tex[k].t); const t = gl.createTexture(); let im = s.img; const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, m = Math.min(1, MAX / Math.max(w, h));
        if (m < 1) { const c = document.createElement('canvas'); c.width = w * m; c.height = h * m; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im = c; }
        gl.activeTexture(k === 'a' ? gl.TEXTURE0 : gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        for (const [n, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
        tex[k] = { t, img: s.img };
      } rifai();
    };
    const tan = () => { const w = box.clientWidth || 1, h = box.clientHeight || 1, m = Math.min(w, h), t = Math.tan(S.fov * G / 2); return [t * w / m, t * h / m]; };
    function disegna() {
      coda = 0; if (chiusa) return; const d = Math.min(2, devicePixelRatio || 1), w = Math.round(box.clientWidth * d), h = Math.round(box.clientHeight * d); if (!w || !h) return;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h);
      const B = base(S.yaw, S.pitch), due = S.a && S.b; gl.uniform2fv(u('T'), tan()); gl.uniform3fv(u('F'), B.f); gl.uniform3fv(u('R'), B.r); gl.uniform3fv(u('U'), B.u); gl.uniform1f(u('K'), due ? S.taglio : S.a ? 2 : -1); gl.uniform1f(u('M'), due ? S.mix : 0); gl.uniform1i(u('A'), 0); gl.uniform1i(u('B'), 1);
      for (const [k, n] of [['a', 'a'], ['b', 'b']]) { const s = S[k], b = base(s?.yaw || 0, s?.pitch || 0), t = Math.tan((s?.fov || 65) * G / 2); gl.uniform4f(u('P' + n), !s ? 0 : s.tipo === 'piana' ? 2 : 1, (s?.yaw || 0) * G, t, t / (s?.asp || 1.33)); gl.uniform3fv(u('F' + n), b.f); gl.uniform3fv(u('R' + n), b.r); gl.uniform3fv(u('U' + n), b.u); }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      riga.style.display = due && !S.mix ? '' : 'none'; riga.style.left = S.taglio * 100 + '%'; ea.style.display = ea.textContent && S.a ? '' : 'none'; eb.style.display = eb.textContent && S.b ? '' : 'none';
      segni.replaceChildren(...S.segni.map((s) => { const p = schermo(s.yaw, s.pitch), e = document.createElement(s.click ? 'button' : 'i'); if (!p) { e.hidden = true; return e; } e.style.left = p[0] + 'px'; e.style.top = p[1] + 'px'; e.style.background = s.colore || '#5c3d8c'; e.textContent = s.testo || ''; if (s.click) { e.type = 'button'; e.title = s.titolo || ''; e.setAttribute('aria-label', s.titolo || ''); e.onclick = s.click; } return e; }));
      o.vista?.(S);
    }
    const rifai = () => { if (!coda) coda = requestAnimationFrame(disegna); };
    const direzione = (x, y) => { const [tx, ty] = tan(), B = base(S.yaw, S.pitch), a = (x / box.clientWidth * 2 - 1) * tx, b = (1 - y / box.clientHeight * 2) * ty; return angoli([0, 1, 2].map((i) => B.f[i] + a * B.r[i] + b * B.u[i])); };
    const schermo = (yaw, pitch) => { const d = base(yaw, pitch).f, B = base(S.yaw, S.pitch), k = dot(d, B.f); if (k < 0.05) return null; const [tx, ty] = tan(), x = (dot(d, B.r) / k / tx + 1) / 2, y = (1 - dot(d, B.u) / k / ty) / 2; return x < 0 || x > 1 || y < 0 || y > 1 ? null : [x * box.clientWidth, y * box.clientHeight]; };
    const gira = (dx, dy) => { const [tx, ty] = tan(); S.yaw = giro(S.yaw - dx / box.clientWidth * 2 * Math.atan(tx) / G); S.pitch = Math.max(-88, Math.min(88, S.pitch + dy / box.clientHeight * 2 * Math.atan(ty) / G)); rifai(); };
    const zoom = (k) => { S.fov = Math.max(20, Math.min(110, S.fov * k)); rifai(); };
    // dito: gira; due dita o rotella: ingrandisce; tocco senza spostamento: sceglie un punto
    const D = new Map(); let mosso = 0, d0 = 0;
    cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); D.set(e.pointerId, [e.clientX, e.clientY]); if (D.size === 1) mosso = 0; else { mosso = 99; d0 = 0; } };
    cv.onpointermove = (e) => { const p = D.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; D.set(e.pointerId, [e.clientX, e.clientY]); if (D.size === 1) { mosso += Math.abs(dx) + Math.abs(dy); if (mosso > 6) gira(dx, dy); } else { const [a, b] = [...D.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0) zoom(d0 / n); d0 = n; } };
    cv.onpointerup = cv.onpointercancel = (e) => { const c = D.delete(e.pointerId); d0 = 0; if (c && e.type === 'pointerup' && mosso <= 6 && !D.size && o.tocco) { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; o.tocco(direzione(x, y), S.a && S.b ? (x / r.width < S.taglio ? 'a' : 'b') : S.a ? 'a' : 'b'); } };
    cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });
    cv.onkeydown = (e) => { const k = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key]; if (k) { e.preventDefault(); gira(...k); } else if (e.key === '+') zoom(0.9); else if (e.key === '-') zoom(1.1); };
    man.onpointerdown = (e) => { man.setPointerCapture(e.pointerId); man.onpointermove = (m) => { const r = box.getBoundingClientRect(); S.taglio = Math.max(0, Math.min(1, (m.clientX - r.left) / r.width)); rifai(); }; }; man.onpointerup = man.onpointercancel = () => { man.onpointermove = null; };
    man.onkeydown = (e) => { const k = { ArrowLeft: -0.05, ArrowRight: 0.05 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); S.taglio = Math.max(0, Math.min(1, S.taglio + k)); rifai(); } };
    const ro = new ResizeObserver(rifai); ro.observe(box);
    return { S, metti, rifai, direzione, zoom, guarda(yaw, pitch = 0) { S.yaw = giro(yaw); S.pitch = Math.max(-88, Math.min(88, pitch)); rifai(); }, chiudi() { chiusa = true; ro.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); box.replaceChildren(); } };
  }
  const CSS = `.gv{position:relative;overflow:hidden;background:#dbe3e0;touch-action:none;user-select:none;-webkit-user-select:none}.gv canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none;outline-offset:-3px}
.gv-r{position:absolute;top:0;bottom:0;width:0;border-left:3px solid #fff;margin-left:-1.5px;filter:drop-shadow(0 0 2px rgba(0,0,0,.6));pointer-events:none}.gv-r button{all:unset;position:absolute;left:-1.5px;top:50%;transform:translate(-50%,-50%);width:50px;height:50px;border-radius:50%;background:#fff;color:#0c3a5b;font:700 17px/50px system-ui,sans-serif;text-align:center;cursor:ew-resize;pointer-events:auto;touch-action:none}.gv-r button:focus-visible{outline:3px solid #257de0}
.gv-a,.gv-b{position:absolute;top:10px;padding:4px 11px;border-radius:20px;color:#fff;font:650 14px/1.35 system-ui,sans-serif;pointer-events:none;max-width:45%}.gv-a{left:10px;background:#0c3a5b}.gv-b{right:10px;background:#5c3d8c}
.gv-s{position:absolute;inset:0;pointer-events:none;overflow:hidden}.gv-s>*{all:unset;box-sizing:border-box;position:absolute;transform:translate(-50%,-50%);min-width:26px;height:26px;padding:0 5px;border-radius:13px;border:2px solid #fff;color:#fff;font:700 13px/22px system-ui,sans-serif;text-align:center;box-shadow:0 1px 4px rgba(0,0,0,.4)}.gv-s>button{pointer-events:auto;cursor:pointer}.gv-s [hidden]{display:none}`;
  window.GiroVista = { crea, CSS, giro, angoli, dir: (y, p) => base(y, p).f, distanza: (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(base(a.yaw, a.pitch).f, base(b.yaw, b.pitch).f)))) / G };
})();
