import * as THREE from 'three';
import { createRenderer, disposeRenderer } from './renderer';
import { createLoop, type GameLoopState, type LoopCallbacks } from './loop';
import { createInputManager, type InputManager } from './input';
import { createQualityManager, type QualityManager } from './quality';
import { createParticleSystem, type ParticleSystem } from './vfx';
import { createLightingRig, type LightingPreset, type LightingRig } from './lighting';

export interface SceneContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  loop: ReturnType<typeof createLoop>;
  input: InputManager;
  quality: QualityManager;
  vfx: ParticleSystem;
  lighting: LightingRig;
  container: HTMLElement;
  dispose(): void;
}

export interface SceneOptions {
  container: HTMLElement;
  preset?: LightingPreset;
  cameraPos?: [number, number, number];
  cameraTarget?: [number, number, number];
  fov?: number;
  near?: number;
  far?: number;
  onUpdate?: (dt: number, state: GameLoopState) => void;
  onRender?: (alpha: number) => void;
}

async function buildEnvironmentMap(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene
): Promise<THREE.WebGLRenderTarget | null> {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js');
    const room = new RoomEnvironment();
    const rt = pmrem.fromScene(room, 0.04);
    scene.environment = rt.texture;
    room.dispose();
    pmrem.dispose();
    return rt;
  } catch {
    return null;
  }
}

export async function createGameScene(options: SceneOptions): Promise<SceneContext> {
  const {
    container,
    preset = 'day',
    cameraPos = [0, 5, 10],
    cameraTarget = [0, 0, 0],
    fov = 50,
    near = 0.1,
    far = 1000,
  } = options;

  // 1. Scene and Camera
  const scene = new THREE.Scene();
  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);
  const camera = new THREE.PerspectiveCamera(fov, width / height, near, far);
  camera.position.set(...cameraPos);
  camera.lookAt(...cameraTarget);

  // 2. Renderer (ACESFilmic, sRGB, DPR cap 2, PCFSoftShadowMap)
  const renderer = createRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(width, height);
  container.appendChild(renderer.domElement);

  // 3. Quality manager + auto-downgrade subscription
  const quality = createQualityManager();
  await quality.autoDetect(renderer);
  quality.applyToRenderer(renderer);

  const unsubQuality = quality.subscribe(() => {
    quality.applyToRenderer(renderer);
  });

  // 4. Environment map + Lighting + Fog
  const envTarget = await buildEnvironmentMap(renderer, scene);
  const lighting = createLightingRig(scene, preset);

  // 5. VFX particle system
  const vfx = createParticleSystem(scene, quality.settings.particleCount);

  // 6. Input manager
  const input = createInputManager(container);

  // 7. ResizeObserver
  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const { width: w, height: h } = entry.contentRect;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    }
  });
  observer.observe(container);

  // 8. Fixed-timestep Loop (60Hz) + live FPS quality monitor
  const callbacks: LoopCallbacks = {
    update(dt: number, state: GameLoopState) {
      vfx.update(dt);
      if (state.frame > 60) {
        quality.checkFPS(state.fps);
      }
      options.onUpdate?.(dt, state);
    },
    render(alpha: number) {
      renderer.render(scene, camera);
      options.onRender?.(alpha);
    },
  };
  const loop = createLoop(callbacks);
  loop.start();

  // 9. Dispose everything safely
  function dispose() {
    loop.stop();
    unsubQuality();
    input.dispose();
    quality.dispose();
    lighting.dispose(scene);
    vfx.dispose();
    if (envTarget) {
      scene.environment = null;
      envTarget.dispose();
    }
    disposeScene(scene);
    disposeRenderer(renderer);
    observer.disconnect();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  }

  return {
    scene,
    camera,
    renderer,
    loop,
    input,
    quality,
    vfx,
    lighting,
    container,
    dispose,
  };
}

export function disposeScene(scene: THREE.Scene): void {
  const textureKeys: (keyof THREE.MeshStandardMaterial)[] = [
    'map',
    'normalMap',
    'roughnessMap',
    'aoMap',
    'emissiveMap',
    'metalnessMap',
    'envMap',
    'lightMap',
  ] as (keyof THREE.MeshStandardMaterial)[];

  scene.traverse((object) => {
    if ((object as THREE.Mesh).isMesh || (object as THREE.Points).isPoints) {
      const m = object as THREE.Mesh | THREE.Points;
      m.geometry?.dispose();

      const disposeMaterial = (mat: THREE.Material) => {
        const stdMat = mat as THREE.MeshStandardMaterial;
        for (const key of textureKeys) {
          const tex = stdMat[key] as THREE.Texture | null | undefined;
          if (tex && typeof tex.dispose === 'function') tex.dispose();
        }
        mat.dispose();
      };

      if (Array.isArray(m.material)) {
        m.material.forEach(disposeMaterial);
      } else if (m.material) {
        disposeMaterial(m.material);
      }
    }

    if ((object as THREE.SkinnedMesh).isSkinnedMesh) {
      const sm = object as THREE.SkinnedMesh;
      sm.skeleton?.bones.forEach((bone) => scene.remove(bone));
    }
  });

  if (scene.environment) {
    scene.environment.dispose();
    scene.environment = null;
  }
  scene.clear();
}
