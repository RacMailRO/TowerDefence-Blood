// WebGL2: the visible part of the map, one instanced draw per sprite layer, and the tree tops in between.
const QUAD_VS = `#version 300 es
uniform vec4 view; out vec2 uv, sc; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1); sc=vec2(p.x,1.-p.y); uv=mix(view.xy,view.zw,p); gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1); }`;
const LIT = `vec3 lit3(vec3 l){ l*=3.; float m=max(l.r,max(l.g,l.b)), over=max(m-1.05,0.); return l*(m-over+over/(1.+over*1.1))/max(m,1e-3); }
vec3 lit(sampler2D s, vec2 p){ return lit3(texture(s,p).rgb); }   // many lights together don't burn the picture out
`;
const QUAD_FS = `#version 300 es
precision highp float; in vec2 uv, sc; uniform sampler2D tex, light; out vec4 o;
${LIT}void main(){ o=texture(tex,uv); if(o.a>0.) o.rgb*=lit(light,sc); }`;
// What shines by itself at night: the brightest part of the picture of lamps and windows, over the ground.
const SHINE_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D tex; uniform float lamps; out vec4 o; void main(){ vec3 c=texture(tex,uv).rgb; o=vec4(max(c*c*3.-1.25,0.)*vec3(.9,.72,.5)*lamps,0.); }`;
// Light is added up in a small picture of its own, a third of its value so that it can go over white: daylight, then lamps, then whatever burns or flashes.
const LAMPS_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D tex; uniform float lamps; out vec4 o; void main(){ vec3 c=texture(tex,uv).rgb; o=vec4(c*c*lamps,0.); }`;
// Every glowing sprite of the list lights what is around it. Sprites of mode 3 are nothing but light: a beam forward, or a pool.
const GLOW_VS = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c;
uniform vec4 view; uniform vec2 world; uniform float lamps, gain; out vec2 at; flat out vec2 core; flat out float reach; flat out vec3 ink; flat out int beam;
void main(){
  float id=c.x; bool only=c.w>2.5; vec2 size=vec2(a.z,c.y); float k=0.; beam=0;
  if(only){ k=lamps; beam=id==63.?1:0; }
  else if(c.w<.5&&c.z>.45) k=id==61.?1.1:id==64.?1.4:id==66.?.7:id==63.?.35:id==59.||id==60.?.4:0.;
  if(!only) k*=gain;
  k*=b.a; if(k<=.004){ gl_Position=vec4(2.,2.,2.,1.); at=core=vec2(0); reach=1.; ink=vec3(0); return; }
  reach=only?min(size.x,size.y)*.5:(id==66.||id==63.?34.:70.)+min(size.x,size.y)*(id==66.?4.:1.7); core=only?vec2(0):id==61.||id==64.?vec2(0):size*.4; ink=min(b.rgb,vec3(1.3))*k;
  vec2 half_=beam==1?size*.5:core+reach, p=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*half_; at=beam==1?p/half_:p;
  float s=sin(a.w), q=cos(a.w); vec2 w=a.xy+vec2(p.x*q-p.y*s,p.x*s+p.y*q); vec2 v=(w/world-view.xy)/(view.zw-view.xy); gl_Position=vec4(v.x*2.-1.,1.-v.y*2.,0.,1.);
}`;
const GLOW_FS = `#version 300 es
precision highp float; in vec2 at; flat in vec2 core; flat in float reach; flat in vec3 ink; flat in int beam; out vec4 o;
void main(){
  float a;
  if(beam==1){ float f=at.x*.5+.5, wide=.10+.85*f; a=smoothstep(1.,.25,abs(at.y)/wide)*pow(1.-f,1.3)*smoothstep(0.,.06,f)*1.5; }
  else { float d=1.-min(length(max(abs(at)-core,0.))/reach,1.); a=d*d; }
  o=vec4(ink*a/3.,0.);
}`;
// The ground, with light moving over water. `time` 0 keeps it still.
const LAND_FS = `#version 300 es
precision highp float; in vec2 uv, sc; uniform sampler2D tex, water, light; uniform vec2 world; uniform float time, wet; out vec4 o;
${LIT}float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float wave(vec2 p){ vec2 q=p*.021; float a=0.; for(int i=0;i<4;i++){ q+=vec2(sin(q.y*1.7+time*.55),cos(q.x*1.5-time*.45)); a+=sin(q.x+q.y); q*=1.22; } return a*.25; }
void main(){
  float w=texture(water,uv).r; vec2 p=uv*world;
  vec4 warm=texture(light,sc); vec3 l=lit3(warm.rgb); vec2 at=uv; float heat=smoothstep(.2,.5,warm.r-warm.b);   // the air over a fire trembles
  if(heat>0.&&time>0.) at+=vec2(sin(p.y*.32+time*9.+sin(p.x*.11)*2.),.6*sin(p.x*.27+p.y*.21-time*11.))*heat*1.8/world;
  if(w<.02||time==0.){
    vec3 c=texture(tex,at).rgb;
    if(wet>0.){   // rain darkens the ground, and grey road holds puddles that mirror the sky and the lamps
      float hi=max(c.r,max(c.g,c.b)), grey=1.-smoothstep(.12,.34,(hi-min(c.r,min(c.g,c.b)))/max(hi,.02)), pool=smoothstep(.56,.70,n2(p*.017)*.65+n2(p*.06)*.35)*grey*(1.-smoothstep(.5,.75,hi))*wet;
      float ring=0.; if(pool>.02){ vec2 q=p/26., i=floor(q); float r=h(i), t=fract(time*.9+r*7.), d=length(fract(q)-.3-.4*vec2(r,h(i+9.))); ring=smoothstep(.07,.0,abs(d-t*.42))*(1.-t); }
      c=mix(c*(1.-.26*wet),vec3(.27,.33,.40)*(.75+.25*sin(p.x*.02+p.y*.03))+ring*.22,pool*.62);
    }
    o=vec4(c*l,1.); return;
  }
  float a=wave(p), b=wave(p+vec2(5.,3.)); vec2 bend=vec2(a-b,b)*w*3.2/world;
  o=texture(tex,at+bend); o.rgb+=w*(vec3(.16,.20,.20)*smoothstep(.42,.95,a)-vec3(.02,.03,.03)*smoothstep(.3,-.6,a)); o.rgb*=l;
}`;
// Only the tiles of the map that have something in them are drawn.
const TILES_VS = `#version 300 es
layout(location=0) in vec4 a; uniform vec4 view; out vec2 uv, sc;
void main(){ uv=mix(a.xy,a.zw,vec2(gl_VertexID&1,gl_VertexID>>1)); vec2 s=(uv-view.xy)/(view.zw-view.xy); sc=vec2(s.x,1.-s.y); gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0,1); }`;
// The tree tops. What is colourful is foliage and sways in gusts; grey roofs and rock stay put. `time` 0 keeps it still.
const LEAVES_FS = `#version 300 es
precision highp float; in vec2 uv, sc; uniform sampler2D tex, water, light; uniform vec2 world; uniform float time, gust; out vec4 o;
${LIT}void main(){
  vec2 at=uv; if(time>0.){
    vec4 m=textureLod(tex,uv,3.); if(m.a<.002){ o=vec4(0); return; } float hi=max(m.r,max(m.g,m.b)), leaf=smoothstep(.16,.42,(hi-min(m.r,min(m.g,m.b)))/max(hi,.02))*smoothstep(.02,.3,m.a)*(1.-texture(water,uv).g);
    vec2 p=uv*world; float blow=.55+.45*sin(p.x*.004-time*.7+sin(p.y*.003+time*.23)*2.);
    at+=vec2(sin(time*1.9+p.x*.021+p.y*.013)+.45*sin(time*4.3+p.y*.06+p.x*.03),.6*sin(time*1.6+p.y*.024-p.x*.011))*leaf*blow*gust/world;
  }
  o=texture(tex,at); if(o.a>0.) o.rgb*=lit(light,sc);
}`;
// Shadows of clouds drifting over the map, multiplied into the light so that everything wears them.
const CLOUDS_FS = `#version 300 es
precision highp float; in vec2 uv; uniform vec2 world; uniform float time, much; out vec4 o;
float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 p=uv*world/620.-vec2(time*.035,time*.014); float c=n2(p)*.6+n2(p*2.1+7.)*.28+n2(p*4.7+3.)*.12; o=vec4(mix(vec3(1.),vec3(.70,.74,.82),smoothstep(.50,.68,c)*much),1.); }`;
// Weather in front of everything: 1 snow, 2 dust, 3 leaves. Layers of drifting cells, one speck in each.
const SKY_FS = `#version 300 es
precision highp float; in vec2 uv; uniform vec2 size, origin; uniform float time, zoom; uniform vec3 day; uniform int kind; out vec4 o;
float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
void main(){
  // The specks hang over the map: where they are depends on the map alone, so they stay on course while it is moved or scaled.
  // Each layer has specks twice as far apart as the one before; those that get too crowded or too sparse at this zoom fade out.
  vec3 c=vec3(0); float al=0., base=kind==1?92.:kind==2?150.:kind==4?120.:330., big=.65+.35*min(zoom,2.);
  vec2 v=kind==1?vec2(24.,58.):kind==2?vec2(230.,28.):kind==4?vec2(33.,26.):vec2(38.,44.);
  for(int i=0;i<4;i++){
    float d=1.+float(i)*.18, near=zoom*(1.+.05*float(i)), wide=base*.4*exp2(float(i)), cell=wide*near, full=smoothstep(.25,.55,cell/base)*(1.-smoothstep(1.7,3.1,cell/base)); if(full<.01) continue;
    vec2 q=(origin+(uv-.5)*size/near-v*time*d)/wide+float(i)*vec2(.37,.71); q.x+=sin(time*.5+q.y*1.3+float(i)*2.)*.16; vec2 id=floor(q), f=fract(q)-.5; float r=h(id+float(i)*17.), r2=h(id+float(i)*17.+41.);
    vec2 at=(vec2(r,r2)-.5)*.6; float a;
    if(kind==1){ float s=(1.4+2.*r)*d*big/cell; a=smoothstep(s,s*.25,length(f-at))*.85*full; c+=vec3(1.)*a*(1.-al); }
    else if(kind==2){ vec2 g=(f-at)*vec2(.16,1.)*cell; a=smoothstep(1.7,.3,length(g))*.30*step(.45,r)*full; c+=vec3(.93,.78,.55)*a*(1.-al); }
    else if(kind==4){
      bool hot=r2>.74; float s=(hot?1.1+1.2*r:1.2+2.6*r*r)*d*big, w=time*(r-.5)*2.6+r2*6.28; vec2 g=mat2(cos(w),-sin(w),sin(w),cos(w))*(f-at-.12*vec2(sin(time*(.4+r)+r2*30.),cos(time*(.3+r2)+r*30.)))*cell; g.y/=.35+.65*abs(sin(time*(.8+r)+r2*9.));
      float l=length(g), edge=s*(.84+.34*g.x*g.y/max(l*l,.01)*(r*2.-1.)); a=smoothstep(edge,edge*.5,l);
      if(hot){ float k=pow(1.-fract(time*(.09+.1*r)+r2*7.),1.5)*(.72+.28*sin(time*(5.+8.*r)+r*40.)); a*=(.25+.75*k)*full; c+=(mix(mix(vec3(.22,.06,.03),vec3(1.,.30,.05),smoothstep(.1,.55,k)),vec3(1.,.78,.32),smoothstep(.6,1.,k*(1.4-l/s)))*a+vec3(1.,.28,.05)*exp(-l*l/(s*s*6.))*k*.3*full)*(1.-al); }
      else { a*=(.35+.4*r2)*full; c+=mix(vec3(.15,.14,.135),vec3(.44,.41,.39),clamp(.5+g.x/s*.5,0.,1.))*a*(1.-al); }
    }
    else { float t=time*(1.+r*2.)+r*6.28; vec2 g=mat2(cos(t),-sin(t),sin(t),cos(t))*(f-at)*cell/big; g.y/=.35+.65*abs(sin(t*1.7)); a=smoothstep(1.15,.75,length(g/vec2(5.4,3.1)))*step(.5,r)*.95*full; c+=mix(vec3(.80,.32,.06),vec3(.93,.66,.12),r2)*a*(1.-al); }
    al+=a*(1.-al);
  }
  o=vec4(c*(kind==4?vec3(1.):day),al);
}`;
// The weather of a wave, over everything: 1 fog, 2 rain, 3 sandstorm, 4 blizzard, 5 falling ash. `force` fades it in and out, `flash` is lightning.
const STORM_FS = `#version 300 es
precision highp float; in vec2 uv; uniform vec2 size, origin; uniform float time, zoom, force, flash; uniform vec3 day; uniform int kind; out vec4 o;
float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float cloud(vec2 p){ float a=0., k=.5; for(int i=0;i<4;i++){ a+=n(p)*k; p=p*2.03+7.; k*=.5; } return a; }
vec4 over(vec4 a, vec3 c, float al){ return vec4(a.rgb+c*al*(1.-a.a), a.a+al*(1.-a.a)); }
float streak(vec2 p, vec2 v, vec2 cell, float thick, float share){   // lines falling along v
  vec2 d=normalize(v), q=vec2(dot(p,vec2(d.y,-d.x)),dot(p,d)-time*length(v))/cell; float col=floor(q.x), r=h(vec2(col,3.)); q.y+=r*9.; float row=floor(q.y); vec2 f=fract(q)-.5; float on=step(1.-share,h(vec2(col,row)+11.));
  return on*smoothstep(thick,thick*.2,abs(f.x+(r-.5)*.6))*smoothstep(.5,.1,abs(f.y));
}
// The same lines on the map at two sizes, one fading into the other as the zoom changes, so that they neither slide nor crowd.
float fall(vec2 p, vec2 v, vec2 cell, float thick, float share){
  float far=-log2(zoom), n=floor(far), k=exp2(n), t=far-n;
  return streak(p,v*k,cell*k,thick,share)*(1.-t)+(t>.01?streak(p,v*k*2.,cell*k*2.,thick,share)*t:0.);
}
// Ash: torn flakes that tumble and wander each its own way, and among them embers that flare up, cool and go out. heat says how alive the embers are here.
vec4 ashes(vec2 p, vec2 v, float cell, float big, float share, float heat){
  vec2 q=(p-v*time)/cell; q+=vec2(sin(time*.55+q.y*1.1),cos(time*.45+q.x*1.3))*.24; vec2 id=floor(q), f=fract(q)-.5; float r1=h(id+3.), r2=h(id+41.), r3=h(id+77.); if(r3>share) return vec4(0);
  vec2 at=(vec2(r1,r2)-.5)*.42+.14*vec2(sin(time*(.4+r1)+r2*40.),cos(time*(.4+r2)+r1*40.)); float t=time*(r1-.5)*3.+r2*6.28; vec2 g=mat2(cos(t),-sin(t),sin(t),cos(t))*(f-at)*cell; g.y/=.32+.68*abs(sin(time*(.7+r2)+r1*9.));
  float l=length(g), s=big*(.45+1.1*r2*r2); bool hot=r3<share*.42; if(hot) s*=.66; float edge=s*(.84+.34*g.x*g.y/max(l*l,.01)*(r1*2.-1.)+.22*(g.x*g.x-g.y*g.y)/max(l*l,.01)*(r2-.5)), on=smoothstep(edge,edge*.62,l);
  if(!hot){ vec3 c=mix(vec3(.17,.155,.15),vec3(.50,.47,.45),clamp(.5+g.x/s*.5+(r1-.5)*.5,0.,1.)); float al=on*(.45+.5*r1); return vec4(c*al,al); }
  float cool=fract(time*(.10+.12*r1)+r2), k=pow(1.-cool,1.6)*heat*(.7+.3*sin(time*(6.+9.*r1)+r2*30.)), core=1.-smoothstep(0.,edge,l);
  vec3 c=mix(vec3(.16,.05,.035),mix(vec3(.85,.13,.02),vec3(1.,.72,.26),smoothstep(.45,1.,k*(.55+.7*core))),smoothstep(.05,.4,k)); float halo=exp(-l*l/(s*s*7.))*k*.5;
  return vec4(c*on+vec3(1.,.30,.06)*halo*(1.-on),on);
}
vec4 ash(vec2 p, vec2 v, float cell, float big, float share, float heat){   // at two sizes, like fall()
  float far=-log2(zoom), n=floor(far), k=exp2(n), t=far-n; vec4 a=ashes(p,v*k,cell*k,big*k,share,heat)*(1.-t); return t>.01?a+ashes(p,v*k*2.,cell*k*2.,big*k*2.,share,heat)*t:a;
}
vec4 under(vec4 a, vec4 b){ return a+b*(1.-a.a); }
void main(){
  vec2 at=uv*size/zoom+origin; vec4 s=vec4(0);
  if(kind==1){ float c=cloud(at/420.+vec2(time*.05,time*.016)), d=cloud(at/170.-vec2(time*.03,-time*.04)); float a=smoothstep(.22,.78,c*.72+d*.32); s=over(s,vec3(.80,.84,.86),.16+.50*a); }
  else if(kind==2){ s=over(s,vec3(.62,.74,.86),fall(at,vec2(-190.,1050.),vec2(17.,150.),.075,.45)*.42); s=over(s,vec3(.62,.74,.86),fall(at+93.,vec2(-150.,820.),vec2(11.,95.),.09,.45)*.26); s=over(s,vec3(.035,.06,.10),.27); s=over(s,vec3(.5,.55,.6),cloud(at/500.+time*.05)*.08); }
  else if(kind==3){ float c=cloud(vec2(at.x/520.-time*.62,at.y/170.+sin(at.x/300.+time*.4)*.25)); s=over(s,vec3(.96,.82,.58),fall(at,vec2(900.,90.),vec2(15.,130.),.09,.45)*.38); s=over(s,vec3(.74,.53,.29),.26+.46*smoothstep(.25,.75,c)); }
  else if(kind==4){ float c=cloud(vec2(at.x/430.+time*.42,at.y/210.-time*.12)); s=over(s,vec3(1.),fall(at,vec2(-560.,330.),vec2(13.,34.),.16,.45)*.75); s=over(s,vec3(1.),fall(at+57.,vec2(-420.,300.),vec2(20.,40.),.15,.45)*.7); s=over(s,vec3(.86,.91,.96),.10+.40*smoothstep(.3,.75,c)); }
  else {
    float c=cloud(at/460.+vec2(time*.03,-time*.045)), z=cloud(at/620.-vec2(time*.05,-time*.02)+9.), heat=.35+1.25*smoothstep(.34,.62,z);
    s=ash(at,vec2(-34.,88.),50.,6.6,.72,heat); s=under(s,ash(at+31.,vec2(26.,52.),31.,4.2,.7,heat)); s=under(s,ash(at+77.,vec2(-70.,120.),92.,11.5,.5,heat)); s=under(s,ash(at+130.,vec2(48.,-64.),54.,4.8,.42,heat*1.2));
    s=over(s,vec3(.42,.12,.035),.30*smoothstep(.42,.74,z)); s=over(s,vec3(.13,.085,.075),.14+.40*smoothstep(.3,.75,c));
  }
  s.rgb*=day; s=mix(s,vec4(.80,.87,1.,1.),flash*.42); o=s*force;
}`;
const SPRITE_VS = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c;
uniform vec4 rects[200]; uniform vec2 world; uniform vec4 view;
out vec2 uv; out vec4 ink; flat out vec2 rot; flat out vec2 how; flat out float part; out vec2 ground, sc, local;
void main(){
  if(c.w>2.5){ gl_Position=vec4(2.,2.,2.,1.); return; }           // only light: see GLOW_VS
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); int id=int(c.x)%200, cut=int(c.x)/200; vec4 r=rects[id]; local=q; part=float(cut);
  // a piece of a model: 1 to 16 a sixteenth of the picture, 21 to 24 a quarter, 31 and up all of it with holes burnt through
  vec2 t=cut==0||cut>30?q:cut>20?(vec2((cut-21)%2,(cut-21)/2)+q)*.5:(vec2((cut-1)%4,(cut-1)/4)+q)*.25; uv=mix(r.xy,r.zw,t);
  rot=vec2(cos(a.w),sin(a.w)); vec2 d=(q-.5)*vec2(a.z,c.y); vec2 p=a.xy+vec2(d.x*rot.x-d.y*rot.y,d.x*rot.y+d.y*rot.x);
  ink=b; how=c.zw; if(c.w<.5&&c.z<.3&&(c.x==57.||c.x==58.||c.x==61.||c.x==65.||c.x==78.)) how.y=.3; if(c.w<.05&&(c.x==59.||c.x==60.)&&b.z<b.x*.5) how.y=.1;   // smoke, foam and rotors take the light too
  ground=p/world; vec2 s=(ground-view.xy)/(view.zw-view.xy); sc=vec2(s.x,1.-s.y); gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0,1);
}`;
const SPRITE_FS = `#version 300 es
precision highp float; in vec2 uv; in vec4 ink; flat in vec2 rot; flat in vec2 how; flat in float part; in vec2 ground, sc, local;
uniform sampler2D atlas, normals, shade, light; out vec4 o;
${LIT}float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
const vec3 SUN=vec3(-.622,-.485,.616);
void main(){
  vec4 t=texture(atlas,uv);                       // premultiplied
  if(how.y>.35&&how.y<.5) t*=smoothstep(0.,.7,1.-abs(local.y*2.-1.))*(.72+.28*cos(local.x*25.133));   // tracks: soft edges, a tread along them
  float ember=0., soot=1.;
  if(part>30.){       // holes with charred rims that glow while it burns
    vec2 p=local*vec2(9.,9.)+part*13.7; float k=n2(p)*.65+n2(p*2.3)*.35, gone=smoothstep(.27,.33,k); t*=gone; soot=.35+.65*smoothstep(.33,.58,k);
    ember=(1.-smoothstep(.33,.46,k))*.9+smoothstep(.62,.8,n2(p*.8+5.))*.55;
  } else if(part>0.){ // a jagged shard, hot along its torn edge
    vec2 q=local*2.-1.; float a=atan(q.y,q.x), edge=.66+.17*sin(a*3.+part*2.1)+.13*sin(a*5.+part*4.7); float d=edge-length(q); t*=smoothstep(0.,.12,d); soot=.5+.5*smoothstep(0.,.4,d); ember=1.-smoothstep(.05,.42,d);
  }
  if(how.y>1.5){ o=vec4(0,0,0,t.a*ink.a); return; }
  vec3 c=t.rgb;
  if(how.y>.05&&how.y<.15){   // fire: from white-hot through yellow and orange to dull red, by how dense it is and how much it has cooled
    float lum=t.r/max(t.a,.01), k=lum*(.42+ink.g*.75)*smoothstep(0.,.75,t.a)+.12*(n2(local*7.+ink.g*3.)-.5);
    c=t.a*mix(mix(vec3(.30,.035,.012),vec3(1.,.36,.05),smoothstep(.12,.42,k)),mix(vec3(1.,.74,.22),vec3(1.12,1.05,.82),smoothstep(.78,1.05,k)),smoothstep(.42,.78,k));
    o=vec4(c*ink.a,t.a*ink.a*(1.-how.x)); return;
  }
  if(how.y>1.05){                                 // levels 5 and 6: the gold of level 4 turns violet or red
    float top=max(c.r,max(c.g,c.b))+1e-4, k=c.g/(c.r+1e-4), m=smoothstep(.25,.5,1.-c.b/top)*smoothstep(.5,.6,k)*(1.-smoothstep(1.02,1.12,k));
    c=mix(c,top*1.05*(how.y<1.15?vec3(.44,.23,.72):vec3(.70,.13,.10))+pow(top,3.)*.22,m);
  }
  c*=ink.rgb;
  if(how.y>.5){
    vec3 n=texture(normals,uv).xyz*2.-1.; n=normalize(vec3(n.x,-n.y,max(n.z,.05)));
    n.xy=vec2(n.x*rot.x-n.y*rot.y,n.x*rot.y+n.y*rot.x);
    float sun=texture(shade,ground).r;
    c*=vec3(.50,.55,.64)+vec3(1.22,1.10,.92)*max(dot(n,SUN),0.)*mix(.12,1.,sun);
  }
  if(how.y>.2) c*=lit(light,sc);
  if(part>0.) c=c*soot+t.a*ember*how.x*mix(vec3(.75,.10,.015),vec3(1.,.55,.14),ember*how.x);
  c*=ink.a; float al=t.a*ink.a;
  o=vec4(min(c,vec3(1.5)),al*(part>0.?1.:1.-how.x));         // glow > 0 adds light instead of covering
}`;

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "shader");
  return p;
}
async function image(src) { const i = new Image(); i.src = src; try { await i.decode(); } catch { throw new Error(`${src} is missing`); } return i; }

