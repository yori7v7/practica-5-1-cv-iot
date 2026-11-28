const base = [
  [0,0,0], [-.19,-.23,.04], null, null, null, [-.3,-.78,0], null, null, null,
  [0,-1,0], null, null, null, [.23,-.92,0], null, null, null, [.45,-.74,0], null, null, null,
];
export const FIST = 'FFFFF';
export const INDEX = 'FEFFF';

export function hand(label, pose, { direction = 0, aspect = 16 / 9, scale = 0.20, rotate = 0,
  flip = false, toward = false, pinch = true } = {}) {
  const points = base.map(point => point && [...point]);
  for (const [which, start] of [1,5,9,13,17].entries()) {
    const p = points[start];
    const at = (v, n) => p.map((value, i) => value + v[i] * n);
    if (pose[which] === 'E') {
      const t = direction * Math.PI / 180;
      const v = which === 0 ? [-.32,-.03,0] : which === 1
        ? toward ? [0,.002,.29] : [Math.sin(t)*.29,-Math.cos(t)*.29,0]
        : [which === 2 && pose === 'FEEFF' ? .15 : (which - 2) * .032,-.28,0];
      for (let n = 1; n <= 3; n++) points[start + n] = at(v, n);
    } else if (which === 0) {
      points[2] = [-.35,-.43,.085];
      points[3] = [-.17,-.6,.18];
      points[4] = [-.06,-.64,.24];
    } else {
      points[start + 1] = at([0,-.18,0], 1);
      points[start + 2] = at([0,-.18,.19], 1);
      points[start + 3] = at([0,.02,.24], 1);
    }
  }
  if (pose === 'FFEEE' && pinch) points[4] = [...points[8]];
  const radians = rotate * Math.PI / 180;
  const rotated = points.map(([x,y,z]) => [x*Math.cos(radians)-y*Math.sin(radians),
    x*Math.sin(radians)+y*Math.cos(radians),z]);
  const world = rotated.map(([x,y,z]) => ({ x: x*scale, y: y*scale, z: z*scale }));
  const landmarks = rotated.map(([x,y,z]) => ({ x: (label === 'Left' ? .31 : .68) +
    (flip ? x : -x)*scale/aspect, y: .55+y*scale, z: z*scale/aspect }));
  return { label, score: .97, world, landmarks };
}

export const gesture = (kind, code = null, leftNeutral = kind === 'direction' || kind === 'stop') =>
  ({ kind, code, leftNeutral });

const palm = [[0, 0, 0], [-.19, -.23, .04], [-.29, -.91, -.025], [0, -1, 0],
  [.24, -.94, .015], [.44, -.80, .035]];
const bones = [[.36, .215, .155], [.42, .245, .17], [.39, .222, .153], [.315, .17, .13]];
const thumb = {
  open: [[-.46, -.41, .02], [-.69, -.54, .04], [-.87, -.63, .11]],
  folded: [[-.42, -.43, .15], [-.32, -.61, .30], [-.11, -.66, .36]],
  across: [[-.47, -.34, .26], [-.27, -.56, .37], [-.03, -.64, .41]],
  radial: [[-.425, -.33, .16], [-.545, -.40, .30], [-.585, -.48, .45]],
  wrapped: [[-.39, -.47, .14], [-.46, -.64, .27], [-.39, -.82, .34]],
  ok: [[-.49, -.47, .10], [-.58, -.69, .28], [-.47, -.98, .425]],
};
const curled = [[42, 119, 156], [53, 141, 192], [61, 155, 211], [48, 134, 180]];
const straight = [[5, 21, 35], [-5, 12, 29], [10, 31, 51], [14, 36, 56]];
const radians = degree => degree * Math.PI / 180;

// Construct articulated fingers with different phalanx lengths, natural curl,
// and reproducible measurement noise. These are synthetic, not camera captures.
export function naturalHand(label, pose, {
  thumbType = pose[0] === 'E' ? 'open' : pose === 'FFEEE' ? 'ok' : 'folded',
  aspect = 16 / 9, scale = .18, direction = 0, tilt = 0, turn = 0, roll = 0, flip = false,
  bearings = {}, inclinations = {}, noise = .0035, seed = 1, tipGap = 0,
  x = label === 'Left' ? .34 : .67, y = .58, score = .94,
} = {}) {
  const points = [[...palm[0]], [...palm[1]], ...thumb[thumbType].map(v => [...v])];
  const spread = pose === 'FEEFF' ? [-15, 15, 13, 24] : [-10, 1, 12, 24];
  for (let finger = 0; finger < bones.length; finger++) {
    const bearing = radians(bearings[finger] ?? spread[finger]);
    const bend = inclinations[finger] ?? (pose[finger + 1] === 'E' ? straight[finger] : curled[finger]);
    let joint = palm[finger + 2];
    points.push([...joint]);
    bones[finger].forEach((length, part) => {
      const flex = radians(bend[part]);
      joint = [joint[0] + length * Math.sin(bearing) * Math.cos(flex),
        joint[1] - length * Math.cos(bearing) * Math.cos(flex), joint[2] + length * Math.sin(flex)];
      points.push(joint);
    });
  }
  if (pose === 'FFEEE') {
    points[6] = [-.461, -1.206, .115];
    points[7] = [-.512, -1.171, .326];
    points[8] = [-.474 + tipGap, -1.029, .445];
  }
  const a = radians(tilt), b = radians(turn), r = radians(direction - (bearings[0] ?? spread[0]));
  const c = radians(roll);
  const wiggle = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 2 ** 32 - .5) * 2 * noise;
  };
  const world = points.map(([u, v, w]) => {
    const lateral = u * Math.cos(c) + w * Math.sin(c);
    const wristDepth = -u * Math.sin(c) + w * Math.cos(c);
    const pitch = v * Math.cos(a) - wristDepth * Math.sin(a);
    const depth = v * Math.sin(a) + wristDepth * Math.cos(a);
    const yaw = lateral * Math.cos(b) + depth * Math.sin(b);
    return [yaw * Math.cos(r) - pitch * Math.sin(r), yaw * Math.sin(r) + pitch * Math.cos(r),
      -lateral * Math.sin(b) + depth * Math.cos(b)].map(value => value + wiggle());
  });
  const xyz = ([u, v, w]) => ({ x: u, y: v, z: w });
  return {
    label, score,
    world: world.map(([u, v, w]) => xyz([u * scale, v * scale, w * scale])),
    landmarks: world.map(([u, v, w]) => xyz([x + (flip ? u : -u) * scale / aspect,
      y + v * scale, w * scale / aspect])),
  };
}
