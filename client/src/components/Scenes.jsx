import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { reducedMotion } from '../lib/hooks.js';

const CYAN = 0x22d3ee; const VIOLET = 0x8b5cf6; const GOLD = 0xfacc15;

// Shared boot: renderer + loop + resize + pointer parallax + full cleanup. Fails silently without WebGL.
function useScene(build) {
  const host = useRef(null);
  useEffect(() => {
    const el = host.current; if (!el) return undefined;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); } catch { return undefined; }
    const W = () => el.clientWidth || 300; const H = () => el.clientHeight || 300;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(W(), H()); el.appendChild(renderer.domElement);
    const scene = new THREE.Scene(); const camera = new THREE.PerspectiveCamera(45, W() / H(), 0.1, 100);
    const api = build({ scene, camera, W, H });
    const mouse = { x: 0, y: 0 };
    const onMove = (e) => { const r = el.getBoundingClientRect(); mouse.x = ((e.clientX - r.left) / r.width - 0.5) * 2; mouse.y = ((e.clientY - r.top) / r.height - 0.5) * 2; };
    window.addEventListener('pointermove', onMove);
    const clock = new THREE.Clock(); const calm = reducedMotion(); let raf;
    const loop = () => { raf = requestAnimationFrame(loop); if (document.hidden) return; api.update(calm ? 0 : clock.getElapsedTime(), mouse); renderer.render(scene, camera); };
    loop();
    const ro = new ResizeObserver(() => { renderer.setSize(W(), H()); camera.aspect = W() / H(); camera.updateProjectionMatrix(); api.resize?.(W(), H()); }); ro.observe(el);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('pointermove', onMove);
      scene.traverse((o) => { o.geometry?.dispose?.(); if (o.material) [].concat(o.material).forEach((m) => { m.map?.dispose?.(); m.dispose?.(); }); });
      renderer.dispose(); renderer.domElement.remove();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return host;
}

const sphere = (lat, lon, r = 1) => new THREE.Vector3(r * Math.cos(lat) * Math.cos(lon), r * Math.sin(lat), r * Math.cos(lat) * Math.sin(lon));

// ---------- Globe with dotted surface, glowing network arcs and travelling packets ----------
export function GlobeScene({ className = '' }) {
  const host = useScene(({ scene, camera }) => {
    camera.position.set(0, 0, 3.5);
    const group = new THREE.Group(); scene.add(group);
    const N = 2400; const pos = new Float32Array(N * 3); const phi = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) { const y = 1 - (i / (N - 1)) * 2; const r = Math.sqrt(1 - y * y); const t = phi * i; pos.set([Math.cos(t) * r, y, Math.sin(t) * r], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    group.add(new THREE.Points(g, new THREE.PointsMaterial({ color: CYAN, size: 0.015, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })));
    group.add(new THREE.Mesh(new THREE.SphereGeometry(0.985, 48, 48), new THREE.MeshBasicMaterial({ color: 0x07102e, transparent: true, opacity: 0.92 })));
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.16, 48, 48), new THREE.MeshBasicMaterial({ color: 0x2b6cff, transparent: true, opacity: 0.07, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false })));
    const cities = [[0.6, -1.2], [0.7, 0.2], [0.3, 1.5], [-0.3, -0.9], [0.1, 0.5], [-0.5, 2.2], [0.9, 2.6], [0.4, -2.4], [-0.2, 1.0], [0.5, 0.9]];
    const arcs = [];
    const pairs = [[0, 1], [1, 2], [3, 4], [4, 5], [0, 4], [2, 6], [7, 0], [8, 2], [9, 3], [1, 9]];
    for (const [a, b] of pairs) {
      const A = sphere(...cities[a]); const B = sphere(...cities[b]); const mid = A.clone().add(B).multiplyScalar(0.5).normalize().multiplyScalar(1 + A.distanceTo(B) * 0.55);
      const curve = new THREE.QuadraticBezierCurve3(A, mid, B);
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(60)), new THREE.LineBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending })));
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffffff })); group.add(dot);
      arcs.push({ curve, dot, off: Math.random(), speed: 0.12 + Math.random() * 0.12 });
    }
    const nodes = new THREE.BufferGeometry().setFromPoints(cities.map((c) => sphere(...c, 1.005)));
    group.add(new THREE.Points(nodes, new THREE.PointsMaterial({ color: 0xffffff, size: 0.055, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })));
    group.rotation.x = 0.3;
    return { update: (t, m) => { group.rotation.y = t * 0.14 + m.x * 0.3; group.rotation.x = 0.3 + m.y * 0.12; arcs.forEach((a) => a.dot.position.copy(a.curve.getPoint((t * a.speed + a.off) % 1))); } };
  });
  return <div ref={host} className={`scene ${className}`} aria-hidden="true" />;
}

