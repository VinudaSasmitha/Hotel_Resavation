import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { M, V, pending, eye, openGate, lite } from './kit.js';
import { movers, batch } from './batch.js';
import { human, tickPeople } from './people.js';
import { makeNav } from './nav.js';
import { makeJourney } from './journey.js';
import { makeOutdoors, sky, U, MOODS, SKIES, skyOf, skyTurn } from './outdoors.js';
import { makeLift, makeLobby, makeFloor, makeDining } from './indoors.js';
import { LIGHTS, DECOR, ROOMS, roomById, SLOTS } from './data.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const ease = k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, q = new URLSearchParams(location.search);
export const STATUS = { free: '#17a56b', booked: '#d63f3f', held: '#f2bd1d' };

export function createWorld(canvas, veil, on, places) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  r.shadowMap.enabled = true; r.shadowMap.type = lite ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.ACESFilmicToneMapping; RectAreaLightUniformsLib.init();
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 1, .04, 1800), pm = new THREE.PMREMGenerator(r);
  const studio = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environment = studio;
  const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 4; scene.add(hemi, sun, sun.target);
  const pool = Array.from({ length: 5 }, () => { const l = new THREE.PointLight('#ffc98a', 0, 12, 2); scene.add(l); return l; }), win = lite ? new THREE.PointLight('#fff', 0, 11, 1.4) : new THREE.RectAreaLight('#fff', 0, 5, 2.4); scene.add(win);
  const out = makeOutdoors(), lift = makeLift(), lob = makeLobby(), flr = makeFloor(), din = makeDining(); scene.add(sky(), out.root, lift.g, lob.g, flr.g, din.g);
  const guide = human('guide'); scene.add(guide); guide.visible = false; eye.cam = cam;
  const J = makeJourney(places); J.ready.then(openGate); setTimeout(openGate, 6000); const WHO = { f: ['me_f', 'f'], m: ['me_m', 'm'], f2: ['g2', 'f'], m2: ['g1', 'm'], m3: ['g3', 'm'] }, bodies = {}, body = k => { if (!WHO[k]) k = 'f'; if (!bodies[k]) scene.add(bodies[k] = human(WHO[k][0], { sex: WHO[k][1], layer: 1 })); for (const n in bodies) bodies[n].visible = n === k; return bodies[k]; }; let me = body('f'), third = false, back = 0, head = 0;
  // glowing path on the floor
  const DN = 90, dots = new THREE.InstancedMesh(new THREE.CylinderGeometry(.045, .045, .006, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff6fae').multiplyScalar(1.7) }), DN), dO = new THREE.Object3D(); dots.frustumCulled = false; dots.visible = false; scene.add(dots); let path = null, pathU = 0;

  // ---- render chain, stepping down on slow devices
  const rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType }), comp = new EffectComposer(r, rt), ao = new GTAOPass(scene, cam, 4, 4), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .16, .5, 1.0);
  ao.updateGtaoMaterial({ radius: .45, distanceExponent: 1.4, thickness: 1, scale: 1.25, samples: 12 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 7, radiusExponent: 1, rings: 2, samples: 16 }); ao.blendIntensity = .8; comp.addPass(new RenderPass(scene, cam)); comp.addPass(ao); comp.addPass(bloom); comp.addPass(new OutputPass());
  let stage = 'out'; let level = q.has('q') ? +q.get('q') : lite ? 1 : 2, W = 1, H = 1, shDue = 3, sharp = Math.min(devicePixelRatio, 1.6), cap = Math.min(devicePixelRatio, 2); // 2 full, 1 no AO, 0 plain
  const size = () => { const b = canvas.parentElement.getBoundingClientRect(); W = Math.max(2, b.width); H = Math.max(2, b.height); const pr = lite ? sharp : Math.min(devicePixelRatio, [1, 1.35, 1.6][level]); r.setPixelRatio(pr); r.setSize(W, H, false); comp.setPixelRatio(pr); comp.setSize(W, H); if (lite) bloom.setSize(W * pr / 2, H * pr / 2); ao.enabled = level > 1 && stage !== 'out'; cam.aspect = W / H; cam.updateProjectionMatrix(); };

  // ---- places
  let mood = 'day', liftK = 0, mo = { ...MOODS.day }, custom = { light: 'warm', linen: 'plaster', decor: 'none' }, room = roomById(903), statusOn = false, statuses = {}, selected = null, slotSel = null, slotsShown = false;
  const L = { // point lights: x,y,z,intensity,distance
    out: [[17, 3.2, -2, 30, 16], [0, 3.6, 2, 50, 24], [-3, 1.5, 18, 26, 22, '#5fe0dc'], [24, 3.3, 11.6, 22, 18], [41, 3.3, 11.6, 22, 18]],
    lobby: [[-6.4, 2.6, 7, 16, 11], [5.6, 3, 7.5, 16, 12], [0, 4.2, 3, 18, 12], [0, 2.4, -1.2, 5, 5], [-1, 4.2, 14, 18, 13]],
    floor: [[3.6, 1.15, 6.45, 1.7, 4.5], [3.6, 1.15, 9.45, 1.7, 4.5], [6.4, 2.5, 8, 7, 9], [4.6, 2.5, 3.8, 5, 4.5], [2.6, 2.4, 1.2, 8, 9]],
    dining: [[0, 2.5, .3, 9, 9], [-5, 2.8, 1, 13, 11], [5, 2.8, 1, 13, 11], [0, 3, -4, 12, 11], [.45, 1.05, .45, .9, 3]],
  };
  const cube = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(.1, 1500, cube); let envRT = null, envDue = 0;
  const envAt = { out: [0, 12, 45], lobby: [0, 2.2, 9], floor: [6, 1.7, 8], dining: [0, 1.6, 1.6] };
  function capture() { cc.position.set(...envAt[stage]); const g = guide.visible, d = dots.visible; guide.visible = dots.visible = false; const ei = scene.environmentIntensity; scene.environment = studio; scene.environmentIntensity = mo.env * .5; cc.update(r, scene); scene.environmentIntensity = ei; // fixed ambient here, so bounced light cannot add up between captures
    guide.visible = g; dots.visible = d; const n = pm.fromCubemap(cube.texture); scene.environment = n.texture; envRT?.dispose(); envRT = n; }
  function light() {
    const inside = stage !== 'out' && stage !== 'dining', s = stage, c = custom.light;
    hemi.color.set(mo.sky); hemi.groundColor.set(mo.gnd); hemi.intensity = mo.hemi * (inside ? .5 : .62); scene.environmentIntensity = inside ? 1.05 : .8;
    sun.color.set(mo.sun); sun.intensity = mo.sunI * 1.25; const strolling = s === 'out' && C.mode === 'look', ex = { out: strolling ? 26 : 62, lobby: 16, floor: 9, dining: 12 }[s], t = { out: strolling ? V(Math.round(C.pos.x / 4) * 4, 0, Math.round(C.pos.z / 4) * 4) : V(12, 8, 2), lobby: V(0, 0, 9), floor: V(6, 1, 8), dining: V(0, 1, 0) }[s];
    sun.target.position.copy(t); sun.position.copy(V(...mo.dir).normalize().multiplyScalar(110)).add(t); const S = sun.shadow.camera; S.left = S.bottom = -ex; S.right = S.top = ex; S.near = 1; S.far = 260; S.updateProjectionMatrix();
    pool.forEach((l, i) => { const [x, y, z, k, d, col] = L[s][i]; l.position.set(x, y, z); l.distance = d; l.intensity = k * mo.lamp * (s === 'floor' ? (mood === 'night' ? .42 : .9) : s === 'dining' ? (mood === 'day' ? 2.4 : .55) : 1); l.color.set(col || (s === 'floor' && i < 3 ? LIGHTS[c][1] : '#ffc58c')); });
    win.position.set(6, 1.4, lite ? 9.6 : 10.9); if (!lite) win.lookAt(6, 1.2, 0); win.color.set(mo.hor); win.intensity = s === 'floor' ? [2.6, 2, .25][['day', 'sunset', 'night'].indexOf(mood)] * (lite ? 2.2 : 1) : 0; shDue = 3;
    M.bulb.emissiveIntensity = .5 + mo.lamp * 1.6; M.strip.emissiveIntensity = .35 + mo.lamp * 1.3; out.lobbyGlass.emissiveIntensity = mo.lamp * .5; out.city.material.opacity = mo.stars; out.hill.color.set(mood === 'night' ? '#16282f' : mood === 'sunset' ? '#7c7690' : '#5c8579'); out.pool.emissiveIntensity = .1 + mo.stars * .7; out.cityM.forEach(m => { m.emissiveIntensity = { day: 0, sunset: .5, night: 1.5 }[mood]; }); out.sign.material.emissiveIntensity = .25 + mo.lamp;
    r.toneMappingExposure = { day: stage === 'dining' ? 1.05 : inside ? .95 : .74, sunset: inside ? .95 : .8, night: stage === 'dining' ? .9 : inside ? .95 : 1.25 }[mood]; bloom.strength = .1 + mo.lamp * .16; paint(); envDue = 2;
  }
  let skyNow = 'day';
  function setMood(m, instant) { mood = m; if (m !== skyNow) { U.sa.value = skyOf(skyNow); U.oa.value = skyTurn(skyNow); U.ga.value = SKIES[skyNow][2]; skyNow = m; } U.sb.value = skyOf(m); U.ob.value = skyTurn(m); U.gb.value = SKIES[m][2]; U.sk.value = 0; U.sa.value ||= skyOf(m); const a = { ...mo }, b = MOODS[m], ca = {}, cb = {}, keys = ['top', 'hor', 'sun', 'deep', 'shal']; keys.forEach(k => { ca[k] = U[k].value.clone(); cb[k] = new THREE.Color(b[k]); }); const d0 = U.dir.value.clone(), d1 = V(...b.dir), s0 = U.stars.value; mo = { ...b }; light(); add(instant || calm ? .01 : 1.4, k => { keys.forEach(n => U[n].value.copy(ca[n]).lerp(cb[n], k)); U.dir.value.lerpVectors(d0, d1, k); U.stars.value = lerp(s0, b.stars, k); U.sk.value = k; if (k === 1) envDue = 2; }); }
  function setStage(s) {
    flr.roof(true);
    stage = s; out.hotel.visible = s === 'out' || s === 'dining'; out.park.visible = s !== 'lobby'; lift.g.visible = s === 'lobby' || s === 'floor'; lob.g.visible = s === 'lobby'; flr.g.visible = s === 'floor'; din.g.visible = s === 'dining'; guide.visible = false; dots.visible = false; ao.enabled = level > 1 && s !== 'out'; vel.set(0, 0);
    out.root.position.set(...{ out: [0, 0, 0], lobby: [0, -.12, 20], dining: [0, -.25, -40], floor: [6 - room.x, -room.y, 13.4] }[s]); 
    out.root.updateMatrixWorld(true); light();
  }
  function paint() { let i = 0; for (const [id, g] of out.bays) { i++; const s = statuses[id], m = g.material; if (statusOn && s) { m.color.set(STATUS[s]); m.emissive.set(STATUS[s]); m.emissiveIntensity = mood === 'night' ? .7 : .22; m.roughness = .5; m.metalness = 0; } else { m.color.set('#4f7f88'); m.metalness = .85; m.roughness = .08; m.emissive.set('#ffb878'); m.emissiveIntensity = mood !== 'day' && (i * 7919 % 10) < 6 ? mo.lamp * .5 : 0; } }
    const f = out.bays.get(selected); out.frame.visible = !!(statusOn && f); if (f) out.frame.position.set(f.position.x, f.position.y, .35);
    for (const [id, p] of out.slots) { const sl = p.userData.slot, me = id === slotSel; p.visible = slotsShown || me; p.material.color.set(me ? '#ffffff' : sl.taken || sl.busy ? STATUS.booked : STATUS.free); p.material.emissive.set(me ? '#c8447c' : sl.taken || sl.busy ? STATUS.booked : STATUS.free); p.material.emissiveIntensity = me ? .9 : .35; } }

  // ---- animation jobs, cancelled as a group whenever the visitor goes elsewhere
  let jobs = [], run = 0; const add = (d, f, done) => jobs.push({ t: 0, d, f, done });
  const anim = (d, f) => { const me = run; return new Promise((res, rej) => jobs.push({ t: 0, d, f, me, done: res, rej })); };
  const cancel = () => { run++; veil.classList.remove('on'); jobs = jobs.filter(j => { if (j.me === undefined) return true; j.rej('stop'); return false; }); };
  const wait = s => anim(s, () => { });
  const start = f => { cancel(); soft = false; return f().then(() => true, e => { if (e !== 'stop') console.error(e); return false; }); };

  // ---- camera
  const C = { mode: 'orbit', pos: V(0, 2, 40), yaw: 0, pitch: 0, offY: 0, offP: 0, fov: 45, t: V(0, 14, 0), r: 70, az: .4, el: .14, rMin: 20, rMax: 110, elMin: .03, elMax: 1.45, drift: 0 }; let drag = null, moved = 0;
  const dirOf = (y, p) => V(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)), aim = (a, b) => { const d = b.clone().sub(a); return [Math.atan2(d.x, d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))]; }, near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const setFov = f => { C.fov = f; };
  const orbit = o => { Object.assign(C, { mode: 'orbit', drift: 0, offY: 0, offP: 0 }, o); };
  const stand = (p, look, fov = 62) => { [C.yaw, C.pitch] = aim(p, look); C.mode = 'look'; C.pos.copy(p); C.offY = C.offP = 0; C.fov = fov; };
  const glide = (o, d = 1.5) => { const a = { t: C.t.clone(), r: C.r, az: C.az, el: C.el, fov: C.fov }, az = near(a.az, o.az ?? a.az); return anim(calm ? .01 : d, k => { k = ease(k); C.t.lerpVectors(a.t, o.t, k); C.r = lerp(a.r, o.r, k); C.az = lerp(a.az, az, k); C.el = lerp(a.el, o.el ?? a.el, k); C.fov = lerp(a.fov, o.fov ?? a.fov, k); }); };
  const turn = (look, d = .9) => { const [y, p] = aim(C.pos, look), y0 = C.yaw + C.offY, p0 = C.pitch + C.offP; C.offY = C.offP = 0; const y1 = near(y0, y); return anim(calm ? .01 : d, k => { k = ease(k); C.yaw = lerp(y0, y1, k); C.pitch = lerp(p0, p, k); }); };
  const fade = async f => { veil.classList.add('on'); await wait(.38); f(); await wait(.12); veil.classList.remove('on'); };
  // walk a floor path. The guide keeps ahead; the view turns the way you are going.
  function follow(pts, { speed = 1.55, look, guideEnd, endLook } = {}) {
    const y = C.pos.y, h = pts.at(-1).y || 1.62, P = pts.map(p => V(p.x, 0, p.z)); P.unshift(V(C.pos.x, 0, C.pos.z)); for (let i = P.length - 1; i > 0; i--) if (P[i].distanceTo(P[i - 1]) < .06) P.splice(i === P.length - 1 && i > 1 ? i - 1 : i, 1); if (P.length < 2) return Promise.resolve(); const cv = new THREE.CatmullRomCurve3(P, false, 'centripetal'), len = cv.getLength(), T = calm ? .01 : Math.max(.7, len / speed); path = cv; pathU = 0; dots.visible = !!guideEnd; dots.userData.len = len;
    guide.visible = !!guideEnd; let foot = 0; C.mode = 'look'; C.yaw += C.offY; C.offY = 0;
    return anim(T, (k, dt) => {
      const A = .14, u = k < A ? k * k / (2 * A * (1 - A)) : k > 1 - A ? 1 - (1 - k) ** 2 / (2 * A * (1 - A)) : (k - A / 2) / (1 - A); pathU = u; if (u * len / .75 > foot + 1) { foot++; on.sound('step'); }
      const p = cv.getPointAt(u), f = cv.getPointAt(Math.min(1, u + 1.7 / len)); C.pos.set(p.x, lerp(y, h, Math.min(1, k * 2)) + Math.sin(u * len * 4.2) * .012, p.z);
      let ty = C.yaw, tp = -.05; if (f.distanceTo(p) > .5) [ty] = aim(p, f); const tail = 1 - u; if (endLook && tail * len < 2.2) { const [a, b] = aim(V(p.x, C.pos.y, p.z), endLook); ty = a; tp = b; } ty = near(C.yaw, ty); const s = 1 - Math.exp(-dt * 2.8); C.yaw += (ty - C.yaw) * s; C.pitch += (tp - C.pitch) * s;
      if (guideEnd) { const gu = Math.min(1, u + 2.3 / len), a = cv.getPointAt(gu), side = cv.getTangentAt(gu); a.x += side.z * .6; a.z -= side.x * .6; if (gu >= 1) { guide.position.lerp(guideEnd, Math.min(1, dt * 2.5)); } else guide.position.lerp(a, Math.min(1, dt * 7)); const walking = guide.position.distanceTo(a) > .02 && gu < 1 || guide.position.distanceTo(guideEnd) > .15; guide.step(clock.elapsedTime, walking); const n = gu < 1 ? cv.getTangentAt(gu) : V(C.pos.x - guide.position.x, 0, C.pos.z - guide.position.z); guide.rotation.y += (near(guide.rotation.y, Math.atan2(n.x, n.z)) - guide.rotation.y) * Math.min(1, dt * 5); }
      if (!drag) { C.offY *= Math.exp(-dt * 1.5); C.offP *= Math.exp(-dt * 1.5); }
    }).finally(() => { dots.visible = false; });
  }

  // ---- places to stand inside the room and the ways between them
  const N = { corr: V(7.6, 1.62, 1.2), hall: V(7.55, 1.62, 3.5), main: V(7.75, 1.6, 5.75), side: V(6.35, 1.6, 8.3), bed: V(4.35, 1.28, 7.95), glass: V(6.95, 1.6, 10.2), balcony: V(6.7, 1.62, 12.35), bath: V(5.75, 1.58, 3.55) };
  const look = { main: V(4.9, .95, 9.5), bed: V(8.7, 1.25, 8.6), balcony: V(4.5, .4, 40), bath: V(3.7, 1.0, 4.4), hall: V(6.9, 1.4, 9) }, area = { main: 'main', bed: 'main', balcony: 'balcony', bath: 'bath' }; let at = 'main', slideK = 0, doorK = 0; const vel = new THREE.Vector2();
  const slideTo = k => { const a = slideK; return anim(calm ? .01 : .9, t => { slideK = lerp(a, k, ease(t)); flr.slide(slideK); }); }, doorTo = k => { const a = doorK; return anim(calm ? .01 : 1.1, t => { doorK = lerp(a, k, ease(t)); flr.door(doorK); }); };
  const liftTo = k => { const a = liftK; return anim(calm ? .01 : 1.2, t => setLift(lerp(a, k, ease(t)))); }, setLift = k => { liftK = k; lift.open(k); };
  const enterRoom = r2 => { room = r2; flr.room(r2); };
  // ---- walking anywhere: arrow keys, W A S D, the on-screen stick, or a tap on the ground
  const taken = SLOTS.filter(x => x.taken).map(x => [x.x - 1.35, x.x + 1.35, x.z - 2.75, x.z + 2.75]);
  const NAV = {
    floor: makeNav([[5.95, 8.05, 5.4, 10.6], [3.5, 8.05, 9.35, 10.6], [3.5, 6, 5.45, 6.5], [6.55, 7.95, 2.7, 5.5], [5.9, 6.6, 3.3, 3.75], [4.5, 5.95, 3, 4.35], [7.35, 7.85, 1.9, 2.8], [-2.6, 13.4, .42, 2], [-.75, .75, -2, .5], [6.95, 7.45, 10.5, 11.5], [3.6, 8.2, 11.4, 12.85]], [[3.3, 5.3, 9.3, 10.8], [4.95, 5.85, 2.4, 3.2], [3.3, 5.6, 11.2, 12.95], [3.2, 4, 5.4, 6.3], [4, 5.2, 0, .8], [9.4, 10.6, 0, .8]], .11),
    lobby: makeNav([[-9.3, 9.3, .55, 18.9], [-.75, .75, -2, .6]], [[-10, -6.1, 4.3, 9.7], [5.6, 7.5, 2.4], [4.1, 7.1, 2.4, 4.1], [3.9, 6.9, 11.8, 13.4], [4.5, 6.3, 13.6, 15], [6.9, 9.4, 13.3, 15], [2.7, 3.9, 14, 15.2], [-8.7, -6.7, 12.3, 14.9], [-6.8, -5.7, 12.9, 14.3], [2.1, .9, .6], [-2.1, .9, .6], [-8.9, 11.4, .9], [8.6, 1, .9], [8.4, 12, .8], [-8.9, 2.8, .9], [-5.5, 15, .5], [-5.5, 10.6, .45], [-4, 18.6, .5], [4, 18.6, .5], [3.1, 10.7, .4], [4.1, 11.4, .4]], .14),
    out: makeNav([[-16, 63.5, 5, 26.5], [-2.3, 2.3, .4, 52], [14, 20, -7, 27], [14, 53, -15, 6], [-13, 14, .3, 2]], [[-13.1, 7.1, 14, 22], [-12.6, 6.6, 22.7, 25.4], [15.2, 19, -3.6, 1.4], [20.1, -5, .4], [20.1, 1, .4], [8.2, 11.6, .5], [9.3, 12, .5], ...taken, [21, 33.6, -15.2, -14]], .45),
  };
  const zone = () => { const { x, z } = C.pos; if (stage === 'lobby') return z < .1 ? 'lobbylift' : 'lobby'; if (stage === 'out') return 'park'; return z < -.2 ? 'lift' : z < 2.35 ? 'corr' : z > 11.1 ? 'balcony' : x < 6.35 && z < 5 ? 'bath' : z < 5.3 ? 'hall' : 'main'; };
  const scripted = () => jobs.some(j => j.me !== undefined), canWalk = () => C.mode === 'look' && !!NAV[stage] && !J.on && !scripted(); let soft = false;
  const ways = (to, y = 1.62) => { const n = NAV[stage], a = [C.pos.x, C.pos.z], P = n.path(a, to); if (!P) return null; const o = P.map(p => V(p[0], y, p[1])); if (!n.ok(...to)) o.push(V(to[0], y, to[1])); return o; };
  const free = p => { const P = ways([p.x, p.z]); if (!P) return; return start(async () => { soft = true; on.place(null); await follow(P, { speed: stage === 'out' ? 3 : 1.7 }); arrive(zone()); }); };
  const keys = new Set(), stick = { x: 0, y: 0 }; let foot = 0, nearNow = '', litAt = V(1e3, 0, 0);
  function stroll(dt) {
    const K = k => keys.has(k) ? 1 : 0, f = K('ArrowUp') + K('w') - K('ArrowDown') - K('s') - stick.y, sd = K('d') - K('a') + stick.x, t = K('ArrowLeft') - K('ArrowRight'), go = Math.hypot(f, sd) > .08;
    if ((go || t) && soft && scripted()) { cancel(); at = null; } if (!canWalk()) { vel.set(0, 0); return; }
    if (t) { C.offY += t * dt * 1.75; C.offP *= Math.exp(-dt * 1.5); } if (go) ring.visible = false;
    const sp = (stage === 'out' ? 3 : 1.75) * (keys.has('Shift') ? 1.7 : 1), n = Math.max(1, Math.hypot(f, sd)), a = C.yaw + C.offY, k = 1 - Math.exp(-dt * 8); vel.x += (f / n * sp - vel.x) * k; vel.y += (sd / n * sp - vel.y) * k;
    if (Math.abs(vel.x) + Math.abs(vel.y) > .02) { const [x, z] = NAV[stage].slide(C.pos.x, C.pos.z, (Math.sin(a) * vel.x - Math.cos(a) * vel.y) * dt, (Math.cos(a) * vel.x + Math.sin(a) * vel.y) * dt); const d = Math.hypot(x - C.pos.x, z - C.pos.z); foot += d; C.pos.x = x; C.pos.z = z; C.pos.y += (1.62 + Math.sin(foot * 4.2) * .012 - C.pos.y) * k; if (d > 0 && foot % .75 < d) on.sound('step'); if (C.fov < 60) C.fov += (62 - C.fov) * k; }
    const zn = zone(); if (zn !== at && !(at === 'bed' && zn === 'main' && !go)) { at = zn; on.place(zn); }
  }
  // doors that open as you come close, and what is within reach
  function doors(dt) {
    if (C.mode !== 'look') return; const { x, z } = C.pos, busy = scripted() && !soft, k = Math.min(1, dt * 2.4), to = (a, b) => Math.abs(a - b) < .004 ? b : a + (b - a) * k; if (!busy) { if (stage === 'floor') { const s = to(slideK, Math.hypot(x - 7.2, z - 11) < 1.75 ? 1 : 0), d = to(doorK, Math.hypot(x - 7.6, z - 2.4) < 1.6 ? 1 : 0); if (s !== slideK) flr.slide(slideK = s); if (d !== doorK) { if (doorK === 0) on.sound('key'); flr.door(doorK = d); } } if (stage !== 'out') { const l = to(liftK, Math.hypot(x, z + .4) < 2.3 ? 1 : 0); if (l !== liftK) { if (liftK === 0) on.sound('ding'); setLift(l); } } }
    let n = ''; if (!busy) { if (stage === 'lobby') n = z < -.3 ? 'up' : Math.hypot(x + 5.6, z - 7) < 1.9 ? 'desk' : z > 17.6 ? 'exit' : ''; else if (stage === 'floor') n = z < -.3 ? 'down' : ''; else if (Math.abs(x) < 2.6 && z < 3.2) n = 'entry'; } if (n !== nearNow) { nearNow = n; on.near(n); }
    if (stage === 'out' && litAt.distanceTo(C.pos) > 6) { litAt.copy(C.pos); const e = envDue; light(); envDue = e; }
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(.17, .23, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .85, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring); const floorP = new THREE.Plane(V(0, 1, 0), 0);
  const floorAt = e => { if (!canWalk()) return null; const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); const p = ray.ray.intersectPlane(floorP, V(0, 0, 0)); if (!p || !NAV[stage].ok(p.x, p.z) || p.distanceTo(cam.position) > (stage === 'out' ? 45 : 14)) return null; if (stage !== 'floor') return p; const h = ray.intersectObject(flr.g, true).find(x => x.object.visible && x.object.material !== M.glass); return h && h.point.y > .12 ? null : p; };
  const arrive = n => { at = n; on.place(n, area[n]); };

  // Once everything has arrived, join what never moves. One place at a time, so the picture keeps running.
  let curK = 0; const breathe = () => new Promise(ok => setTimeout(ok, 30));
  async function settle() {
    const todo = [
      [out.park, () => movers(out.park, [], [out.mine, out.valet, out.people])], [out.land, () => movers(out.land, [], out.boats)], [out.hotel, () => movers(out.hotel, [], [out.frame])],
      [lift.g, () => movers(lift.g, [() => lift.open(0), () => lift.open(1), () => lift.open(liftK)])], [lob.g, () => movers(lob.g, [])],
      [flr.g, () => movers(flr.g, [() => flr.door(1), () => flr.door(doorK), () => flr.slide(1), () => flr.slide(slideK), () => flr.setCurtain(1), () => flr.setCurtain(curK), () => flr.roof(false), () => flr.roof(true), ...Object.keys(DECOR).map(k => () => flr.custom({ ...custom, decor: k })), () => flr.custom(custom), ...['deluxe', 'premier', 'suite'].map(t => () => flr.room(ROOMS.find(x => x.type === t))), () => flr.room(room)])],
      [din.g, () => { const v = din.candles.visible, on = din.cur; return movers(din.g, [() => { din.candles.visible = !v; }, () => { din.candles.visible = v; }, ...din.ids.map(k => () => din.show(k)), () => din.tick(1, .02), () => din.tick(2, .03), () => din.show(on)]); }],
    ];
    for (const [g, f] of todo) { batch(g, f()); await breathe(); } envDue = 2; shDue = 3;
  }
  // Prepare shaders and pictures ahead of time, a few per frame, so entering a new place does not stutter.
  async function warm() {
    const was = r.getRenderTarget(); if (level > 0) r.setRenderTarget(rt); const c = r.compileAsync(scene, cam).catch(() => { }); r.setRenderTarget(was); await c;
    const seen = new Set(); scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const k in m) if (m[k]?.isTexture && !m[k].isRenderTargetTexture && m[k].image) seen.add(m[k]); }); let i = 0; for (const t of seen) { r.initTexture(t); if (++i % 3 === 0) await new Promise(ok => setTimeout(ok, 16)); }
  }

  const api = {
    get stage() { return stage; }, get at() { return at; }, get room() { return room; }, get level() { return level; }, ready: () => Promise.all([...pending]).then(settle), introReady: () => J.ready, warm,
    intro: () => { cancel(); return calm ? Promise.resolve(true) : J.play(); }, skipIntro: () => J.stop(true), get flying() { return J.on; }, stick(x, y) { stick.x = x; stick.y = y; if (x || y) C.drift = 0; }, body(k) { me = body(k); }, get third() { return third; }, view(v) { third = v; back = v ? .5 : 0; head = C.yaw + C.offY; }, get walkable() { return canWalk() || soft && scripted(); },
    setMood, setCustom(c) { custom = c; flr.custom(c); light(); },
    setStatus(map, sel, show) { statuses = map; selected = sel; statusOn = show; paint(); },
    setSlots(sel, show) { slotSel = sel; slotsShown = show; paint(); },
    tv: v => flr.tv(v), curtain: v => add(calm ? .01 : 1.1, k => flr.setCurtain(curK = v ? ease(k) : 1 - ease(k))),
    arrive: () => start(async () => { setStage('out'); orbit({ t: V(0, 14, 4), r: 250, az: -.55, el: .62, fov: 40 }); await glide({ t: V(0, 18.5, -1), r: 62, az: .2, el: .06, fov: 40 }, 3.6); C.drift = 0; }),
    stroll: () => start(async () => { await fade(() => { setStage('out'); C.mode = 'look'; stand(V(18.2, 1.62, 9.5), V(31, 1, -4), 62); light(); }); arrive('park'); }),
    outside: () => start(async () => { await fade(() => { stand(V(0, 1.62, 3.6), V(-1.5, 1.5, 20), 62); setStage('out'); }); arrive('park'); }),
    inside: () => start(async () => { await fade(() => { setStage('lobby'); setLift(0); lift.show('G'); stand(V(.4, 1.62, 17), V(-1.4, 1.6, 4), 64); }); arrive('lobby'); }),
    // ride the lift you are standing in
    ride: r2 => start(async () => { const up = !!r2; await turn(V(C.pos.x * .5, 1.7, .4), .8); await liftTo(0); on.sound('lift'); on.step(up ? 'Going up' : 'Going down'); if (up) { enterRoom(r2); setStage('floor'); flr.door(doorK = 0); for (let i = 1; i <= r2.floor; i++) { lift.show(String(i)); await wait(calm ? .02 : .26); } } else { for (let i = room.floor; i > 0; i--) { lift.show(String(i)); await wait(calm ? .02 : .26); } setStage('lobby'); lift.show('G'); } on.sound('ding'); await liftTo(1); on.step(up ? `Floor ${r2.floor}. Room ${r2.id} is on your left` : 'Reception'); arrive(zone()); await wait(3.5); on.step(''); }),
    building: () => start(async () => { const o = { t: V(0, 18.5, -1), r: 62, az: .2, el: .06, fov: 40 }; if (stage !== 'out') await fade(() => { setStage('out'); orbit(o); }); else { C.mode = 'orbit'; C.drift = 0; await glide(o); } }),
    parking: () => start(async () => { const o = { t: V(34.5, 0, -4), r: 46, az: .12, el: .86, fov: 40 }; if (stage !== 'out') await fade(() => { setStage('out'); orbit(o); }); else { C.mode = 'orbit'; C.drift = 0; await glide(o); } }),
    dining: id => start(async () => { din.show(id); if (stage !== 'dining') await fade(() => { setStage('dining'); orbit({ t: V(0, .84, 0), r: .92, az: Math.PI + .35, el: .55, fov: 38, rMin: .5, rMax: 3.4, elMax: 1.3, drift: calm ? 0 : .12 }); }); else { C.drift = calm ? 0 : .12; await glide({ t: V(0, .84, 0), r: .92, el: .55 }, .6); } }),
    candles(v) { din.candles.visible = v; },
    lobby: () => start(async () => { await fade(() => { setStage('lobby'); setLift(0); lift.show('G'); stand(V(.4, 1.62, 17.4), V(-3.4, 1.7, 4), 64); }); on.place('entrance'); await follow([V(-.8, 1.62, 11.4), V(-4.7, 1.62, 8.1)], { speed: 1.9, endLook: V(-7.85, 1.52, 7) }); on.place('desk'); }),
    // reception, lift, corridor, door, room
    walk: r2 => start(async () => {
      enterRoom(r2);
      if (stage !== 'lobby') await fade(() => { setStage('lobby'); setLift(0); lift.show('G'); stand(V(-3.6, 1.62, 9.4), V(-7.85, 1.5, 7), 64); });
      flr.door(doorK = 0); on.step('Follow your host to the lifts'); guide.position.set(-2.6, 0, 6.6); guide.visible = true; await turn(V(-1, 1.5, 5), .9);
      await follow([V(-1.4, 1.62, 6), V(0, 1.62, 3.4), V(.05, 1.62, 1.35)], { guideEnd: V(-.75, 0, 1.2) }); await liftTo(1); on.sound('ding');
      on.step('Going up'); await follow([V(.35, 1.62, .4), V(.35, 1.62, -1.55)], { speed: 1.2 }); guide.visible = true; add(.9, k => { guide.position.lerpVectors(V(-.75, 0, 1.2), V(-.72, 0, -.75), ease(k)); guide.rotation.y = 3.1 - 2 * k; guide.step(k * 2, k < 1); }); await turn(V(.1, 1.75, 0), 1.3); await liftTo(0); on.sound('lift');
      setStage('floor'); guide.visible = true; for (let i = 1; i <= r2.floor; i++) { lift.show(String(i)); await wait(calm ? .02 : Math.max(.22, .5 - i * .02)); } on.sound('ding'); await liftTo(1);
      on.step(`Floor ${r2.floor}, room ${r2.id}`); guide.rotation.y = 0; await follow([V(.3, 1.62, .9), V(2.6, 1.62, 1.25), V(6.9, 1.62, 1.05)], { guideEnd: V(8.75, 0, 1.0), endLook: V(7.6, 1.45, 2.4) }); add(1.2, k => setLift(1 - ease(k)));
      on.sound('key'); await doorTo(1); on.step('Welcome in'); await follow([N.corr, N.hall, N.main], { speed: 1.2, endLook: look.main }); await turn(look.main, .5); guide.visible = false; arrive('main');
    }),
    enter: (r2, node = 'main') => start(async () => { enterRoom(r2); await fade(() => { setStage('floor'); flr.door(doorK = 0); slideK = node === 'balcony' ? 1 : 0; flr.slide(slideK); setLift(0); stand(N[node], look[node], 64); }); arrive(node); }),
    dollhouse: () => start(async () => { ring.visible = false; if (stage !== 'floor') await fade(() => setStage('floor')); flr.roof(false); lift.g.visible = false; envDue = 0; C.mode = 'orbit'; orbit({ t: V(6.2, 1.2, 7.6), r: 5, az: .3, el: 1.0, fov: 45 }); on.place('doll'); await glide({ t: V(6.1, .6, 7.7), r: 13.2, az: -.42, el: .92 }, 1.8); }),
    move: n => start(async () => { if (!N[n]) return; soft = true; flr.roof(true); const P = ways([N[n].x, N[n].z], N[n].y); if (!P) return; on.place(null); await follow(P, { speed: 1.8, endLook: look[n] }); await turn(look[n], .45); arrive(n); }),
    valet: id => start(async () => {
      const s = SLOTS.find(x => x.id === id); if (stage !== 'out') await fade(() => { setStage('out'); }); C.mode = 'orbit'; C.drift = 0; const car = out.mine, v = out.valet, home = V(14.6, 0, -1); v.position.copy(home); v.rotation.y = 1.57; v.visible = true; car.visible = true; on.step('Arriving at the porch');
      const drive = (pts, sp) => { const cv = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), n = cv.getLength(); return anim(calm ? .01 : n / sp, k => { const u = ease(k), p = cv.getPointAt(u), t = cv.getTangentAt(u); car.position.copy(p); car.rotation.y = Math.atan2(t.x, t.z); }); }, step = (to, d) => { const a = v.position.clone(); v.rotation.y = Math.atan2(to.x - a.x, to.z - a.z); return anim(calm ? .01 : d, k => { v.position.lerpVectors(a, to, k); v.step(k * d, k < 1); }); };
      glide({ t: V(20, 1, 4), r: 34, az: .75, el: .42 }, 1.4).catch(() => { }); on.sound('car'); await drive([V(60, 0, 15.6), V(32, 0, 15.6), V(21, 0, 14.6), V(17.4, 0, 10), V(17.2, 0, 3), V(17.2, 0, -1.6)], 11); glide({ t: V(17, 1.2, -1.5), r: 13, az: .9, el: .28 }, 1.3).catch(() => { }); on.step('Your valet takes the keys'); await step(V(15.9, 0, -.9), 1.1); await wait(.5); v.visible = false; on.sound('car'); on.step(`Parking in ${id}`); glide({ t: V(30, 0, -4), r: 38, az: .3, el: .7 }, 2).catch(() => { });
      const z = s.row === 'A' ? -1 : 1; await drive([V(17.2, 0, -1.6), V(17.8, 0, -4.2), V(20.4, 0, -5.2), V(Math.max(21, s.x - 2.6), 0, -5.1), V(s.x - .3, 0, -5 + z * 1.6), V(s.x, 0, -5 + z * 3.6), V(s.x, 0, s.z)], 7); v.visible = true; v.position.copy(home); await glide({ t: V(s.x, 0, s.z), r: 24, az: .3, el: .7 }, 1.1); on.step(`Parked in ${id}`); await wait(1.6); on.step(''); await glide({ t: V(34.5, 0, -4), r: 46, az: .12, el: .86 }, 1.4);
    }),
    free: (x, z) => free(V(x, 0, z)), project(p) { const v = V(...p).project(cam), d = V(...p).sub(cam.position); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, ok: v.z < 1 && d.dot(cam.getWorldDirection(V(0, 0, 0))) > .1 && Math.abs(v.x) < .97 && Math.abs(v.y) < .95 }; },
    get pos() { return [C.pos.x, C.pos.z]; }, _: { test: s => { test.speed = s; }, NAV, J, eye, out, lob, flr, din, lift, get sharp() { return sharp; }, scene, cam, C, r, setStage, stand, orbit, V, out, setLevel: l => { level = l; size(); } },
  };

  // ---- input
  const ray = new THREE.Raycaster(), hit = e => { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); if (stage !== 'out') return null; const l = statusOn ? [...out.bays.values()] : slotsShown ? [...out.slots.values()] : []; return ray.intersectObjects(l, false)[0]?.object.userData || null; };
  const ptr = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', e => { ptr.set(e.pointerId, e); canvas.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY }; moved = 0; C.drift = 0; });
  canvas.addEventListener('pointermove', e => { if (!drag) { if (e.pointerType === 'mouse') { const h = hit(e), f = floorAt(e); ring.visible = !!f; if (f) ring.position.set(f.x, .035, f.z); canvas.style.cursor = h || f ? 'pointer' : 'grab'; on.hover(h, e); } return; } ptr.set(e.pointerId, e); if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) zoom((pinch - d) * 2.5); pinch = d; moved = 99; return; } const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); spinBy(dx, dy); });
  const spinBy = (dx, dy) => { if (C.mode === 'orbit') { C.az -= dx * .005; C.el = clamp(C.el + dy * .004, C.elMin, C.elMax); } else { C.offY += dx * .0036; C.offP = clamp(C.offP + dy * .0032, -1.3 - C.pitch, 1.3 - C.pitch); } };
  const up = e => { ptr.delete(e.pointerId); pinch = 0; if (drag && moved < 7 && e.type === 'pointerup') { const h = hit(e); if (h) on.pick(h); else { const f = floorAt(e); ring.visible = false; if (f) free(f); } } if (!ptr.size) drag = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => on.hover(null));
  const zoom = d => { if (C.mode === 'orbit') { const [a, b] = stage === 'dining' ? [.5, 3.4] : stage === 'floor' ? [6, 20] : [16, 110]; C.r = clamp(C.r * (1 + d * .0011), a, b); } else C.fov = clamp(C.fov + d * .03, 32, 78); };
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY); }, { passive: false });
  const typing = e => /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName), norm = e => e.key.length === 1 ? e.key.toLowerCase() : e.key, WALK = /^(Arrow(Up|Down|Left|Right)|[wasd]|Shift)$/;
  addEventListener('keydown', e => { if (typing(e) || e.ctrlKey || e.metaKey || e.altKey || J.on) return; const k = norm(e); if (C.mode === 'look') { if (WALK.test(k)) { keys.add(k); if (k[0] === 'A') e.preventDefault(); } return; } const m = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 30], ArrowDown: [0, -30], '+': 0, '-': 0 }[k]; if (m === undefined) return; if (k[0] === 'A' && document.activeElement !== canvas && document.activeElement !== document.body) return; e.preventDefault(); C.drift = 0; if (m) spinBy(...m); else zoom(k === '+' ? -120 : 120); });
  addEventListener('keyup', e => { keys.delete(norm(e)); if (e.key === 'Shift') keys.delete('Shift'); }); addEventListener('blur', () => keys.clear());

  // ---- loop
  // third person: how far the camera can step back before it meets a wall
  const AIR = { floor: [[3.4, 8.6, 5.2, 10.8], [6.4, 8.15, 2.6, 5.3], [3.4, 6, 2.6, 5], [-2.8, 13.8, .2, 2.2], [-.8, .8, -2.2, .3], [7.15, 8.05, 2.1, 2.7], [5.9, 6.5, 3.1, 3.9], [6.6, 7.9, 10.7, 11.3], [3.4, 8.6, 11.2, 13.4]], lobby: [[-9.6, 9.6, .3, 18.8], [-.8, .8, -2.2, .4]], out: [[-300, 300, .5, 300], [21, 300, -300, 300]] };
  const room3 = () => { const y = C.yaw + C.offY, p = C.pitch + C.offP, A = AIR[stage], M = stage === 'floor' ? 2.1 : 3; if (!A) return 0; let d = 0; for (let s = .15; s <= M; s += .1) { const x = C.pos.x - Math.sin(y) * Math.cos(p) * s, z = C.pos.z - Math.cos(y) * Math.cos(p) * s, h = C.pos.y - Math.sin(p) * s; if (h > (stage === 'floor' ? 2.6 : 4) || !A.some(a => x > a[0] && x < a[1] && z > a[2] && z < a[3])) break; d = s; } return d; };
  const clock = new THREE.Clock(), test = { speed: 1 }; let slow = 0, frames = 0, good = 0, asked = 0, skipN = 0, first = 0; for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'click']) addEventListener(e, () => { asked = performance.now(); }, { passive: true, capture: true });
  // On phones: drop sharpness when frames are late, add it back when there is room.
  function tune(ms) {
    if (!lite) { if (ms > 34 && level > 0) { level--; size(); } return; } if (tune.done) return;
    first ||= ms; if (ms > 25) { good = 0; if (sharp > 1) { sharp = Math.max(1, sharp * .85); cap = sharp; } else if (level > 0) level = 0; else { tune.done = true; if (Math.abs(ms - first) < 1.5 && ms < 35) { level = 1; sharp = Math.min(devicePixelRatio, 1.5); } } size(); } // a phone locked to 30 frames gains nothing from a softer picture
    else if (ms < 18.5 && sharp < cap && ++good > 3) { good = 0; sharp = Math.min(cap, sharp + .2); size(); }
  }
  function frame() {
    const resting = lite && !J.on && performance.now() - asked > 2500 && !scripted() && !C.drift && !stick.x && !stick.y && !keys.size && !envDue; if (resting && ++skipN % 2) return; // half the frames while nobody is moving keeps a phone cool
    const raw = clock.getDelta(), dt = Math.min(raw, .08) * test.speed, t = clock.elapsedTime; U.t.value = calm ? 0 : t; eye.n++;
    if (J.on) { J.render(r, dt, W, H); on.frame(t); return; }
    for (const j of [...jobs]) { if (!jobs.includes(j)) continue; j.t += dt; const k = Math.min(1, j.t / j.d); j.f(k, dt); if (k >= 1) { jobs = jobs.filter(x => x !== j); j.done?.(); } }
    stroll(dt); doors(dt); tickPeople(dt); const seen = third && C.mode === 'look' && at !== 'bed'; if (seen) { const D = room3(dt); back += (D - back) * (D < back ? 1 : 1 - Math.exp(-dt * 4)); } if (C.mode === 'orbit' && stage === 'floor' || seen && back > .6) cam.layers.enable(1); else cam.layers.disable(1);
    { const a = C.yaw + C.offY, w = C.mode === 'look' ? vel.length() > .15 || soft && scripted() || dots.visible : false; me.position.set(C.pos.x - Math.sin(a) * .1, 0, C.pos.z - Math.cos(a) * .1); { const v = vel.length() > .15; if (seen) { const h = v ? Math.atan2(Math.sin(a) * vel.x - Math.cos(a) * vel.y, Math.cos(a) * vel.x + Math.sin(a) * vel.y) : soft && scripted() || dots.visible ? a : head; head += (near(head, h) - head) * Math.min(1, dt * 9); me.rotation.y = head; } else me.rotation.y = head = a; } me.act(w ? 'walk' : 'idle'); me.visible = (stage !== 'out' || seen) && stage !== 'dining' && at !== 'bed'; }
    if (C.mode === 'orbit') { C.az += C.drift * dt; const a = W / H, rr = C.r * (stage === 'dining' ? Math.max(1, .8 / a) : Math.max(1, 1.12 / a)); cam.position.set(C.t.x + Math.sin(C.az) * Math.cos(C.el) * rr, C.t.y + Math.sin(C.el) * rr, C.t.z + Math.cos(C.az) * Math.cos(C.el) * rr); cam.lookAt(C.t); } else { const d = dirOf(C.yaw + C.offY, C.pitch + C.offP); cam.position.copy(C.pos); if (seen && back > .6) { cam.position.addScaledVector(d, -back); cam.position.y = Math.max(.25, cam.position.y + .12); } cam.lookAt(cam.position.clone().add(d)); }
    const f = C.mode === 'look' && W < H ? Math.min(86, C.fov + 14) : C.fov; if (Math.abs(cam.fov - f) > .01) { cam.fov = f; cam.updateProjectionMatrix(); }
    if (dots.visible && path) { const n = Math.min(DN, dots.userData.len / .32 | 0); for (let i = 0; i < DN; i++) { const u = i / n, v = i <= n && u > pathU + .01; if (v) dO.position.copy(path.getPointAt(Math.min(1, u))).setY(.02); dO.scale.setScalar(v ? .75 + .55 * Math.max(0, Math.sin(i * .5 - t * 5)) : 0); dO.updateMatrix(); dots.setMatrixAt(i, dO.matrix); } dots.instanceMatrix.needsUpdate = true; }
    if (stage === 'lobby') { const d = Math.hypot(C.pos.x + 7.85, C.pos.z - 7); lob.host.act(d < 5 ? 'talk' : 'idle'); if (d < 9) { lob.host.face(C.pos.x, C.pos.z, Math.min(1, dt * 2)); lob.host.rotation.y = clamp(lob.host.rotation.y, .6, 2.5); } } if (stage === 'dining') din.tick(t, dt); out.boats.forEach((b, i) => { b.position.y = -.5 + Math.sin(t * .8 + i) * .12; b.rotation.z = Math.sin(t * .6 + i * 2) * .04; });
    if (envDue && !--envDue && stage) { capture(); }
    r.shadowMap.needsUpdate = shDue > 0 || eye.n % (lite ? 4 : 2) === 0; if (shDue) shDue--;
    if (level > 0) comp.render(dt); else r.render(scene, cam); on.frame(t);
    if (!q.has('q') && !document.hidden && raw < .5 && !resting) { frames++; slow += raw; if (frames === 50) { tune(slow / frames * 1000); frames = slow = 0; } }
  }
  new ResizeObserver(size).observe(canvas.parentElement); size(); flr.custom({ light: 'warm', linen: 'plaster', decor: 'none' }); enterRoom(room); setLift(0); setMood('day', true); setStage('out'); din.show('hopper'); r.setAnimationLoop(frame);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); on.lost(); });
  return api;
}
