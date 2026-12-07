import{a as e,c as t,d as n,f as r,l as i,o as a,r as o,s,t as c,u as l}from"./mount-DH-afMCj.js";import{i as u,r as d,t as f}from"./fa6-CBXTYO30.js";import{t as p}from"./Txt-C0KPmqEJ.js";var m=r(n(),1),h=16;async function g(e,t,n){if(!(`gpu`in navigator))return null;let r=await navigator.gpu.requestAdapter();if(!r)return null;let i=await r.requestDevice(),a=e.getContext(`webgpu`);if(!a)return null;let o=navigator.gpu.getPreferredCanvasFormat();a.configure({device:i,format:o,alphaMode:`opaque`});let s=i.createShaderModule({code:t}),c=i.createRenderPipeline({layout:`auto`,vertex:{module:s,entryPoint:`vs`},fragment:{module:s,entryPoint:`fs`,targets:[{format:o}]},primitive:{topology:`triangle-list`}}),l=i.createBuffer({size:h,usage:72}),u=[{binding:0,resource:{buffer:l}}];if(n){let e=i.createTexture({size:[n.width,n.height],format:`rgba8unorm`,usage:22});i.queue.copyExternalImageToTexture({source:n},{texture:e},[n.width,n.height]);let t=i.createSampler({magFilter:`linear`,minFilter:`linear`});u.push({binding:1,resource:e.createView()},{binding:2,resource:t})}return{device:i,context:a,pipeline:c,uniforms:l,bindGroup:i.createBindGroup({layout:c.getBindGroupLayout(0),entries:u})}}async function _(e,t){let{shader:n,picture:r,motion:i=`spin`}=t,a;try{a=await g(e,n,r)}catch(e){return console.warn(`Ray marching disabled:`,e),null}if(!a)return null;let{device:o,context:s,pipeline:c,uniforms:l,bindGroup:u}=a,d=()=>{let t=Math.min(window.devicePixelRatio||1,2)*.85,n=Math.max(1,Math.round(e.clientWidth*t)),r=Math.max(1,Math.round(e.clientHeight*t));(e.width!==n||e.height!==r)&&(e.width=n,e.height=r)},f=window.matchMedia(`(prefers-reduced-motion: reduce)`).matches,p=t.yaw??0,m=t.pitch??0,_=p,v=m,y=!1,b=0,x=0,S=0,C=0,w=!0,T=performance.now(),E=0,D=new Float32Array(h/4),O=t=>{d(),D.set([t/1e3%1e3,e.width/e.height,_,v]),o.queue.writeBuffer(l,0,D);let n=o.createCommandEncoder(),r=n.beginRenderPass({colorAttachments:[{view:s.getCurrentTexture().createView(),loadOp:`clear`,storeOp:`store`}]});r.setPipeline(c),r.setBindGroup(0,u),r.draw(3),r.end(),o.queue.submit([n.finish()])},k=e=>{if(C+=e,i===`spin`){_+=e*.18;return}let t=p+.45*Math.sin(C*.4),n=m+.18*Math.sin(C*.27),r=Math.min(1,e*1.5);_+=(t-_)*r,v+=(n-v)*r},A=t=>{y=!0,b=t.clientX,x=t.clientY,e.setPointerCapture(t.pointerId)},j=e=>{y&&(_-=(e.clientX-b)*.008,v=Math.max(-1.3,Math.min(1.3,v-(e.clientY-x)*.008)),b=e.clientX,x=e.clientY,S=0,f&&O(performance.now()))},M=()=>{y=!1},N=()=>{f&&O(performance.now())};e.addEventListener(`pointerdown`,A),e.addEventListener(`pointermove`,j),e.addEventListener(`pointerup`,M),window.addEventListener(`resize`,N);let P=new IntersectionObserver(e=>{w=e[0]?.isIntersecting??!0});P.observe(e);let F=e=>{let t=Math.min(.05,(e-T)/1e3);T=e,w&&(S+=t,!y&&S>1.5&&k(t),O(e)),E=requestAnimationFrame(F)};return f?O(performance.now()):E=requestAnimationFrame(F),()=>{cancelAnimationFrame(E),P.disconnect(),e.removeEventListener(`pointerdown`,A),e.removeEventListener(`pointermove`,j),e.removeEventListener(`pointerup`,M),window.removeEventListener(`resize`,N),s.unconfigure(),o.destroy()}}var v=`// The home page portrait as a ray-marched relief: public/images/portrait.jpg
// becomes a heightfield, a carved tile: a gentle dome rises for the head,
// and the image's dark areas are carved down into it, so light stands out
// and dark recedes (a halftone's dots become tiny pits). White paper stays
// at the base level, so the tile's edges match the background. It's
// coloured by the image and lit by a slowly circling raking light with soft
// shadows, which is what makes the relief read.
//
// The image texture holds two versions of the picture's brightness (see
// src/components/PortraitRelief.tsx): r = sharp, g = blurred.

struct Uniforms {
  /** Seconds, wrapped */
  t: f32,
  /** Canvas width / height */
  aspect: f32,
  /** View angles in radians: yaw, pitch */
  rot: vec2f,
};

@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var picture: texture_2d<f32>;
@group(0) @binding(2) var pictureSampler: sampler;

/** Half the tile's height; its width follows the picture's aspect ratio. */
const HALF_HEIGHT = 0.95;
/** Overall scale of the relief: heights below are in units of this. */
const DEPTH = 0.24;
/** The head's dome, in units of the tile's half-size: radii and centre. */
const DOME_RADII = vec2f(0.72, 0.62);
const DOME_CENTER = vec2f(0.0, 0.12);
/**
 * How high the dome rises, and how deep the smooth ink and the sharp ink
 * (dots) are carved.
 */
const DOME_WEIGHT = 0.55;
const SMOOTH_INK_WEIGHT = 0.25;
const SHARP_INK_WEIGHT = 0.2;

/** The deepest carving below the base plane, and the dome's highest point above it. */
const CARVED_DEPTH = DEPTH * (SMOOTH_INK_WEIGHT + SHARP_INK_WEIGHT);
const TOP = DEPTH * DOME_WEIGHT;

const PAPER = vec3f(0.96, 0.95, 0.92);
const INK = vec3f(0.07, 0.07, 0.09);

struct VertexOut {
  @builtin(position) position: vec4f,
  /** -1..1 across the canvas, y up */
  @location(0) uv: vec2f,
};

// One triangle large enough to cover the whole canvas.
@vertex
fn vs(@builtin(vertex_index) i: u32) -> VertexOut {
  let corners = array(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  let p = corners[i];
  return VertexOut(vec4f(p, 0.0, 1.0), p);
}

fn rotY(a: f32) -> mat3x3f {
  let c = cos(a);
  let s = sin(a);
  return mat3x3f(vec3f(c, 0, -s), vec3f(0, 1, 0), vec3f(s, 0, c));
}

fn rotX(a: f32) -> mat3x3f {
  let c = cos(a);
  let s = sin(a);
  return mat3x3f(vec3f(1, 0, 0), vec3f(0, c, s), vec3f(0, -s, c));
}

/** The tile's half-size in x and y. */
fn halfSize() -> vec2f {
  let dims = vec2f(textureDimensions(picture));
  return vec2f(HALF_HEIGHT * dims.x / dims.y, HALF_HEIGHT);
}

/** The picture at a point on the tile: r = sharp brightness, g = blurred. */
fn pictureAt(xy: vec2f) -> vec2f {
  let st = vec2f(xy.x / (2.0 * halfSize().x) + 0.5, 0.5 - xy.y / (2.0 * halfSize().y));
  return textureSampleLevel(picture, pictureSampler, st, 0.0).rg;
}

/** Height of the relief's surface at a point on the tile, between CARVED_DEPTH below the base and DOME_WEIGHT * DEPTH above. */
fn surface(xy: vec2f) -> f32 {
  let e = (xy / halfSize() - DOME_CENTER) / DOME_RADII;
  let dome = sqrt(max(0.0, 1.0 - dot(e, e)));
  let px = pictureAt(xy);
  let h = DOME_WEIGHT * dome - SMOOTH_INK_WEIGHT * (1.0 - px.g) - SHARP_INK_WEIGHT * (1.0 - px.r);
  return DEPTH * h;
}

fn normalAt(xy: vec2f) -> vec3f {
  let eps = 2.0 * halfSize().y / f32(textureDimensions(picture).y);
  let dx = surface(xy + vec2f(eps, 0.0)) - surface(xy - vec2f(eps, 0.0));
  let dy = surface(xy + vec2f(0.0, eps)) - surface(xy - vec2f(0.0, eps));
  return normalize(vec3f(-dx, -dy, 2.0 * eps));
}

/** Where a ray enters and leaves the tile's bounding box, or (1, 0) if it misses. */
fn boxSpan(ro: vec3f, rd: vec3f) -> vec2f {
  let hs = halfSize();
  let lo = vec3f(-hs, -CARVED_DEPTH);
  let hi = vec3f(hs, TOP);
  let inv = 1.0 / rd;
  let a = (lo - ro) * inv;
  let b = (hi - ro) * inv;
  let near = max(max(min(a.x, b.x), min(a.y, b.y)), min(a.z, b.z));
  let far = min(min(max(a.x, b.x), max(a.y, b.y)), max(a.z, b.z));
  return vec2f(max(near, 0.0), far);
}

/** Soft shadow toward the light: 1 in full light, down to about 0.3 in shadow. */
fn shadow(p: vec3f, toLight: vec3f) -> f32 {
  var lit = 1.0;
  var t = 0.01;
  for (var i = 0; i < 24; i++) {
    let q = p + toLight * t;
    if (q.z > TOP) {
      break;
    }
    let gap = q.z - surface(q.xy);
    lit = min(lit, clamp(12.0 * gap / t, 0.0, 1.0));
    t += 0.012;
  }
  return 0.3 + 0.7 * lit;
}

/** Ambient plus diffuse light (dimmed by \`shadowed\`), and a little gloss. */
fn shade(albedo: vec3f, n: vec3f, shadowed: f32, toLight: vec3f, rd: vec3f) -> vec3f {
  let diffuse = max(dot(n, toLight), 0.0) * shadowed;
  let halfway = normalize(toLight - rd);
  let specular = pow(max(dot(n, halfway), 0.0), 40.0) * 0.15;
  return albedo * (0.35 + 0.8 * diffuse) + specular;
}

@fragment
fn fs(in: VertexOut) -> @location(0) vec4f {
  let R = rotY(u.rot.x) * rotX(u.rot.y);
  let ro = R * vec3f(0.0, 0.0, 2.4);
  let rd = R * normalize(vec3f(in.uv.x * u.aspect, in.uv.y, -2.1));

  // A slowly circling raking light.
  let a = u.t * 0.35;
  let toLight = normalize(vec3f(cos(a), 0.45 + 0.35 * sin(a), 0.6));

  // Outside the tile, the background is lit exactly like flat paper, so the
  // tile's edges disappear and only the relief stands out.
  var col = shade(PAPER, vec3f(0.0, 0.0, 1.0), 1.0, toLight, rd);

  let span = boxSpan(ro, rd);
  if (span.x < span.y) {
    // March to the first point below the surface, then narrow it down.
    const STEPS = 160;
    let dt = (span.y - span.x) / f32(STEPS);
    var t = span.x;
    var hit = false;
    for (var i = 0; i <= STEPS; i++) {
      let p = ro + rd * t;
      if (p.z <= surface(p.xy)) {
        hit = true;
        break;
      }
      t += dt;
    }

    if (hit) {
      var lo = max(t - dt, span.x);
      var hi = t;
      for (var i = 0; i < 6; i++) {
        let mid = 0.5 * (lo + hi);
        let p = ro + rd * mid;
        if (p.z <= surface(p.xy)) {
          hi = mid;
        } else {
          lo = mid;
        }
      }
      let p = ro + rd * hi;

      let albedo = mix(INK, PAPER, pictureAt(p.xy).r);
      col = shade(albedo, normalAt(p.xy), shadow(p, toLight), toLight, rd);
    }
  }

  return vec4f(min(col, vec3f(1.0)), 1.0);
}
`,y=a(),b=`images/portrait.jpg`,x=4;async function S(e){let t=new Image;return t.src=e,await t.decode(),t}function C(e,t,n,r){let i=new Float32Array(e.length);for(let a=0;a<n;a++)for(let n=0;n<t;n++){let o=0,s=0;for(let i=-r;i<=r;i++){let r=n+i;r<0||r>=t||(o+=e[a*t+r]??0,s++)}i[a*t+n]=o/s}let a=new Float32Array(e.length);for(let e=0;e<n;e++)for(let o=0;o<t;o++){let s=0,c=0;for(let a=-r;a<=r;a++){let r=e+a;r<0||r>=n||(s+=i[r*t+o]??0,c++)}a[e*t+o]=s/c}return a}async function w(e){let t=e.naturalWidth,n=e.naturalHeight,r=document.createElement(`canvas`);r.width=t,r.height=n;let i=r.getContext(`2d`);if(!i)throw Error(`No 2D canvas`);i.drawImage(e,0,0);let a=i.getImageData(0,0,t,n),o=new Float32Array(t*n);for(let e=0;e<o.length;e++){let t=a.data[e*4]??0,n=a.data[e*4+1]??0,r=a.data[e*4+2]??0;o[e]=(.2126*t+.7152*n+.0722*r)/255}let s=C(C(o,t,n,x),t,n,x);for(let e=0;e<o.length;e++)a.data[e*4]=Math.round((o[e]??0)*255),a.data[e*4+1]=Math.round((s[e]??0)*255),a.data[e*4+2]=0,a.data[e*4+3]=255;return createImageBitmap(a)}function T(){let e=(0,m.useRef)(null),[t,n]=(0,m.useState)(!1);return(0,m.useEffect)(()=>{let t=e.current;if(!t)return;let r=null,i=!1;return(async()=>{let e=await w(await S(s(b))),a=await _(t,{shader:v,picture:e,motion:`sway`});i?a?.():(r=a,n(a!==null))})().catch(e=>console.warn(`Portrait relief disabled:`,e)),()=>{i=!0,r?.()}},[]),(0,y.jsxs)(`figure`,{className:t?`portrait is-live`:`portrait`,children:[(0,y.jsx)(`img`,{src:s(b),alt:l.name,width:216,height:324}),(0,y.jsx)(`canvas`,{ref:e,role:`img`,"aria-label":`${l.name}'s portrait as a carved relief, rendered live. Drag to turn it.`,style:{touchAction:`none`,cursor:`grab`}})]})}function E(){return(0,y.jsxs)(`section`,{className:`wrap hero`,children:[(0,y.jsxs)(`div`,{children:[(0,y.jsxs)(`h1`,{children:[`I create tools to make artists' and scientists' lives `,(0,y.jsx)(`em`,{children:`better.`})]}),(0,y.jsx)(`p`,{className:`lede`,children:`Principal Engineer in the Seattle area, specializing in interactive 3D graphics, turning 3D microscopy into images scientists can reason about. I have a Physics background and have worked on real-time renderers for film, animation and award-winning 3D ads.`}),(0,y.jsxs)(`p`,{className:`links`,children:[(0,y.jsx)(`a`,{href:i.experience,children:`Experience`}),(0,y.jsx)(`a`,{href:i.projects,children:`Projects`}),(0,y.jsx)(`a`,{href:i.art,children:`Art Gallery`}),(0,y.jsx)(`a`,{href:l.agaveSource,children:`AGAVE on GitHub`})]})]}),(0,y.jsx)(T,{})]})}function D(){return(0,y.jsx)(e,{id:`about`,title:`About`,children:(0,y.jsxs)(`div`,{children:[(0,y.jsxs)(`div`,{className:`prose`,children:[(0,y.jsx)(`p`,{children:`After a master's degree in Physics, with study in experimental particle physics and laser optics, I left school to become a software engineer and start a new phase of life in Seattle. I quickly realized that computer graphics was the area that was the most exciting to me, combining my interests in art, math, and science.`}),(0,y.jsx)(`p`,{children:`I’ve spent my career on high-quality rendering and visualization: interactive 3D product configurators, a GPU production renderer at Studio GPU, real-time viewport graphics for DreamWorks Animation’s animation tools, and a WebGL engine for interactive 3D mobile ads at Amobee. My career has brought me into business software, animation production, mobile advertising, and scientific visualization.`}),(0,y.jsx)(`p`,{children:`Since 2016 I’ve been at the Allen Institute (in its Cell Science accelerator), where I lead a team of about 20 building software for imaging, data and visualization. My own work centers on rendering volumetric timelapse images of collections of living human cells, most of all AGAVE, an open-source path tracer for 3D microscopy.`})]}),(0,y.jsx)(`div`,{className:`about-skills`,"aria-label":`Skills`,children:t.map(e=>(0,y.jsx)(`ul`,{className:`skills`,children:e.map(e=>(0,y.jsx)(`li`,{children:e},e))},e.join()))})]})})}function O(){return(0,y.jsx)(e,{id:`contact`,title:`Contact`,children:(0,y.jsxs)(`div`,{children:[(0,y.jsxs)(`p`,{className:`prose`,children:[`The best way to reach me is by email at`,` `,(0,y.jsx)(`a`,{href:l.emailHref,children:(0,y.jsx)(p,{value:l.email})}),`.`]}),(0,y.jsxs)(`ul`,{className:`social`,children:[(0,y.jsx)(`li`,{children:(0,y.jsxs)(`a`,{href:l.linkedin,children:[(0,y.jsx)(u,{"aria-hidden":`true`}),`LinkedIn`]})}),(0,y.jsx)(`li`,{children:(0,y.jsxs)(`a`,{href:l.instagram,children:[(0,y.jsx)(d,{"aria-hidden":`true`}),`Instagram`]})}),(0,y.jsx)(`li`,{children:(0,y.jsxs)(`a`,{href:l.github,children:[(0,y.jsx)(f,{"aria-hidden":`true`}),`GitHub`]})})]})]})})}function k(){return(0,y.jsx)(o,{current:`home`,children:(0,y.jsxs)(`main`,{children:[(0,y.jsx)(E,{}),(0,y.jsx)(D,{}),(0,y.jsx)(O,{})]})})}c(k);