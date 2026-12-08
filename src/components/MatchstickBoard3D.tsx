import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Point2D, StickSegment } from '../types/homework';
import { loadBlenderModels, type BlenderModels } from '../utils/glbLoader';
import { pointKey } from '../data/patterns';

export interface PartnerCursor {
  name: string;
  color: string;
  x: number;
  y: number;
}

interface MatchstickBoard3DProps {
  /** Segments currently on the board */
  placedSegments: StickSegment[];
  /** Step index of the most recently added shape (triggers drop-in animation) */
  animateStep?: number;
  /** Shared edge IDs to gently highlight in warm gold */
  sharedEdgeIds?: string[];
  /** Optional peg points to display (for Create Your Own mode) */
  pegs?: Point2D[];
  /** Highlight mode: 'natural' | 'formula' | 'newest' */
  highlightMode?: 'natural' | 'formula' | 'newest';
  selectedPeg?: Point2D | null;
  onPegClick?: (peg: Point2D) => void;
  onBoardPointerMove?: (pos: Point2D) => void;
  partnerCursors?: PartnerCursor[];
  cameraPreset?: 'tilt' | 'top';
  heightClass?: string;
}

const STEP_COLORS = [
  0x0d948a, // teal
  0x7c3aed, // plum
  0xd9483b, // coral
  0x2563eb, // cobalt
  0x16a34a, // emerald
  0xea580c, // orange
  0x0891b2, // cyan
];
const ANCHOR_COLOR = 0xf59e0b; // warm amber for +c starter stick
const SHARED_GLOW_COLOR = 0xfbbf24; // warm gold pulse for shared edges

function cloneWithUniqueMaterials(source: THREE.Object3D): THREE.Group {
  const clone = source.clone(true) as THREE.Group;
  clone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => m.clone());
      } else {
        mesh.material = mesh.material.clone();
      }
    }
  });
  return clone;
}

function orientStickAlongSegment(obj: THREE.Object3D, seg: StickSegment, yOffset = 0) {
  const dx = seg.b.x - seg.a.x;
  const dz = -(seg.b.y - seg.a.y);
  const len = Math.hypot(dx, dz) || 1;
  const cx = (seg.a.x + seg.b.x) / 2;
  const cz = -((seg.a.y + seg.b.y) / 2);
  const angle = Math.atan2(-dz, dx);

  obj.position.set(cx, yOffset, cz);
  obj.rotation.set(0, angle, 0);
  obj.scale.set(len, 1, 1);
}

function tintMatchstick(group: THREE.Group, colorHex: number, emissiveIntensity = 0.28) {
  group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (!mat) return;
    if (mesh.name.includes('WoodShaft')) {
      mat.color.setHex(colorHex);
      mat.emissive.setHex(colorHex);
      mat.emissiveIntensity = emissiveIntensity;
    }
  });
}

