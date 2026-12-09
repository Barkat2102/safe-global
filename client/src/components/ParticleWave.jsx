import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { reducedMotion } from '../lib/hooks.js';

/**
 * Three.js 3D Cyber-Gold Wireframe TorusKnot, Emerald Inner Core Icosahedron,
 * and Bi-Color Particle Network with scroll-driven rotation & mouse parallax.
 */
// opacity: 0 (invisible) to 1 (full). Lower it to make the landing background softer.
export default function ParticleWave({ className = '', opacity = 0.8 }) {
  const hostRef = useRef(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
    } catch {
      return undefined;
    }

    const calm = reducedMotion();
    const getW = () => window.innerWidth;
    const getH = () => window.innerHeight;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(getW(), getH());
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, getW() / getH(), 0.1, 100);
    camera.position.z = 16;

    // Cyan Wireframe Torus Knot (PDF primary glow)
    const torusGeo = new THREE.TorusKnotGeometry(4.2, 1.15, 140, 20, 2, 3);
    const torusMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      wireframe: true,
      transparent: true,
      opacity: 0.16,
    });
    const torusKnot = new THREE.Mesh(torusGeo, torusMat);
    scene.add(torusKnot);

    // Violet Inner Core Icosahedron (PDF secondary glow)
    const coreGeo = new THREE.IcosahedronGeometry(2.3, 1);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x8b5cf6,
      wireframe: true,
      transparent: true,
      opacity: 0.28,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    scene.add(coreMesh);

    // Tri-Color Particle Network (Cyan, Violet, Gold accents)
    const particleCount = 420;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const cyanColor = new THREE.Color(0x22d3ee);
    const violetColor = new THREE.Color(0x8b5cf6);
    const goldColor = new THREE.Color(0xfacc15);

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 38;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 28;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 24;

      const r = Math.random();
      const chosen = r > 0.85 ? goldColor : r > 0.42 ? cyanColor : violetColor;
      colors[i * 3] = chosen.r;
      colors[i * 3 + 1] = chosen.g;
      colors[i * 3 + 2] = chosen.b;
    }

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const particleMat = new THREE.PointsMaterial({
      size: 0.12,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    let targetX = 0;
    let targetY = 0;
    const onMove = (e) => {
      targetX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 1.4;
      targetY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 1.4;
    };
    window.addEventListener('mousemove', onMove, { passive: true });

    const onResize = () => {
      camera.aspect = getW() / getH();
      camera.updateProjectionMatrix();
      renderer.setSize(getW(), getH());
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let raf = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      if (document.hidden) return;

      const elapsed = calm ? 0 : clock.getElapsedTime();
      const maxScroll = document.body.scrollHeight - window.innerHeight || 1;
      const scrollRatio = window.scrollY / maxScroll;

      torusKnot.rotation.x = elapsed * 0.12 + scrollRatio * 2.2;
      torusKnot.rotation.y = elapsed * 0.16 + scrollRatio * 1.8;

      coreMesh.rotation.x = -elapsed * 0.22;
      coreMesh.rotation.y = elapsed * 0.28;

      particles.rotation.y = elapsed * 0.035;
      particles.rotation.x = scrollRatio * 0.6;

      camera.position.x += (targetX - camera.position.x) * 0.04;
      camera.position.y += (-targetY - camera.position.y) * 0.04;
      camera.lookAt(scene.position);

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('resize', onResize);
      torusGeo.dispose();
      torusMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} className={`lp-three-host ${className}`} style={{ opacity }} aria-hidden="true" />;
}