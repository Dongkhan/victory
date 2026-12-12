// Final screen pass: ink outlines from depth + either soft color or 1988 Mac 1-bit ordered dithering.
import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const StyleShader = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uPixel: { value: 2 },
    uMode: { value: 1 },
    uNear: { value: 0.1 },
    uFar: { value: 100 },
    uInk: { value: new THREE.Color('#111111') },
    uPaper: { value: new THREE.Color('#f4f1e6') },
    uEdge: { value: 0.0075 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform vec2 uRes;
    uniform float uPixel;
    uniform int uMode;
    uniform float uNear;
    uniform float uFar;
    uniform vec3 uInk;
    uniform vec3 uPaper;
    uniform float uEdge;
    varying vec2 vUv;

    // 1 / viewZ is linear across a flat surface in screen space, so its Laplacian is zero on planes
    float invZ(vec2 uv){
      float d = texture2D(tDepth, uv).x;
      float vz = (uNear * uFar) / ((uFar - uNear) * d - uFar);
      return 1.0 / vz;
    }
    vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    float bayer(vec2 p){
      int i = int(mod(p.x, 4.0)) + int(mod(p.y, 4.0)) * 4;
      float B[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
      return (B[i] + 0.5) / 16.0;
    }
    void main(){
      vec2 px = 1.0 / uRes;
      float o = uMode == 1 ? uPixel : 1.0;
      vec2 uv = vUv;
      if(uMode == 1){
        vec2 cell = uPixel * px;
        uv = (floor(vUv / cell) + 0.5) * cell;
      }
      vec3 col = pow(aces(texture2D(tDiffuse, uv).rgb), vec3(1.0 / 2.2));

      float c = invZ(uv);
      float l = invZ(uv - vec2(px.x * o, 0.0));
      float r = invZ(uv + vec2(px.x * o, 0.0));
      float u = invZ(uv + vec2(0.0, px.y * o));
      float d = invZ(uv - vec2(0.0, px.y * o));
      float lap = (abs(l + r - 2.0 * c) + abs(u + d - 2.0 * c)) / max(abs(c), 1e-5);
      float line = step(uEdge, lap);

      if(uMode == 0){
        col = mix(col, vec3(0.09, 0.07, 0.11), line * 0.8);
        gl_FragColor = vec4(col, 1.0);
        return;
      }
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      float lL = dot(pow(aces(texture2D(tDiffuse, uv - vec2(px.x * o, 0.0)).rgb), vec3(1.0 / 2.2)), vec3(0.299, 0.587, 0.114));
      float lR = dot(pow(aces(texture2D(tDiffuse, uv + vec2(px.x * o, 0.0)).rgb), vec3(1.0 / 2.2)), vec3(0.299, 0.587, 0.114));
      float lU = dot(pow(aces(texture2D(tDiffuse, uv + vec2(0.0, px.y * o)).rgb), vec3(1.0 / 2.2)), vec3(0.299, 0.587, 0.114));
      float lD = dot(pow(aces(texture2D(tDiffuse, uv - vec2(0.0, px.y * o)).rgb), vec3(1.0 / 2.2)), vec3(0.299, 0.587, 0.114));
      float lumEdge = step(0.22, max(abs(lR - lL), abs(lU - lD)));
      float inkLine = max(line, lumEdge * 0.85);
      lum = clamp((lum - 0.05) * 1.28, 0.0, 1.0);
      float bit = step(bayer(floor(gl_FragCoord.xy / uPixel)), lum);
      bit *= 1.0 - inkLine;
      gl_FragColor = vec4(mix(uInk, uPaper, bit), 1.0);
    }
  `,
};

export class StylePass extends ShaderPass {
  constructor(camera) {
    super(StyleShader);
    this.camera = camera;
  }
  render(renderer, writeBuffer, readBuffer, deltaTime, maskActive) {
    this.uniforms.tDepth.value = readBuffer.depthTexture;
    this.uniforms.uRes.value.set(readBuffer.width, readBuffer.height);
    this.uniforms.uNear.value = this.camera.near;
    this.uniforms.uFar.value = this.camera.far;
    super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
  }
}
