import * as THREE from 'three';
import {
  createEmber,
  createGlacio,
  createNPC,
  createProp,
  type CharacterMesh,
  type NPCTheme,
  type NPCVariant,
  type PropType,
} from '@/lib/engine/characters';
import { cloneGLTF, loadGLTF } from '@/lib/assets/loader';

export type CharacterId = 'ember' | 'glacio';
export type CharacterAnimState = 'idle' | 'run' | 'jump' | 'hit' | 'win' | 'lose';

export class AnimationController {
  readonly root: THREE.Object3D;
  readonly mixer: THREE.AnimationMixer;
  private actions = new Map<CharacterAnimState, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  private currentState: CharacterAnimState = 'idle';
  private elapsed = 0;

  constructor(root: THREE.Object3D, clips: THREE.AnimationClip[], mixer?: THREE.AnimationMixer) {
    this.root = root;
    this.mixer = mixer ?? new THREE.AnimationMixer(root);

    const states: CharacterAnimState[] = ['idle', 'run', 'jump', 'hit', 'win', 'lose'];
    for (const st of states) {
      const clip = THREE.AnimationClip.findByName(clips, st);
      if (clip) {
        const action = this.mixer.clipAction(clip);
        if (st === 'jump' || st === 'hit') {
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
        }
        this.actions.set(st, action);
      }
    }
    this.play('idle');
  }

  get state(): CharacterAnimState {
    return this.currentState;
  }

  play(nextState: CharacterAnimState, fadeSec = 0.18): void {
    this.currentState = nextState;
    const next = this.actions.get(nextState);
    if (!next) return;
    if (this.current && this.current !== next) {
      next.reset();
      next.crossFadeFrom(this.current, fadeSec, true);
    } else if (nextState === 'jump' || nextState === 'hit') {
      next.reset();
    }
    next.play();
    this.current = next;
  }

  update(dt: number): void {
    this.elapsed += dt;
    this.mixer.update(dt);
    // Subtle breathing secondary motion during idle
    if (this.currentState === 'idle') {
      const breath = 1 + Math.sin(this.elapsed * 2.5) * 0.02;
      this.root.scale.y = breath;
    } else if (Math.abs(this.root.scale.y - 1) > 0.001) {
      this.root.scale.y += (1 - this.root.scale.y) * Math.min(1, dt * 10);
    }
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.actions.clear();
  }
}

export interface LoadedCharacter extends CharacterMesh {
  controller: AnimationController;
}

const MODEL_PATHS: Record<CharacterId, string> = {
  ember: '/models/ember.glb',
  glacio: '/models/glacio.glb',
};

async function modelExists(url: string): Promise<boolean> {
  if (typeof fetch === 'undefined') return false;
  try {
    const res = await fetch(url, { method: 'HEAD' });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Loads Ember or Glacio from /models/*.glb if present in public/models,
 * otherwise builds the smooth procedural character with AnimationController.
 */
export async function loadCharacter(
  id: CharacterId,
  scale = 1.0,
): Promise<LoadedCharacter> {
  const url = MODEL_PATHS[id];
  if (await modelExists(url)) {
    try {
      const gltf = await loadGLTF(url);
      const cloned = await cloneGLTF(gltf);
      const group = new THREE.Group();
      group.add(cloned);
      group.scale.setScalar(scale);
      const controller = new AnimationController(group, gltf.animations);
      return {
        group,
        mixer: controller.mixer,
        controller,
        playAction(name) {
          if (name === 'land') controller.play('idle');
          else controller.play(name);
        },
        update(dt) {
          controller.update(dt);
        },
        dispose() {
          controller.dispose();
          group.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) {
              const m = o as THREE.Mesh;
              m.geometry?.dispose();
              if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
              else m.material?.dispose();
            }
          });
        },
      };
    } catch {
      /* fallback to procedural */
    }
  }

  const procedural = id === 'ember' ? createEmber(scale) : createGlacio(scale);
  const controller: AnimationController = new AnimationController(
    procedural.group,
    [],
    procedural.mixer,
  );
  // Route controller.play through procedural.playAction for procedural clips
  const originalPlay = controller.play.bind(controller);
  controller.play = (state: CharacterAnimState, fadeSec?: number) => {
    originalPlay(state, fadeSec);
    procedural.playAction(state);
  };

  return {
    ...procedural,
    controller,
  };
}

export { createEmber, createGlacio, createNPC, createProp };
export type { CharacterMesh, NPCTheme, NPCVariant, PropType };
