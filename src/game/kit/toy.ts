import * as THREE from "three";

/**
 * The one material of the whole toy world: matte plastic with a soft bright rim, the way light wraps
 * round a rubber toy. Cached, so a thousand red things share one red.
 */
const RIM = /* glsl */ `
  float toyRim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.6);
  outgoingLight += diffuseColor.rgb * toyRim * 0.42 + vec3(toyRim * 0.06);
`;

/** How fast the world drops away with distance; 0 is flat. */
export const bend = { value: 0 };

export function addRim<T extends THREE.Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.bend = bend;
    shader.vertexShader = `uniform float bend;\n${shader.vertexShader}`.replace(
      "#include <project_vertex>",
      "#include <project_vertex>\n  mvPosition.y -= bend * mvPosition.z * mvPosition.z;\n  gl_Position = projectionMatrix * mvPosition;"
    );
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `${RIM}\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "toy-rim";
  return material;
}

interface ToyOptions {
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  opacity?: number;
  map?: THREE.Texture;
  side?: THREE.Side;
}

const cache = new Map<string, THREE.MeshStandardMaterial>();

export function toy(color: string, options: ToyOptions = {}): THREE.MeshStandardMaterial {
  const { map, ...rest } = options;
  const key = `${color}|${JSON.stringify(rest)}|${map?.uuid ?? ""}`;
  let material = cache.get(key);
  if (!material) {
    material = addRim(
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.52,
        metalness: 0,
        envMapIntensity: 0.9,
        ...rest,
        ...(map ? { map } : {}),
        transparent: options.opacity !== undefined && options.opacity < 1,
      })
    );
    cache.set(key, material);
  }
  return material;
}

/** A small canvas painted once and used as a texture. */
export function painted(size: number, paint: (ctx: CanvasRenderingContext2D, size: number) => void, repeat?: [number, number]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  paint(canvas.getContext("2d")!, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  if (repeat) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(...repeat);
  }
  return texture;
}

/** The red gingham of Umay's bow. */
let ginghamTexture: THREE.Texture | undefined;
export function gingham() {
  ginghamTexture ??= painted(
    64,
    (ctx, s) => {
      ctx.fillStyle = "#fff8f0";
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = "rgba(226,45,52,.55)";
      ctx.fillRect(0, 0, s / 2, s);
      ctx.fillRect(0, 0, s, s / 2);
    },
    [5, 5]
  );
  return ginghamTexture;
}

/** Knitted ribs for the hat. */
let knitTexture: THREE.Texture | undefined;
export function knit() {
  knitTexture ??= painted(
    64,
    (ctx, s) => {
      ctx.fillStyle = "#f04447";
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "rgba(120,10,20,.35)";
      ctx.lineWidth = 5;
      for (let y = -s; y < s * 2; y += 16) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s / 2, y + 16);
        ctx.lineTo(s, y);
        ctx.stroke();
      }
    },
    [14, 7]
  );
  return knitTexture;
}

/** One big character (a letter, a number, an emoji-free sign) as a texture. */
const glyphs = new Map<string, THREE.Texture>();
export function glyph(text: string, color = "#ffffff", font = "Gluten") {
  const key = `${text}|${color}`;
  let texture = glyphs.get(key);
  if (!texture) {
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-gluten") || font;
    texture = painted(256, (ctx, s) => {
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `800 ${text.length > 1 ? s * 0.6 : s * 0.82}px ${family}, sans-serif`;
      ctx.fillText(text, s / 2, s * 0.54);
    });
    glyphs.set(key, texture);
  }
  return texture;
}

/** A soft round shadow for things that move a lot; a real shadow map cannot reach everywhere. */
let blobTexture: THREE.Texture | undefined;
export function blob() {
  blobTexture ??= painted(128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(20,30,70,.5)");
    g.addColorStop(0.6, "rgba(20,30,70,.18)");
    g.addColorStop(1, "rgba(20,30,70,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
  return blobTexture;
}
