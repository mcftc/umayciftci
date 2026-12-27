import * as THREE from "three";
import { LEARN } from "../../kit/palette";

/** Seconds, shared by every bubble. */
export const filmTime = { value: 0 };

/**
 * Soap film: almost nothing in the middle, a bright rainbow at the edge that swims slowly, two window
 * reflections, and a skin that wobbles. `tint` makes a red bubble clearly red.
 */
function film(tint: string | null) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: filmTime, tint: { value: new THREE.Color(tint ?? "#ffffff") }, amount: { value: tint ? 1 : 0 } },
    vertexShader: /* glsl */ `
      uniform float time; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        vec3 seat = vec3(modelMatrix[3][0], modelMatrix[3][1], 0.0);
        float w = sin(position.y*3.1 + time*2.3 + seat.x*4.0)*0.018 + sin(position.x*4.3 - time*1.9 + seat.y*3.0)*0.018;
        vec3 p = position * (1.0 + w);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float time; uniform vec3 tint; uniform float amount; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      vec3 rainbow(float t){ return 0.5 + 0.5*cos(6.28318*(t + vec3(0.0, 0.33, 0.67))); }
      void main(){
        vec3 n = normalize(vN);
        float f = 1.0 - max(dot(n, normalize(vV)), 0.0);
        float swirl = sin(vP.y*4.0 + time*0.7 + sin(vP.x*3.0 + time*0.5)*1.6);
        vec3 c = rainbow(f*1.6 + swirl*0.14 + time*0.03);
        c = mix(c*0.6 + 0.45, tint*(0.82 + 0.3*c), amount*0.86);
        float edge = pow(f, 2.2);
        float a = mix(0.10 + amount*0.30, 0.95, edge);
        vec2 h = n.xy;
        float win = smoothstep(0.17, 0.11, max(abs(h.x + 0.42)*1.15, abs(h.y - 0.46)))*step(0.012, abs(h.x + 0.42))*step(0.012, abs(h.y - 0.46));
        float low = smoothstep(0.17, 0.0, distance(h, vec2(0.46, -0.52)))*0.55;
        c = mix(c, vec3(1.0), clamp(win*0.92 + low, 0.0, 1.0));
        a = max(a, win*0.9 + low);
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
  });
}

let clear: THREE.ShaderMaterial | undefined;
const tinted = new Map<number, THREE.ShaderMaterial>();
export function filmOf(colour: number | null) {
  if (colour === null) return (clear ??= film(null));
  if (!tinted.has(colour)) tinted.set(colour, film(LEARN[colour].hex));
  return tinted.get(colour)!;
}