export const MatchstickBoard3D: React.FC<MatchstickBoard3DProps> = ({
  placedSegments,
  animateStep,
  sharedEdgeIds = [],
  pegs,
  highlightMode = 'natural',
  selectedPeg = null,
  onPegClick,
  onBoardPointerMove,
  partnerCursors = [],
  cameraPreset = 'tilt',
  heightClass = 'h-[260px] sm:h-[320px] lg:h-[340px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const modelsRef = useRef<BlenderModels | null>(null);
  const [modelsReady, setModelsReady] = useState(false);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const cursorGroupRef = useRef<THREE.Group | null>(null);
  const interactablesRef = useRef<THREE.Object3D[]>([]);
  const dropStartRef = useRef<number>(0);

  const callbacksRef = useRef({ onPegClick, onBoardPointerMove });
  callbacksRef.current = { onPegClick, onBoardPointerMove };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 400;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf6efe2);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(1.5, 3.8, 4.2);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.45;
    controls.minDistance = 2.0;
    controls.maxDistance = 16.0;
    controls.target.set(1.0, 0, -0.5);
    controls.update();
    controlsRef.current = controls;

    // Warm classroom studio lighting
    scene.add(new THREE.HemisphereLight(0xfff9ee, 0xd8c8ae, 1.08));

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.7);
    keyLight.position.set(5.5, 9.5, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 28;
    const d = 10;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xcce3ff, 0.48);
    rimLight.position.set(-5, 4, -4);
    scene.add(rimLight);

    // Wide seamless ivory tabletop so edges never cut off abruptly
    const boardGeo = new THREE.BoxGeometry(40, 0.25, 30);
    const boardMat = new THREE.MeshStandardMaterial({
      color: 0xfaf5eb,
      roughness: 0.9,
      metalness: 0.02,
    });
    const boardMesh = new THREE.Mesh(boardGeo, boardMat);
    boardMesh.position.set(4.5, -0.13, -1.0);
    boardMesh.receiveShadow = true;
    scene.add(boardMesh);

    const gridHelper = new THREE.GridHelper(36, 72, 0xd8cdb8, 0xe9e1d2);
    gridHelper.position.set(4.5, 0.001, -1.0);
    scene.add(gridHelper);

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    dynamicGroupRef.current = dynamicGroup;

    const cursorGroup = new THREE.Group();
    scene.add(cursorGroup);
    cursorGroupRef.current = cursorGroup;

    loadBlenderModels()
      .then((models) => {
        modelsRef.current = models;
        setModelsReady(true);
      })
      .catch((err) => {
        console.error('Failed to load Blender GLB models:', err);
      });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      downX = ev.clientX;
      downY = ev.clientY;
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 7) return;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactablesRef.current, true);
      if (hits.length === 0) return;

      let obj: THREE.Object3D | null = hits[0].object;
      while (obj && !obj.userData?.kind) {
        obj = obj.parent;
      }
      if (!obj) return;

      const { kind, payload } = obj.userData;
      if (kind === 'peg' && callbacksRef.current.onPegClick) {
        callbacksRef.current.onPegClick(payload as Point2D);
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(interactablesRef.current, true);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';

      if (callbacksRef.current.onBoardPointerMove) {
        const boardHits = raycaster.intersectObject(boardMesh, false);
        if (boardHits.length > 0) {
          const p = boardHits[0].point;
          callbacksRef.current.onBoardPointerMove({
            x: Math.round(p.x * 100) / 100,
            y: Math.round(-p.z * 100) / 100,
          });
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const now = performance.now();

      // Smooth drop-in bounce for newly added shape sticks + gentle shared-wall pulse
      dynamicGroup.traverse((obj) => {
        if (obj.userData?.animateDrop) {
          const elapsed = Math.min(1, (now - dropStartRef.current) / 380);
          // Ease-out bounce
          const inv = 1 - elapsed;
          obj.position.y = inv * inv * 0.45;
        }
        if (obj.userData?.isSharedHalo) {
          const mesh = obj as THREE.Mesh;
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (mat) {
            mat.opacity = 0.25 + Math.sin(now * 0.006) * 0.14;
          }
        }
      });

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Auto-frame camera nicely whenever segments or preset change
  useEffect(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    let minX = 0;
    let maxX = 2;
    let minY = 0;
    let maxY = 1.4;

    if (placedSegments.length > 0) {
      minX = Infinity;
      maxX = -Infinity;
      minY = Infinity;
      maxY = -Infinity;
      for (const s of placedSegments) {
        minX = Math.min(minX, s.a.x, s.b.x);
        maxX = Math.max(maxX, s.a.x, s.b.x);
        minY = Math.min(minY, s.a.y, s.b.y);
        maxY = Math.max(maxY, s.a.y, s.b.y);
      }
    } else if (pegs && pegs.length > 0) {
      minX = Math.min(...pegs.map((p) => p.x));
      maxX = Math.max(...pegs.map((p) => p.x));
      minY = Math.min(...pegs.map((p) => p.y));
      maxY = Math.max(...pegs.map((p) => p.y));
    }

    const cx = (minX + maxX) / 2;
    const cz = -((minY + maxY) / 2);
    const span = Math.max(maxX - minX, maxY - minY, 2.2);

    controls.target.set(cx, 0, cz);
    if (cameraPreset === 'top') {
      camera.position.set(cx, Math.max(3.6, span * 1.48), cz + 0.01);
    } else {
      camera.position.set(cx + span * 0.1, Math.max(2.9, span * 1.02), cz + Math.max(3.1, span * 1.12));
    }
    controls.update();
  }, [cameraPreset, placedSegments.length, pegs?.length]);

  // Rebuild dynamic 3D sticks, shared-edge halos, and pegs
  useEffect(() => {
    const group = dynamicGroupRef.current;
    const models = modelsRef.current;
    if (!group || !modelsReady || !models) return;

    dropStartRef.current = performance.now();

    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
    const interactables: THREE.Object3D[] = [];
    const sharedSet = new Set(sharedEdgeIds);

    // 1. Pegs
    const pegMap = new Map<string, Point2D>();
    if (pegs && pegs.length > 0) {
      for (const p of pegs) pegMap.set(pointKey(p), p);
    } else {
      for (const s of placedSegments) {
        pegMap.set(pointKey(s.a), s.a);
        pegMap.set(pointKey(s.b), s.b);
      }
    }

    pegMap.forEach((p) => {
      const pegObj = cloneWithUniqueMaterials(models.pegNode);
      pegObj.position.set(p.x, 0, -p.y);
      const isSelected = selectedPeg && pointKey(selectedPeg) === pointKey(p);
      if (isSelected) {
        pegObj.scale.setScalar(1.45);
        pegObj.traverse((c) => {
          const m = c as THREE.Mesh;
          if (m.isMesh) {
            const mat = m.material as THREE.MeshStandardMaterial;
            mat.emissive.setHex(0xd9483b);
            mat.emissiveIntensity = 0.65;
          }
        });
      }
      if (callbacksRef.current.onPegClick) {
        const hitGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.22, 12);
        const hitMat = new THREE.MeshBasicMaterial({ visible: false });
        const hit = new THREE.Mesh(hitGeo, hitMat);
        hit.position.y = 0.05;
        pegObj.add(hit);
        pegObj.userData = { kind: 'peg', payload: p };
        interactables.push(pegObj);
      }
      group.add(pegObj);
    });

    // 2. Placed Blender matchsticks
    for (const seg of placedSegments) {
      const stick = cloneWithUniqueMaterials(models.matchstick);
      orientStickAlongSegment(stick, seg, 0);

      const isNewest = animateStep !== undefined && seg.stepIndex === animateStep && seg.role !== 'anchor';
      const isShared = sharedSet.has(seg.id);

      if (highlightMode === 'formula') {
        if (seg.role === 'anchor') {
          tintMatchstick(stick, ANCHOR_COLOR, 0.32);
        } else {
          const idx = ((seg.stepIndex ?? 1) - 1) % STEP_COLORS.length;
          tintMatchstick(stick, STEP_COLORS[idx], 0.26);
        }
      } else if (highlightMode === 'newest' && isNewest) {
        tintMatchstick(stick, 0x0d948a, 0.35);
      }

      if (isNewest) {
        stick.userData.animateDrop = true;
      }

      group.add(stick);

      // Warm golden aura around shared edges so kids visually see WHY sticks aren't added twice!
      if (isShared) {
        const len = Math.hypot(seg.b.x - seg.a.x, seg.b.y - seg.a.y) || 1;
        const haloGeo = new THREE.CylinderGeometry(0.088, 0.088, len * 0.88, 16);
        haloGeo.rotateZ(Math.PI / 2);
        const haloMat = new THREE.MeshStandardMaterial({
          color: SHARED_GLOW_COLOR,
          emissive: SHARED_GLOW_COLOR,
          emissiveIntensity: 0.6,
          transparent: true,
          opacity: 0.32,
          depthWrite: false,
        });
        const halo = new THREE.Mesh(haloGeo, haloMat);
        const cx = (seg.a.x + seg.b.x) / 2;
        const cz = -((seg.a.y + seg.b.y) / 2);
        const angle = Math.atan2(seg.b.y - seg.a.y, seg.b.x - seg.a.x);
        halo.position.set(cx, 0.03, cz);
        halo.rotation.set(0, angle, 0);
        halo.userData.isSharedHalo = true;
        group.add(halo);
      }
    }

    interactablesRef.current = interactables;
  }, [modelsReady, placedSegments, animateStep, sharedEdgeIds, pegs, highlightMode, selectedPeg]);

  // Live co-op partner pointers
  useEffect(() => {
    const cGroup = cursorGroupRef.current;
    if (!cGroup) return;
    while (cGroup.children.length > 0) cGroup.remove(cGroup.children[0]);

    for (const cur of partnerCursors) {
      const ringGeo = new THREE.TorusGeometry(0.14, 0.025, 10, 24);
      ringGeo.rotateX(Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({ color: cur.color });
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.position.set(cur.x, 0.09, -cur.y);
      cGroup.add(ring);
    }
  }, [partnerCursors]);

  return (
    <div className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border-2 border-amber-200/80 bg-[#f6efe2] shadow-inner`}>
      <div ref={containerRef} className="w-full h-full" />
      {!modelsReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#f6efe2]/85 backdrop-blur-xs">
          <div className="px-4 py-2 rounded-full bg-white shadow-sm border border-amber-200 text-sm font-semibold text-slate-700">
            Loading 3D matchsticks...
          </div>
        </div>
      )}
      {partnerCursors.length > 0 && (
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 pointer-events-none">
          {partnerCursors.map((c) => (
            <span
              key={c.name}
              className="px-2.5 py-0.5 rounded-full text-xs font-semibold text-white shadow-sm"
              style={{ backgroundColor: c.color }}
            >
              {c.name} is pointing
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
