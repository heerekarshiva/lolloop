// Player and vehicle camera, plus safe vehicle exit.
export function createView({THREE, R, world, camera, manCol}) {
  const V = () => new THREE.Vector3(), goal = V(), aim = V(), from = V(), fromAim = V(), dir = V();
  const ball = new R.Ball(.4), rot = {x: 0, y: 0, z: 0, w: 1}, zooms = [1, 1.45, .75];
  let foot = 'first', zoom = 1, seen = null, ease = 1, boom = 0, height = 0;
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  // Sweeps a ball, not a thin ray, so the lens cannot slip past wall corners.
  const reach = (start, max, body) => {
    const h = world.castShape(start, rot, dir, ball, 0, max, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, manCol, body);
    return h ? h.time_of_impact ?? h.timeOfImpact ?? h.toi : max;
  };
  return {
    // V key or camera button: vehicle distance while driving, first/third person on foot.
    toggle(car) { if (car) zoom = zooms[(zooms.findIndex(z => Math.abs(z - zoom) < .01) + 1) % 3]; else foot = foot === 'first' ? 'third' : 'first'; },
    wheel(delta) { zoom = Math.min(2.2, Math.max(.6, zoom * Math.exp(delta * .001))); },
    // Returns whether the player model should be drawn.
    update(dt, {car, hero, yaw, pitch, bob}) {
      const changed = car !== seen;
      if (changed) { seen = car; ease = 0; from.copy(camera.position); camera.getWorldDirection(fromAim).multiplyScalar(6).add(from); }
      dir.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      if (car || foot === 'third') {
        const p = car ? car.root.position : hero.position, h = p.y + (car ? Math.max(2, car.size.y * .6) : 1.7);
        // Height is damped so bumps move the view only slightly; x and z stay locked to the target.
        height = changed ? h : damp(height, h, 10, dt); aim.set(p.x, height, p.z);
        const want = car ? car.size.z * 1.8 * zoom * Math.min(1.5, Math.max(1, 1 / camera.aspect)) : 3.5;
        const free = Math.max(car ? 1 : .5, reach(aim, want, car?.body));
        // Pull in at once when blocked, ease back out afterwards.
        boom = changed || free < boom ? free : damp(boom, free, 4, dt);
        goal.copy(aim).addScaledVector(dir, boom);
      } else {
        goal.copy(hero.position); goal.y += 1.7 + bob; aim.copy(goal).sub(dir);
      }
      ease = Math.min(1, ease + dt / .8);
      const t = ease * ease * (3 - 2 * ease);
      camera.position.lerpVectors(from, goal, t); camera.lookAt(fromAim.clone().lerp(aim, t));
      return !car && foot === 'third';
    },
    // A grounded, unobstructed spot beside (then behind or ahead of) the vehicle, as capsule centre.
    exitSpot(car) {
      const c = car.root.position, f = V().set(0, 0, 1).applyQuaternion(car.root.quaternion).setY(0).normalize(), s = V().set(f.z, 0, -f.x);
      const side = car.size.x / 2 + 1.2, end = car.size.z / 2 + 1.2;
      for (const [v, d] of [[s, side], [s, -side], [f, -end], [f, end]]) {
        const top = V().copy(c).addScaledVector(v, d); top.y += 1.5;
        const g = world.castRay(new R.Ray(top, {x: 0, y: -1, z: 0}), 9, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, manCol, car.body);
        if (!g) continue;
        const p = top.clone(); p.y -= g.timeOfImpact - 1; // capsule reaches .9 below its centre
        const to = p.clone().sub(c), len = to.length();
        if (world.castRay(new R.Ray(c, to.divideScalar(len)), len, true, R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, manCol, car.body)) continue;
        if (!world.intersectionWithShape(p, rot, new R.Capsule(.55, .35), R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, manCol)) return p;
      }
    }
  };
}
