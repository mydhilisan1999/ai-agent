/* Nomi renderer.
   Pass 1 raymarches a small 3D model at low resolution (one texel = half a scanline).
   Pass 2 turns that into chunky pixels plus horizontal ink lines that thicken in shadow. */
(function () {
  const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

  const COMMON = `
  precision highp float;
  uniform vec2 uCenter; uniform float uScale, uCell, uTime;
  uniform vec3 uLight; uniform float uFloor;
  mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
  float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
  float ell(vec3 p,vec3 r){ float k0=length(p/r), k1=length(p/(r*r)); return k0*(k0-1.)/k1; }
  float cap(vec3 p,vec3 a,vec3 b,float r){ vec3 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-r; }
  float rbox(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
  float cone(vec3 p,float r1,float r2,float h){
    float b=(r1-r2)/h, a=sqrt(1.-b*b); vec2 q=vec2(length(p.xz),p.y); float k=dot(q,vec2(-b,a));
    if(k<0.) return length(q)-r1; if(k>a*h) return length(q-vec2(0.,h))-r2; return dot(q,vec2(a,b))-r1; }
  `;

  const CAT = `
  uniform float uYaw, uLoaf, uBlink, uEar; uniform vec2 uHead;
  vec3 toHead(vec3 p){
    float z=.5, y=mix(1.62,1.0,uLoaf)+sin(uTime*1.7)*.012;
    p-=vec3(z*sin(uYaw),y,z*cos(uYaw));
    float c=cos(uHead.x), s=sin(uHead.x);
    p=vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);
    c=cos(uHead.y); s=sin(uHead.y);
    return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);
  }
  vec3 toEar(vec3 h){
    float sd=h.x<0.?-1.:1.;
    vec3 e=vec3(abs(h.x)-.5,h.y-.42,h.z+.02);
    float tw=sd>0.?uEar:0.;
    e.xy=rot(.34+tw*.25)*e.xy;
    e.z*=1.7; return e;
  }
  float map(vec3 w){
    float c=cos(uYaw), s=sin(uYaw);
    vec3 p=vec3(c*w.x-s*w.z,w.y,s*w.x+c*w.z);
    float br=sin(uTime*1.7)*.012, L=uLoaf;
    float d=ell(p-vec3(0.,mix(.8,.44,L),-.18),vec3(.5+br+L*.08,.45+br,.8));
    d=smin(d,length(p-vec3(0.,mix(.82,.45,L),.3))-.43,.25);
    vec3 q=vec3(abs(p.x)-.27,p.y+L*.42,p.z);
    float lg=min(cap(q,vec3(0.,.17,.45),vec3(0.,.7,.4),.165),cap(q,vec3(0.,.17,-.62),vec3(-.02,.7,-.55),.185));
    lg=smin(lg,min(ell(q-vec3(0.,.1,.52),vec3(.19,.13,.24)),ell(q-vec3(0.,.1,-.55),vec3(.2,.13,.25))),.08);
    d=smin(d,lg,.16);
    float sw=sin(uTime*1.3)*.13*(1.-L*.6), y0=-.36*L;
    vec3 a=vec3(0.,.85+y0,-.85), b=vec3(sw*.4,1.02+y0-.1*L,-1.2), e=vec3(sw,1.5+y0-.5*L,-1.36), f=vec3(sw*1.8,1.93+y0-.75*L,-1.2);
    float tl=smin(cap(p,a,b,.15),cap(p,b,e,.18),.12); tl=smin(tl,cap(p,e,f,.19),.12);
    d=smin(d,tl,.12);
    vec3 h=toHead(w);
    float hd=ell(h,vec3(.86,.68,.7));
    hd=smin(hd,ell(h-vec3(0.,-.18,.08),vec3(.84,.46,.64)),.2);
    hd=smin(hd,ell(h-vec3(0.,-.24,.62),vec3(.22,.13,.14)),.12);
    vec3 er=toEar(h);
    hd=smin(hd,cone(er,.27,.035,.46)*.7,.07);
    return smin(d,hd,.08);
  }
  /* x = brightness multiplier, y = solid ink */
  vec2 paint(vec3 w,vec3 n){
    vec3 h=toHead(w); vec2 o=vec2(1.,0.);
    vec3 e=toEar(h);
    if(e.y>.1&&n.z>.05&&h.y>.5){ float in1=.17-e.y*.36; if(abs(e.x)<in1&&e.z>0.) o.x=.42; }
    if(h.z>.25&&h.y<.4){
      vec2 q=vec2(abs(h.x)-.36,h.y+.08);
      float open=1.-uBlink;
      if(open>.25){
        if(length(q/vec2(.115,.145*open))<1.) o.y=1.;
        vec2 g=vec2(h.x-sign(h.x)*.36+.04,h.y+.02);
        if(open>.8&&max(abs(g.x),abs(g.y))<.031) o=vec2(3.,0.);
      } else if(abs(q.x)<.125&&abs(q.y+.05-q.x*q.x*5.)<.022) o.y=1.;
      if(length(vec2(h.x/.062,(h.y+.2)/.036))<1.) o.y=1.;
      if(abs(h.x)<.013&&h.y<-.2&&h.y>-.285) o.y=1.;
      float mx=abs(h.x)-.055;
      if(abs(mx)<.06&&abs(h.y+.315-mx*mx*9.)<.014) o.y=1.;
    }
    return o;
  }
  `;

  const PROPS = `
  uniform float uA, uB, uK; uniform vec2 uSpin;
  vec3 loc(vec3 p){
    p.y-=1.05+sin(uTime*1.4)*.05;
    float c=cos(uSpin.x), s=sin(uSpin.x); p=vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);
    c=cos(uSpin.y); s=sin(uSpin.y); return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);
  }
  float one(float id,vec3 p){
    if(id<.5) return rbox(p,vec3(.98,.66,.15),.09);
    if(id<1.5){
      float d=rbox(p,vec3(.8,.76,.2),.08);
      vec3 q=vec3(abs(p.x)-.4,p.y-.76,p.z);
      return min(d,length(vec2(length(q.yz)-.15,q.x))-.05);
    }
    if(id<2.5){
      float d=rbox(p-vec3(0.,.12,0.),vec3(.98,.58,.2),.2);
      return smin(d,cone(vec3(p.x+.5,-(p.y+.3),p.z)*vec3(1.,1.,1.4),.24,.03,.5)*.7,.08);
    }
    float d=smin(cone(p-vec3(0.,-.3,0.),.52,.3,.62),length(p-vec3(0.,.35,0.))-.38,.1);
    d=max(d,-(p.y+.5));
    d=smin(d,length(vec2(length(p.xz)-.56,p.y+.5))-.1,.14);
    d=min(d,length(p-vec3(0.,.8,0.))-.12);
    return min(d,length(p-vec3(0.,-.64,0.))-.17);
  }
  float map(vec3 w){ vec3 p=loc(w); return uA==uB?one(uA,p):mix(one(uA,p),one(uB,p),uK); }
  float paw(vec2 p){
    float d=length(p*vec2(.85,1.)+vec2(0.,.05))-.1; p.x=abs(p.x);
    d=min(d,length(p-vec2(.06,.13))-.045); return min(d,length(p-vec2(.155,.05))-.043);
  }
  vec2 paint(vec3 w,vec3 n){
    vec3 p=loc(w); vec2 o=vec2(1.,0.); float id=uK>.5?uB:uA; bool fr=p.z>.1;
    if(id<.5){ if(fr){
      if(abs(p.x)<.94&&abs(p.y-(abs(p.x)*.72-.1))<.022) o.y=1.;
      if(p.y>abs(p.x)*.72-.1) o.x=.8;
      if(length(p.xy-vec2(0.,-.1))<.23) o=vec2(3.,0.);
      if(paw((p.xy-vec2(0.,-.11))*1.15)<0.) o.y=1.; } }
    else if(id<1.5){
      if(fr&&p.y>.38&&p.y<.7) o.y=1.;
      if(fr&&p.y<.3&&p.y>-.68&&abs(p.x)<.68){
        vec2 g=vec2((p.x+.68)/.272,(p.y+.68)/.327), f=fract(g), i=floor(g);
        if(max(abs(f.x-.5),abs(f.y-.5))<.2) o.y=1.;
        if(i.x==3.&&i.y==1.){ o=vec2(3.,0.); if(paw((f-.5)*vec2(.36,.42))<0.) o.y=1.; }
      } }
    else if(id<2.5){ if(fr){ for(int i=0;i<3;i++){ float k=float(i);
      float b=max(0.,sin(uTime*4.-k*.8))*.09;
      vec2 q=abs(p.xy-vec2((k-1.)*.4,.1+b)); if(max(q.x,q.y)<.1) o.y=1.; } } }
    else { if(abs(p.y+.32)<.035||p.y<-.62) o.y=1.; if(p.z>.1&&paw((p.xy-vec2(0.,.12))*.9)<0.) o.y=1.; }
    return o;
  }
  `;

  const MARCH = `
  vec3 nrm(vec3 p){ vec2 e=vec2(.004,-.004);
    return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)); }
  float shadow(vec3 p,vec3 l){
    float t=.06, r=1.;
    for(int i=0;i<26;i++){ float d=map(p+l*t); r=min(r,9.*d/t); t+=clamp(d,.04,.3); if(r<.02||t>5.) break; }
    return clamp(r,0.,1.);
  }
  void main(){
    vec2 s=(gl_FragCoord.xy*uCell-uCenter)/uScale;
    const float A=.15; vec3 f=vec3(0.,-sin(A),-cos(A)), u=vec3(0.,cos(A),-sin(A));
    vec3 ro=vec3(s.x,0.,0.)+u*s.y-f*8.; vec3 l=normalize(uLight);
    gl_FragColor=vec4(0.);
    if(abs(s.x)<2.3&&s.y>-.6&&s.y<3.1){
      float tf=ro.y>0.&&uFloor>0.?ro.y/sin(A):99., t=5.2; bool hit=false;
      for(int i=0;i<72;i++){ float d=map(ro+f*t); if(d<.004){hit=true;break;} t+=d*.9; if(t>11.||t>tf) break; }
      if(hit&&t<tf){
        vec3 p=ro+f*t, n=nrm(p); vec2 m=paint(p,n);
        float df=dot(n,l), sh=df>0.?mix(.35,1.,shadow(p+n*.02,l)):1.;
        float ao=clamp(map(p+n*.12)/.12,0.,1.)*.5+clamp(map(p+n*.35)/.35,0.,1.)*.5;
        float b=clamp(.36+.78*df*sh,0.,1.)*mix(.35,1.,ao)+max(n.y,0.)*.06;
        gl_FragColor=vec4(clamp(b*m.x,0.,1.),1.,m.y,0.); return;
      }
    }
    if(uFloor>0.&&ro.y>0.&&s.y<1.8){
      vec3 p=ro+f*(ro.y/sin(A)); float r=length(p.xz);
      if(r<6.&&abs(p.z)<2.2) gl_FragColor.a=(1.-shadow(p,l))*smoothstep(6.,2.,r)*uFloor;
    }
  }`;

  const INK = `
  precision highp float;
  uniform sampler2D uTex; uniform vec2 uRes; uniform float uDpr,uP,uTime,uField,uPaper,uInk,uFieldH,uFieldTop;
  float h1(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
  float line(float dy,float w){ return clamp((w*.5-abs(dy))*uDpr+.5,0.,1.); }
  void main(){
    vec2 u=gl_FragCoord.xy/uDpr; float P=uP, C=P*.5;
    vec4 b=texture2D(uTex,(floor(u/P)+.5)*P/uRes);
    float cov=b.g;
    float lit=cov>0.?b.r/cov:0.;
    float fill=mix(.7,1.,smoothstep(.15,1.,floor(lit*10.+.5)/10.));
    float col=mix(uPaper,fill,floor(cov*3.+.5)/3.);
    col=mix(col,col*.86,b.a);

    float y=u.y+sin(u.x*.013+u.y*.02)*.7;
    float row=floor(y/P), cy=(row+.5)*P, dy=y-cy;
    vec2 q=vec2((floor(u.x/C)+.5)*C,cy);
    vec4 s=texture2D(uTex,q/uRes);
    float cx=floor(u.x/(P*2.));
    float j=(h1(vec2(cx,row))-.5)*.16;
    if(s.g>.5){
      float dk=1.-s.r/s.g;
      if(dk+j>.44) col=mix(col,.03,line(dy,mix(1.,3.7,smoothstep(.42,1.,dk))));
    } else {
      if(s.a+j>.34) col=mix(col,uInk,line(dy,1.3+s.a*.7));
      if(uField<1.5){
        float W=uRes.x, t=1.-cy/uRes.y, rnd=h1(vec2(row,7.)), slow=floor(uTime*2.5);
        float k=clamp((t-uFieldTop)/(uFieldH-uFieldTop),0.,1.);
        float edge=W*(uField+(1.02-uField)*pow(k,2.2))+(rnd-.5)*W*.05+sin(uTime*.5+row*.7)*P;
        float on=0.;
        if(t<uFieldH&&t>uFieldTop){
          if(u.x>edge&&rnd>.07) on=1.;
          else { float seg=floor((u.x+slow*P*.5+rnd*90.)/(P*3.2)), dist=(edge-u.x)/(W*.11);
            if(dist>0.&&h1(vec2(seg,row+3.))>.62+dist*.42) on=1.; }
        }
        col=mix(col,uInk,on*line(dy,mix(1.,1.7,h1(vec2(row,2.)))));
      }
    }
    vec4 k=texture2D(uTex,(floor(u/C)+.5)*C/uRes);
    if(k.b>.5) col=.02;
    gl_FragColor=vec4(vec3(col),1.);
  }`;

  function create(cv, model) {
    const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const make = (frag) => {
      const p = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
        const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    };
    const set = (prog, vals) => {
      for (const k in vals) {
        const l = prog.u[k], v = vals[k]; if (!l) continue;
        if (typeof v === 'number') gl.uniform1f(l, v); else gl['uniform' + v.length + 'fv'](l, v);
      }
    };
    const m = make(COMMON + (model === 'cat' ? CAT : PROPS) + MARCH);
    const ink = make(INK);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);

    /* Draws one scene. All sizes are CSS pixels. */
    function render(o) {
      const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2), P = o.pitch, C = P / 2;
      const W = Math.round(w * dpr), H = Math.round(h * dpr), lw = Math.ceil(w / C), lh = Math.ceil(h / C);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }

      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, lw, lh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.viewport(0, 0, lw, lh);
      gl.useProgram(m.p);
      set(m, { uCell: C, uCenter: [o.x, h - o.y], uScale: o.scale, uTime: o.time, uLight: o.light, uFloor: o.floor, ...o.pose });
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H); gl.useProgram(ink.p);
      set(ink, { uRes: [lw * C, lh * C], uDpr: dpr, uP: P, uTime: o.time, uField: o.field, uFieldH: o.fieldH || 0.6, uFieldTop: o.fieldTop || 0, uPaper: o.paper, uInk: o.ink });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    return { render };
  }

  window.NomiRenderer = { create };
})();
