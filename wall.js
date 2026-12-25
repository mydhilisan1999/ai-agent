/* The wall behind the call: black scanlines (scan.js) and particles on light */
(function () {
  'use strict';
  const PAGE_FS = `#version 300 es
  precision highp float;
  ${window.NomiScan.glsl}
  uniform vec2 uRes,uAt; uniform float uDpr,uP,uTime,uPaper,uInk,uSize,uTop,uDrift; out vec4 o;
  /* The background. s: page position */
  float backdrop(vec2 s){ float own=s.y; s.y-=uDrift; /* own: the place on the page; the wall itself scrolls more slowly (layers.js) */
    float t=uTime, y, x, m, g=1.;
    /* The call: black lines on light, flowing in from both sides and gathering towards the phone number (uAt); broken up and faint around the words */
      vec2 q=s-uAt; float W=uRes.x*.5, e=abs(q.x)/W, a=q.x/(W*.66), pull=exp(-a*a), sc=1.+1.15*pull, u=q.x/uSize, v=q.y/uSize;
      x=s.x; y=uAt.y+q.y*sc+uSize*(.1*sin(u*2.1+t*.14)+.05*sin(u*4.3+t*.14+v*1.3)+.03*sin(u*9.-t*.1)); float dx=q.y*-2.3*a*pull/(W*.66)+.21*cos(u*2.1+t*.14)+.215*cos(u*4.3+t*.14+v*1.3)+.27*cos(u*9.-t*.1); g=sqrt(sc*sc+dx*dx);
      float at=own/uRes.y; m=smoothstep(.34,1.12,e+.1*sin(v*5.+u)+.08*sin(v*13.+t*.1))*smoothstep(.1,.42,at+.05*sin(u*2.))*(1.-smoothstep(.72,.96,at+.04*sin(u*3.+1.)));
      return scanLine(x,y,g,uP,m,t,uDpr)*mix(.3,.85,smoothstep(.4,.95,e))*mix(.36,1.,smoothstep(190.,460.,W))*(1.-.72*exp(-pow((own-uTop)/(uSize*.3),2.))*(1.-smoothstep(.8,1.05,e))); } /* uTop: the middle of the headline */
  /* The particles of page 3 go on here in black: two layers, one near and one far, sinking very slowly; fewer around the words and towards the bottom */
  float dust(vec2 s,float cell,float seed,float few){ vec2 c=floor(s/cell); float h=scanHash(c+seed); if(h>few) return 0.; vec2 at=(.15+.7*vec2(scanHash(c+seed+17.),scanHash(c+seed+31.)))*cell; float k=scanHash(c+seed+47.), r=.45+1.1*k*k*k;
    return (1.-smoothstep(r-.4,r+.6,length(s-c*cell-at)))*(.22+.78*scanHash(c+seed+59.))*(.75+.25*sin(uTime*(.5+k)+k*40.)); }
  void main(){ vec2 s=vec2(gl_FragCoord.x/uDpr,uRes.y-gl_FragCoord.y/uDpr); float c=uPaper; vec2 w=(s-uAt)/uSize; c+=.022*exp(-dot(w,w)*.25)*smoothstep(0.,.3,s.y/uRes.y)*(1.-smoothstep(.62,.98,s.y/uRes.y));
    c=mix(c,uInk,.88*backdrop(s));
    { vec2 q=(s-uAt)/vec2(uSize*1.9,uSize*.95);
      c=mix(c,uInk,min(1.,(dust(s+vec2(sin(uTime*.05)*14.,-uTime*2.2),54.,3.,.24)+dust(s+vec2(sin(uTime*.04+2.)*8.,-uTime*1.1),31.,91.,.15)*.7)*(1.-.6*exp(-dot(q,q)))*(1.-smoothstep(.62,1.,s.y/uRes.y)))); }
    c+=(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.; o=vec4(vec3(c),1.); }`;
  const VS = `#version 300 es
  void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(p,0.,1.); }`;
  window.NomiWall = (canvas) => {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false }); if (!gl) return null; const P = gl.createProgram(), at = {}, u = (k) => (at[k] ??= gl.getUniformLocation(P, k));
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, PAGE_FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(P, x); }
    gl.linkProgram(P); gl.useProgram(P); gl.bindVertexArray(gl.createVertexArray()); gl.clearColor(0.933, 0.933, 0.933, 1); gl.clear(gl.COLOR_BUFFER_BIT); /* paper, not black, until the first drawing */
    return (o) => {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const dpr = Math.min(devicePixelRatio || 1, 1.5), W = Math.round(w * dpr), H = Math.round(h * dpr); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } gl.viewport(0, 0, W, H);
      gl.uniform2f(u('uRes'), w, h); gl.uniform2f(u('uAt'), ...o.lines); for (const [k, v] of Object.entries({ uDpr: dpr, uP: o.pitch, uTime: o.time, uPaper: o.paper, uInk: o.ink, uSize: o.size, uTop: o.top, uDrift: o.drift || 0 })) gl.uniform1f(u(k), v);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  };
})();