/** One picture with two masks: water in red, houses (which the wind must not bend) in green. */
async function masks(src, world, houses) {
  const im = typeof src === "string" ? await image(src) : src, c = document.createElement("canvas"), g = c.getContext("2d"), k = im.width / world[0]; c.width = im.width; c.height = im.height;
  g.drawImage(im, 0, 0); g.globalCompositeOperation = "multiply"; g.fillStyle = "#f00"; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = "lighter"; g.fillStyle = "#0f0";
  for (const r of houses) { g.setTransform(k * Math.cos(r.rot), k * Math.sin(r.rot), -k * Math.sin(r.rot), k * Math.cos(r.rot), r.x * k, r.y * k); g.fillRect(-r.w / 2 - 16, -r.h / 2 - 16, r.w + 32, r.h + 32); }
  return c;
}

const TX = 64, TY = 36;
/** The tiles of the tree tops' picture that aren't empty, as corners from 0 to 1, with room for the wind. */
function filled(im) {
  const n = 4, w = TX * n, h = TY * n, c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, on = new Uint8Array(TX * TY);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const a = Math.floor((x + i) / n), b = Math.floor((y + j) / n); if (a >= 0 && b >= 0 && a < TX && b < TY) on[b * TX + a] = 1; }
  const o = []; for (let y = 0; y < TY; y++) for (let x = 0; x < TX; x++) if (on[y * TX + x]) { let e = x; while (e + 1 < TX && on[y * TX + e + 1]) e++; o.push(x / TX, y / TY, (e + 1) / TX, (y + 1) / TY); x = e; }   // one strip for neighbours in a row
  return new Float32Array(o);
}