// ---------- Floating 3D token ----------
function sTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(40, 40, 216, 216); g.addColorStop(0, '#22D3EE'); g.addColorStop(1, '#8B5CF6');
  x.strokeStyle = g; x.lineWidth = 30; x.lineCap = 'round'; x.lineJoin = 'round'; x.shadowColor = '#22D3EE'; x.shadowBlur = 18;
  x.beginPath(); x.moveTo(176, 78); x.lineTo(98, 78); x.lineTo(70, 112); x.lineTo(98, 128); x.lineTo(158, 128); x.lineTo(186, 160); x.lineTo(158, 184); x.lineTo(80, 184); x.stroke();
  return new THREE.CanvasTexture(c);
}
export function CoinScene({ className = '' }) {
  const host = useScene(({ scene, camera }) => {
    camera.position.set(0, 0, 4.3);
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const l1 = new THREE.PointLight(CYAN, 38, 14); l1.position.set(3, 2, 4); scene.add(l1);
    const l2 = new THREE.PointLight(VIOLET, 38, 14); l2.position.set(-3, -1, 3); scene.add(l2);
    const group = new THREE.Group(); scene.add(group);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.16, 96), new THREE.MeshStandardMaterial({ color: 0x3a3f9e, metalness: 0.92, roughness: 0.28 }));
    body.rotation.x = Math.PI / 2; group.add(body);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.055, 24, 96), new THREE.MeshStandardMaterial({ color: CYAN, emissive: CYAN, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.25 })); group.add(rim);
    const tex = sTexture();
    for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); p.position.z = 0.09 * s; if (s < 0) p.rotation.y = Math.PI; group.add(p); }
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.3, 96), new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.5, side: THREE.DoubleSide })); ring.rotation.x = Math.PI / 2.4; ring.position.y = -0.2; scene.add(ring);
    const sparks = new THREE.BufferGeometry(); const sp = new Float32Array(120 * 3); for (let i = 0; i < 120; i++) sp.set([(Math.random() - 0.5) * 5, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3], i * 3); sparks.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const points = new THREE.Points(sparks, new THREE.PointsMaterial({ color: 0xffffff, size: 0.03, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(points);
    return { update: (t, m) => { group.rotation.y = t * 0.9 + m.x * 0.5; group.rotation.x = m.y * 0.25; group.position.y = Math.sin(t * 1.3) * 0.1; ring.rotation.z = t * 0.4; points.rotation.y = t * 0.05; } };
  });
  return <div ref={host} className={`scene ${className}`} aria-hidden="true" />;
}

// ---------- Soft drifting particles behind the member dashboard ----------
export function ParticleField({ className = '' }) {
  const host = useScene(({ scene, camera }) => {
    camera.position.z = 6; const N = 240; const pos = new Float32Array(N * 3); const col = new Float32Array(N * 3); const a = new THREE.Color(CYAN); const b = new THREE.Color(VIOLET);
    for (let i = 0; i < N; i++) { pos.set([(Math.random() - 0.5) * 16, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 8], i * 3); const c = a.clone().lerp(b, Math.random()); col.set([c.r, c.g, c.b], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.05, vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(pts);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.01, 8, 160), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.12 })); ring.position.set(3, -1, -2); scene.add(ring);
    return { update: (t, m) => { pts.rotation.y = t * 0.025 + m.x * 0.05; pts.rotation.x = t * 0.012 + m.y * 0.03; ring.rotation.x = t * 0.1; ring.rotation.y = t * 0.07; } };
  });
  return <div ref={host} className={`scene scene-bg ${className}`} aria-hidden="true" />;
}
