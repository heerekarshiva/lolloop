// Sword, backpack and guns, built from simple shapes and fixed to the survivor's bones.
import * as THREE from 'three';
export function addGear(hero) {
  const mat = c => new THREE.MeshStandardMaterial({color: c, roughness: .6, metalness: .3});
  const box = (g, c, w, h, d, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const rot = hero.rotation.y, pos = hero.position.clone();
  hero.rotation.y = 0; hero.position.set(0, 0, 0); hero.updateMatrixWorld(true);
  const fix = (bone, g, dx = 0, dy = 0, dz = 0) => {
    const b = hero.getObjectByName(bone); if (!b) return console.warn('Missing bone', bone);
    b.getWorldPosition(g.position); g.position.add(new THREE.Vector3(dx, dy, dz)); hero.add(g); g.updateMatrixWorld(true); b.attach(g);
  };
  const make = name => { const g = new THREE.Group(); g.name = 'gear_' + name; return g; };
  const sword = make('sword'); box(sword, 0xc9cdd2, .05, .02, .75, 0, 0, .46); box(sword, 0x8a6a35, .2, .04, .04, 0, 0, .08); box(sword, 0x3a2618, .04, .04, .16);
  fix('RightHand', sword);
  const pack = make('pack'); box(pack, 0x5c5136, .34, .44, .18, 0, 0, -.19); box(pack, 0x4a412b, .26, .16, .08, 0, -.1, -.31);
  for (const x of [-.12, .12]) { box(pack, 0x2c261a, .045, .4, .03, x, .03, .13); box(pack, 0x2c261a, .045, .03, .3, x, .23, -.02); }
  fix(hero.getObjectByName('UpperChest') ? 'UpperChest' : hero.getObjectByName('Chest') ? 'Chest' : 'Spine', pack);
  for (const [name, len, color] of [['pistol', .22, 0x222222], ['rifle', .75, 0x2b2b26], ['smg', .42, 0x333333], ['shotgun', .7, 0x4a2f1c]]) {
    const g = make(name); box(g, color, .06, .09, len, 0, .02, len / 2 - .08); box(g, color, .05, .13, .06, 0, -.06, 0);
    box(g, 0xffd060, .14, .14, .14, 0, .03, len).name = 'flash';
    fix('RightHand', g);
  }
  hero.rotation.y = rot; hero.position.copy(pos);
  showGear(hero, 'sword', 0);
}
export function showGear(root, w, flash) {
  root.traverse(o => { if (o.name.startsWith('gear_') && o.name !== 'gear_pack') o.visible = o.name === 'gear_' + w; else if (o.name === 'flash') o.visible = flash > 0; });
}
