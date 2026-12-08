import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { loadBlenderModels } from '../utils/glbLoader';

interface Matchbox3DProps {
  isOpen: boolean;
  onToggle: () => void;
}

export const Matchbox3D: React.FC<Matchbox3DProps> = ({ isOpen, onToggle }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const width = el.clientWidth || 260;
    const height = el.clientHeight || 160;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfaf6ee);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
    camera.position.set(1.2, 1.35, 2.2);
    camera.lookAt(0.15, 0.18, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xfff9ee, 0xcab99b, 1.2));
    const dir = new THREE.DirectionalLight(0xfff3de, 1.7);
    dir.position.set(2.5, 4.0, 3.0);
    dir.castShadow = true;
    scene.add(dir);

    let trayObj: THREE.Object3D | null = null;
    let rootGroup: THREE.Group | null = null;

    loadBlenderModels()
      .then((models) => {
        const box = models.matchbox.clone(true);
        // Blender Z-up -> Three.js Y-up handled by glTF exporter automatically; rotate slightly for hero angle
        box.rotation.y = -0.35;
        trayObj = box.getObjectByName('MatchboxTray') || null;
        rootGroup = box;
        scene.add(box);
      })
      .catch(() => {});

    let rafId = 0;
    let slideProgress = isOpenRef.current ? 1 : 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const target = isOpenRef.current ? 1 : 0;
      slideProgress += (target - slideProgress) * 0.12;
      if (trayObj) {
        trayObj.position.x = slideProgress * 0.72;
      }
      if (rootGroup) {
        rootGroup.rotation.y = -0.35 + Math.sin(performance.now() * 0.0012) * 0.06;
      }
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!el) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(el);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <button
      type="button"
      onClick={onToggle}
      title="Click to slide open the 3D Blender Matchbox!"
      className="group relative w-full h-28 sm:h-32 rounded-xl overflow-hidden border-2 border-amber-300/80 bg-[#faf6ee] hover:border-amber-500 transition cursor-pointer shadow-sm"
    >
      <div ref={mountRef} className="w-full h-full" />
      <span className="absolute bottom-2 right-2 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-800/85 text-amber-100 group-hover:bg-amber-600 transition">
        {isOpen ? 'Close Matchbox' : 'Slide Open 3D Box'}
      </span>
    </button>
  );
};