export async function createRenderer(canvas, art, maxFloats) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("no-webgl2");
  const vao = gl.createVertexArray(), empty = gl.createVertexArray(), tiles = gl.createVertexArray(), tileBuf = gl.createBuffer(), buf = gl.createBuffer();
  gl.bindVertexArray(tiles); gl.bindBuffer(gl.ARRAY_BUFFER, tileBuf); gl.enableVertexAttribArray(0); gl.vertexAttribDivisor(0, 1); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, maxFloats * 4, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
  const quad = program(gl, QUAD_VS, QUAD_FS), land = program(gl, QUAD_VS, LAND_FS), leaves = program(gl, TILES_VS, LEAVES_FS), clouds = program(gl, QUAD_VS, CLOUDS_FS), air = program(gl, QUAD_VS, SKY_FS), tempest = program(gl, QUAD_VS, STORM_FS), at = (p, n) => gl.getUniformLocation(p, n), spr = program(gl, SPRITE_VS, SPRITE_FS), shine = program(gl, QUAD_VS, SHINE_FS), lampsOn = program(gl, QUAD_VS, LAMPS_FS), glow = program(gl, GLOW_VS, GLOW_FS);
  const most = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const upload = async (src, alpha) => {
    let im = typeof src === "string" ? await image(src) : src; const k = most / Math.max(im.width, im.height);
    if (k < 1) im = await createImageBitmap(im, { resizeWidth: im.width * k | 0, resizeHeight: im.height * k | 0, resizeQuality: "high", premultiplyAlpha: "none" });
    gl.activeTexture(gl.TEXTURE0); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, alpha);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t;
  };
  const atlas = await upload(art.atlas, true), normals = await upload(art.normals, false);
  let map = [], world = [1, 1], sky = 0, sharp = 9, coarse = 1, storm = 0, force = 0, wet = 0, stormAt = 0;
  gl.useProgram(spr);
  gl.uniform4fv(gl.getUniformLocation(spr, "rects"), art.uv.uv.flatMap(([a, b, c, d]) => [a / art.uv.w, b / art.uv.h, c / art.uv.w, d / art.uv.h]));
  ["atlas", "normals", "shade"].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(spr, n), i + 1));
  for (const p of [spr, quad, land, leaves]) { gl.useProgram(p); gl.uniform1i(at(p, "light"), 5); } for (const p of [shine, lampsOn]) { gl.useProgram(p); gl.uniform1i(at(p, "tex"), 6); }
  const lightMap = gl.createTexture(), lightBox = gl.createFramebuffer(); let lw = 0, lh = 0;
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, lightMap); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, normals);
  const quadView = gl.getUniformLocation(quad, "view"), sprView = gl.getUniformLocation(spr, "view"), sprWorld = gl.getUniformLocation(spr, "world");
  gl.useProgram(quad); gl.uniform1i(gl.getUniformLocation(quad, "tex"), 0); gl.activeTexture(gl.TEXTURE0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(land); gl.uniform1i(at(land, "tex"), 0); gl.uniform1i(at(land, "water"), 4); gl.useProgram(leaves); gl.uniform1i(at(leaves, "water"), 4); const leafAt = ["view", "world", "time", "gust"].map(n => at(leaves, n)), cloudAt = ["view", "world", "time", "much"].map(n => at(clouds, n)), landAt = ["view", "world", "time", "wet"].map(n => at(land, n)), airAt = ["view", "size", "origin", "time", "zoom", "kind", "day"].map(n => at(air, n)), gale = ["view", "size", "origin", "time", "zoom", "kind", "force", "flash", "day"].map(n => at(tempest, n)), glowAt = ["view", "world", "lamps", "gain"].map(n => at(glow, n)), lampsAt = ["view", "lamps"].map(n => at(lampsOn, n)), shineAt = ["view", "lamps"].map(n => at(shine, n));
  const full = (t, p = quad) => { gl.useProgram(p); gl.bindVertexArray(empty); gl.bindTexture(gl.TEXTURE_2D, t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); calls++; };
  const some = (from, to, p = spr) => {
    if (to <= from) return;
    gl.useProgram(p); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let i = 0; i < 3; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, from * 48 + i * 16);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from); calls++;
  };
  let calls = 0, tileCount = 0;
  // The weather is soft: on a big picture half the pixels each way are enough, laid over the picture afterwards.
  const veil = gl.createTexture(), veilBox = gl.createFramebuffer(); let vw = 0, vh = 0;
  gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, veil); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.activeTexture(gl.TEXTURE0);
  const cover = program(gl, QUAD_VS, `#version 300 es
precision mediump float; in vec2 sc; uniform sampler2D tex; out vec4 o; void main(){ o=texture(tex,sc); }`); gl.useProgram(cover); gl.uniform1i(at(cover, "tex"), 7); gl.uniform4f(at(cover, "view"), 0, 0, 1, 1);
  const veiled = (w, h, paint) => {
    const half = Math.min(1, Math.max(.5, 1100 / w)), a = Math.ceil(w * half), b = Math.ceil(h * half); gl.bindFramebuffer(gl.FRAMEBUFFER, veilBox);
    if (a !== vw || b !== vh) { vw = a; vh = b; gl.activeTexture(gl.TEXTURE7); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, a, b, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, veil, 0); gl.activeTexture(gl.TEXTURE0); }
    gl.viewport(0, 0, a, b); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); paint(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(cover); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); calls++;
  };
  return {
    /** Draw calls of the last frame. */
    get calls() { return calls; },
    /** The most screen pixels drawn per CSS pixel. */
    set sharpness(v) { sharp = v; },
    /** A share of those pixels, for a graphics card that can't keep up. */
    set coarse(v) { coarse = v; },
    /** Swaps in another map's pictures and frees the previous ones. */
    async setMap(pics, size, weather, houses = []) {
      const tops = typeof pics.canopy === "string" ? await image(pics.canopy) : pics.canopy, next = await Promise.all([upload(pics.map, false), upload(tops, true), upload(pics.shadow, false), upload(await masks(pics.water, size, houses), false), upload(pics.night, false)]); sky = ["", "snow", "dust", "leaves", "ash"].indexOf(weather);
      map.forEach(t => gl.deleteTexture(t)); map = next; world = size; const t = filled(tops); tileCount = t.length / 4; gl.bindBuffer(gl.ARRAY_BUFFER, tileBuf); gl.bufferData(gl.ARRAY_BUFFER, t, gl.STATIC_DRAW);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, map[2]); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, map[3]); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, map[4]); gl.activeTexture(gl.TEXTURE0);
      gl.useProgram(spr); gl.uniform2f(sprWorld, ...world);
    },
    /** `time` 0 keeps everything still. `weather` is the storm of the wave and `flash` the light of a lightning, 0 to 1. `day` is the colour of the daylight and `lamps` how far the lamps are on. */
    draw(cam, list, under, all, time, weather = 0, flash = 0, day = [1, 1, 1], lamps = 0) {
      calls = 0;
      const k = Math.min(devicePixelRatio, 3840 / cam.w, sharp) * coarse, w = Math.round(cam.w * k), h = Math.round(cam.h * k);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const [x0, y0] = cam.toMap(0, 0), [x1, y1] = cam.toMap(cam.w, cam.h), v = [x0 / world[0], y0 / world[1], x1 / world[0], y1 / world[1]];
      gl.viewport(0, 0, w, h); gl.useProgram(quad); gl.uniform4f(quadView, ...v); gl.useProgram(spr); gl.uniform4f(sprView, ...v); gl.useProgram(land); gl.uniform4f(landAt[0], ...v); gl.uniform2f(landAt[1], ...world); gl.uniform1f(landAt[2], time % 3600); gl.uniform1f(landAt[3], wet);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, list.subarray(0, all * 12));
      // the light first: a third as large as the screen is plenty
      const a = Math.max(1, Math.ceil(w / 3)), b = Math.max(1, Math.ceil(h / 3)); gl.bindFramebuffer(gl.FRAMEBUFFER, lightBox);
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
      if (a !== lw || b !== lh) { lw = a; lh = b; gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, lightMap); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, a, b, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, null); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, lightMap, 0); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); }
      gl.viewport(0, 0, a, b); gl.clearColor(...day.map(c => (c + flash * .5 * (1 - c)) / 3), 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE);
      if (time) { gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.useProgram(clouds); gl.uniform4f(cloudAt[0], ...v); gl.uniform2f(cloudAt[1], ...world); gl.uniform1f(cloudAt[2], time % 7200); gl.uniform1f(cloudAt[3], (1 - .75 * lamps) * (1 - .8 * force)); full(map[0], clouds); gl.blendFunc(gl.ONE, gl.ONE); }
      if (lamps > 0) { gl.useProgram(lampsOn); gl.uniform4f(lampsAt[0], ...v); gl.uniform1f(lampsAt[1], lamps); full(map[4], lampsOn); }
      gl.useProgram(glow); gl.uniform4f(glowAt[0], ...v); gl.uniform2f(glowAt[1], ...world); gl.uniform1f(glowAt[2], lamps); gl.uniform1f(glowAt[3], .5 + .5 * lamps); some(0, all, glow);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, lightMap); gl.activeTexture(gl.TEXTURE0);
      full(map[0], land); some(0, under); gl.useProgram(leaves); gl.uniform4f(leafAt[0], ...v); gl.uniform2f(leafAt[1], ...world); gl.uniform1f(leafAt[2], time % 3600); gl.uniform1f(leafAt[3], 1.5 + 2.2 * force); gl.bindTexture(gl.TEXTURE_2D, map[1]); gl.bindVertexArray(tiles); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, tileCount); calls++;
      if (lamps > 0) { gl.useProgram(shine); gl.uniform4f(shineAt[0], ...v); gl.uniform1f(shineAt[1], lamps); full(map[4], shine); }
      some(under, all);
      const drift = () => { gl.useProgram(air); gl.uniform4f(airAt[0], 0, 0, 1, 1); gl.uniform2f(airAt[1], cam.w, cam.h); gl.uniform2f(airAt[2], cam.x, cam.y); gl.uniform1f(airAt[3], time % 3600); gl.uniform1f(airAt[4], cam.zoom); gl.uniform1i(airAt[5], sky); gl.uniform3f(airAt[6], ...day); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); calls++; };
      const now = performance.now(), dt = Math.min((now - stormAt) / 1000, .1); stormAt = now;   // one storm clears before another gathers
      if (weather !== storm) { force = Math.max(0, force - dt / 1.5); if (!force) storm = weather; } else force = Math.min(1, force + dt / 2.5);
      wet = Math.min(1, Math.max(0, wet + (storm === 2 ? force * dt / 7 : -dt / 45)));   // dries long after the rain
      const blow = () => { gl.useProgram(tempest); gl.uniform4f(gale[0], 0, 0, 1, 1); gl.uniform2f(gale[1], cam.w, cam.h); gl.uniform2f(gale[2], x0, y0); gl.uniform1f(gale[3], (time || 20) % 600); gl.uniform1f(gale[4], cam.zoom); gl.uniform1i(gale[5], storm); gl.uniform1f(gale[6], force); gl.uniform1f(gale[7], flash); gl.uniform3f(gale[8], ...day); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); calls++; };
      if (sky > 0 && time || storm && force > 0) veiled(w, h, () => { if (sky > 0 && time) drift(); if (storm && force > 0) blow(); });
    },
  };
}
