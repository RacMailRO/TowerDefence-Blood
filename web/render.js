// WebGL2: the visible part of the map, one instanced draw per sprite layer, and the tree tops in between.
const QUAD_VS = `#version 300 es
uniform vec4 view; out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1); uv=mix(view.xy,view.zw,p); gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1); }`;
const QUAD_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D tex; out vec4 o; void main(){ o=texture(tex,uv); }`;
// The ground, with light moving over water. `time` 0 keeps it still.
const LAND_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D tex, water; uniform vec2 world; uniform float time; out vec4 o;
float wave(vec2 p){ vec2 q=p*.021; float a=0.; for(int i=0;i<4;i++){ q+=vec2(sin(q.y*1.7+time*.55),cos(q.x*1.5-time*.45)); a+=sin(q.x+q.y); q*=1.22; } return a*.25; }
void main(){
  float w=texture(water,uv).r; vec2 p=uv*world;
  if(w<.02||time==0.){ o=texture(tex,uv); return; }
  float a=wave(p), b=wave(p+vec2(5.,3.)); vec2 bend=vec2(a-b,b)*w*3.2/world;
  o=texture(tex,uv+bend); o.rgb+=w*(vec3(.16,.20,.20)*smoothstep(.42,.95,a)-vec3(.02,.03,.03)*smoothstep(.3,-.6,a));
}`;
// Weather in front of everything: 1 snow, 2 dust, 3 leaves. Layers of drifting cells, one speck in each.
const SKY_FS = `#version 300 es
precision highp float; in vec2 uv; uniform vec2 size, origin; uniform float time, zoom; uniform int kind; out vec4 o;
float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
void main(){
  vec2 px=uv*size; vec3 c=vec3(0); float al=0.;
  for(int i=0;i<3;i++){
    float d=1.+float(i)*.55, cell=(kind==1?92.:kind==2?150.:kind==4?120.:330.)*(.7+.3*zoom)*d/1.4;
    vec2 v=kind==1?vec2(26.,62.):kind==2?vec2(210.,26.):kind==4?vec2(30.,24.):vec2(34.,40.);
    vec2 q=(px*(kind==1?1.:.9)+origin*zoom*(.75+.12*d)-v*time*d)/cell; q.x+=sin(time*.5+q.y*1.3+float(i)*2.)*.16; vec2 id=floor(q), f=fract(q)-.5; float r=h(id+float(i)*17.), r2=h(id+float(i)*17.+41.);
    vec2 at=(vec2(r,r2)-.5)*.6; float a;
    if(kind==1){ float s=(1.6+2.2*r)*d*.75/cell; a=smoothstep(s,s*.25,length(f-at))*.85; c+=vec3(1.)*a*(1.-al); }
    else if(kind==2){ vec2 g=(f-at)*vec2(.16,1.); a=smoothstep(.012,.002,length(g))*.30*step(.45,r); c+=vec3(.93,.78,.55)*a*(1.-al); }
    else if(kind==4){ bool hot=r2>.8; float s=(hot?1.5:1.4+2.*r)*d*.75/cell; a=smoothstep(s,s*.3,length(f-at))*(hot?.55+.45*sin(time*5.+r*40.):.5); c+=(hot?vec3(1.,.48,.10):vec3(.30,.28,.27))*a*(1.-al); }
    else { float t=time*(1.+r*2.)+r*6.28; vec2 g=mat2(cos(t),-sin(t),sin(t),cos(t))*(f-at)*cell; g.y/=.35+.65*abs(sin(t*1.7)); a=smoothstep(1.15,.75,length(g/vec2(5.4,3.1)))*step(.5,r)*.95; c+=mix(vec3(.80,.32,.06),vec3(.93,.66,.12),r2)*a*(1.-al); }
    al+=a*(1.-al);
  }
  o=vec4(c,al);
}`;
const SPRITE_VS = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c;
uniform vec4 rects[160]; uniform vec2 world; uniform vec4 view;
out vec2 uv; out vec4 ink; flat out vec2 rot; flat out vec2 how; out vec2 ground;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vec4 r=rects[int(c.x)]; uv=mix(r.xy,r.zw,q);
  rot=vec2(cos(a.w),sin(a.w)); vec2 d=(q-.5)*vec2(a.z,c.y); vec2 p=a.xy+vec2(d.x*rot.x-d.y*rot.y,d.x*rot.y+d.y*rot.x);
  ink=b; how=c.zw; ground=p/world; vec2 s=(ground-view.xy)/(view.zw-view.xy); gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0,1);
}`;
const SPRITE_FS = `#version 300 es
precision highp float; in vec2 uv; in vec4 ink; flat in vec2 rot; flat in vec2 how; in vec2 ground;
uniform sampler2D atlas, normals, shade; out vec4 o;
const vec3 SUN=vec3(-.622,-.485,.616);
void main(){
  vec4 t=texture(atlas,uv);                       // premultiplied
  if(how.y>1.5){ o=vec4(0,0,0,t.a*ink.a); return; }
  vec3 c=t.rgb;
  if(how.y>1.05){                                 // levels 5 and 6: the gold of level 4 turns violet or red
    float top=max(c.r,max(c.g,c.b))+1e-4, k=c.g/(c.r+1e-4), m=smoothstep(.25,.5,1.-c.b/top)*smoothstep(.5,.6,k)*(1.-smoothstep(1.02,1.12,k));
    c=mix(c,top*1.05*(how.y<1.15?vec3(.62,.24,1.):vec3(1.,.13,.09)),m);
  }
  c*=ink.rgb;
  if(how.y>.5){
    vec3 n=texture(normals,uv).xyz*2.-1.; n=normalize(vec3(n.x,-n.y,max(n.z,.05)));
    n.xy=vec2(n.x*rot.x-n.y*rot.y,n.x*rot.y+n.y*rot.x);
    float sun=texture(shade,ground).r;
    c*=vec3(.50,.55,.64)+vec3(1.22,1.10,.92)*max(dot(n,SUN),0.)*mix(.12,1.,sun);
  }
  c*=ink.a; float al=t.a*ink.a;
  o=vec4(min(c,vec3(1.5)),al*(1.-how.x));         // glow > 0 adds light instead of covering
}`;

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "shader");
  return p;
}
async function image(src) { const i = new Image(); i.src = src; try { await i.decode(); } catch { throw new Error(`${src} is missing`); } return i; }

export async function createRenderer(canvas, art, maxFloats) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("no-webgl2");
  const vao = gl.createVertexArray(), empty = gl.createVertexArray(), buf = gl.createBuffer();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, maxFloats * 4, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
  const quad = program(gl, QUAD_VS, QUAD_FS), land = program(gl, QUAD_VS, LAND_FS), air = program(gl, QUAD_VS, SKY_FS), at = (p, n) => gl.getUniformLocation(p, n), spr = program(gl, SPRITE_VS, SPRITE_FS);
  const most = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const upload = async (src, alpha) => {
    let im = await image(src); const k = most / Math.max(im.width, im.height);
    if (k < 1) im = await createImageBitmap(im, { resizeWidth: im.width * k | 0, resizeHeight: im.height * k | 0, resizeQuality: "high", premultiplyAlpha: "none" });
    gl.activeTexture(gl.TEXTURE0); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, alpha);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t;
  };
  const atlas = await upload(art.atlas, true), normals = await upload(art.normals, false);
  let map = [], world = [1, 1], sky = 0, sharp = 9;
  gl.useProgram(spr);
  gl.uniform4fv(gl.getUniformLocation(spr, "rects"), art.uv.uv.flatMap(([a, b, c, d]) => [a / art.uv.w, b / art.uv.h, c / art.uv.w, d / art.uv.h]));
  ["atlas", "normals", "shade"].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(spr, n), i + 1));
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, normals);
  const quadView = gl.getUniformLocation(quad, "view"), sprView = gl.getUniformLocation(spr, "view"), sprWorld = gl.getUniformLocation(spr, "world");
  gl.useProgram(quad); gl.uniform1i(gl.getUniformLocation(quad, "tex"), 0); gl.activeTexture(gl.TEXTURE0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(land); gl.uniform1i(at(land, "tex"), 0); gl.uniform1i(at(land, "water"), 4); const landAt = ["view", "world", "time"].map(n => at(land, n)), airAt = ["view", "size", "origin", "time", "zoom", "kind"].map(n => at(air, n));
  const full = (t, p = quad) => { gl.useProgram(p); gl.bindVertexArray(empty); gl.bindTexture(gl.TEXTURE_2D, t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); calls++; };
  const some = (from, to) => {
    if (to <= from) return;
    gl.useProgram(spr); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let i = 0; i < 3; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, from * 48 + i * 16);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from); calls++;
  };
  let calls = 0;
  return {
    /** Draw calls of the last frame. */
    get calls() { return calls; },
    /** The most screen pixels drawn per CSS pixel. */
    set sharpness(v) { sharp = v; },
    /** Swaps in another map's pictures and frees the previous ones. */
    async setMap(pics, size, weather) {
      const next = await Promise.all([upload(pics.map, false), upload(pics.canopy, true), upload(pics.shadow, false), upload(pics.water, false)]); sky = ["", "snow", "dust", "leaves", "ash"].indexOf(weather);
      map.forEach(t => gl.deleteTexture(t)); map = next; world = size;
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, map[2]); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, map[3]); gl.activeTexture(gl.TEXTURE0);
      gl.useProgram(spr); gl.uniform2f(sprWorld, ...world);
    },
    draw(cam, list, under, all, time) {
      calls = 0;
      const k = Math.min(devicePixelRatio, 3840 / cam.w, sharp), w = Math.round(cam.w * k), h = Math.round(cam.h * k);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const [x0, y0] = cam.toMap(0, 0), [x1, y1] = cam.toMap(cam.w, cam.h), v = [x0 / world[0], y0 / world[1], x1 / world[0], y1 / world[1]];
      gl.viewport(0, 0, w, h); gl.useProgram(quad); gl.uniform4f(quadView, ...v); gl.useProgram(spr); gl.uniform4f(sprView, ...v); gl.useProgram(land); gl.uniform4f(landAt[0], ...v); gl.uniform2f(landAt[1], ...world); gl.uniform1f(landAt[2], time % 3600);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, list.subarray(0, all * 12));
      full(map[0], land); some(0, under); full(map[1]); some(under, all);
      if (sky > 0 && time) { gl.useProgram(air); gl.uniform4f(airAt[0], 0, 0, 1, 1); gl.uniform2f(airAt[1], cam.w, cam.h); gl.uniform2f(airAt[2], cam.x, cam.y); gl.uniform1f(airAt[3], time % 3600); gl.uniform1f(airAt[4], cam.zoom); gl.uniform1i(airAt[5], sky); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); calls++; }
    },
  };
}
