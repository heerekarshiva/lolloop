import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as THREE from 'three';
import { createQualityManager } from '../../lib/engine/quality';
import { createCameraEase, easeCameraTo } from '../../lib/engine/vfx';
import { GAMES } from '../../lib/games';
import { isValidSlug, getAllSlugs } from '../../lib/games/registry';

describe('createQualityManager', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('defaults to medium and persists manual setLevel choices', () => {
    const q = createQualityManager();
    expect(q.level).toBe('medium');
    q.setLevel('high');
    expect(q.level).toBe('high');
    expect(localStorage.getItem('lolloop.quality')).toBe('high');
    q.dispose();
  });

  it('auto-downgrades after 2 seconds below 45 FPS', () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);

    const q = createQualityManager();
    q.setLevel('high');

    now = 100;
    q.checkFPS(30);
    expect(q.level).toBe('high');

    now = 2200; // >= 2000ms under 45 FPS -> medium
    q.checkFPS(30);
    expect(q.level).toBe('medium');

    now = 2250; // start new 2s observation window at medium
    q.checkFPS(25);
    expect(q.level).toBe('medium');

    now = 4300; // >= 2000ms under 45 FPS -> low
    q.checkFPS(25);
    expect(q.level).toBe('low');

    q.dispose();
    vi.restoreAllMocks();
  });
});

describe('camera easing', () => {
  it('moves camera smoothly toward target position', () => {
    const cam = new THREE.PerspectiveCamera();
    cam.position.set(0, 0, 0);
    const target = new THREE.Vector3(10, 0, 0);
    easeCameraTo(cam, target, new THREE.Vector3(0, 0, 0), 0.1, 10);
    expect(cam.position.x).toBeGreaterThan(5);
    expect(cam.position.x).toBeLessThan(10);
  });

  it('createCameraEase interpolates goalPos cleanly', () => {
    const cam = new THREE.PerspectiveCamera();
    cam.position.set(0, 0, 10);
    const rig = createCameraEase(cam);
    rig.setTarget(new THREE.Vector3(0, 5, 10), new THREE.Vector3(0, 2, 0));
    rig.update(0.1);
    expect(cam.position.y).toBeGreaterThan(0);
    expect(cam.position.y).toBeLessThan(5);
  });
});

describe('game registry parity', () => {
  it('contains all 50 canonical slugs from GAMES', () => {
    expect(GAMES).toHaveLength(50);
    expect(getAllSlugs()).toHaveLength(50);
    for (const g of GAMES) {
      expect(isValidSlug(g.slug)).toBe(true);
    }
  });
});
