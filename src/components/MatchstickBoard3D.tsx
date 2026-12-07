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
  /** Segments currently snapped/placed on the board */
  placedSegments: StickSegment[];
  /** Target empty slots user can click to place a stick */
  targetSlots?: StickSegment[];
  /** Phantom double-counted sticks hovering above shared edges (Trap mode) */
  trapSegments?: StickSegment[];
  /** Optional peg points to display */
  pegs?: Point2D[];
  /** Highlight mode: 'natural' | 'cluster' */
  highlightMode?: 'natural' | 'cluster';
  /** Custom creator mode: allow clicking pegs to connect/remove */
  selectedPeg?: Point2D | null;
  onSlotClick?: (segment: StickSegment) => void;
  onPlacedClick?: (segment: StickSegment) => void;
  onTrapClick?: (segment: StickSegment) => void;
  onPegClick?: (peg: Point2D) => void;
  onBoardPointerMove?: (pos: Point2D) => void;
  partnerCursors?: PartnerCursor[];
  cameraPreset?: 'tilt' | 'top';
  heightClass?: string;
}

const STEP_COLORS = [
  0x0d948a, // teal (step 1 growth)
  0x7c3aed, // plum (step 2 growth)
  0xd9483b, // coral (step 3 growth)
  0x2563eb, // cobalt (step 4 growth)
  0x16a34a, // emerald (step 5 growth)
];
const ANCHOR_COLOR = 0xf59e0b; // warm amber for +c anchor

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
  const dz = -(seg.b.y - seg.a.y); // 2D +y maps to 3D -z (upwards on screen)
  const len = Math.hypot(dx, dz) || 1;
  const cx = (seg.a.x + seg.b.x) / 2;
  const cz = -((seg.a.y + seg.b.y) / 2);
  const angle = Math.atan2(-dz, dx);

  obj.position.set(cx, yOffset, cz);
  obj.rotation.set(0, angle, 0);
  // Scale X to exact segment length
  obj.scale.set(len, 1, 1);
}

function tintMatchstick(group: THREE.Group, colorHex: number, emissiveIntensity = 0.25) {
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
  targetSlots = [],
  trapSegments = [],
  pegs,
  highlightMode = 'natural',
  selectedPeg = null,
  onSlotClick,
  onPlacedClick,
  onTrapClick,
  onPegClick,
  onBoardPointerMove,
  partnerCursors = [],
  cameraPreset = 'tilt',
  heightClass = 'h-[300px] sm:h-[380px] md:h-[460px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const modelsRef = useRef<BlenderModels | null>(null);
  const [modelsReady, setModelsReady] = useState(false);

  // Refs for mutable scene objects and callbacks
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const cursorGroupRef = useRef<THREE.Group | null>(null);
  const interactablesRef = useRef<THREE.Object3D[]>([]);

  const callbacksRef = useRef({
    onSlotClick,
    onPlacedClick,
    onTrapClick,
    onPegClick,
    onBoardPointerMove,
  });
  callbacksRef.current = {
    onSlotClick,
    onPlacedClick,
    onTrapClick,
    onPegClick,
    onBoardPointerMove,
  };

  // Initialize Three.js scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 460;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf6efe2);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(2.2, 4.6, 5.2);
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
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minDistance = 2.0;
    controls.maxDistance = 14.0;
    controls.target.set(1.5, 0, -0.5);
    controls.update();
    controlsRef.current = controls;

    // Warm classroom studio lighting
    const hemiLight = new THREE.HemisphereLight(0xfff9ee, 0xd8c8ae, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.75);
    keyLight.position.set(4.5, 8.5, 5.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 24;
    const d = 6.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xcce3ff, 0.5);
    rimLight.position.set(-5, 4, -4);
    scene.add(rimLight);

    // Ivory craft board tabletop
    const boardGeo = new THREE.BoxGeometry(16, 0.25, 11);
    const boardMat = new THREE.MeshStandardMaterial({
      color: 0xfbf7ef,
      roughness: 0.88,
      metalness: 0.02,
    });
    const boardMesh = new THREE.Mesh(boardGeo, boardMat);
    boardMesh.position.set(2.5, -0.13, -1.0);
    boardMesh.receiveShadow = true;
    boardMesh.name = 'CraftBoardSurface';
    scene.add(boardMesh);

    // Subtle chart-paper grid helper
    const gridHelper = new THREE.GridHelper(16, 32, 0xd6cbb8, 0xe8dfd0);
    gridHelper.position.set(2.5, 0.001, -1.0);
    scene.add(gridHelper);

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    dynamicGroupRef.current = dynamicGroup;

    const cursorGroup = new THREE.Group();
    scene.add(cursorGroup);
    cursorGroupRef.current = cursorGroup;

    // Load Blender GLBs
    loadBlenderModels()
      .then((models) => {
        modelsRef.current = models;
        setModelsReady(true);
      })
      .catch((err) => {
        console.error('Failed to load Blender GLB models:', err);
      });

    // Raycasting for clicks & hover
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
      if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 6) return;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactablesRef.current, true);
      if (hits.length === 0) return;

      // Walk up parent chain for userData tag
      let obj: THREE.Object3D | null = hits[0].object;
      while (obj && !obj.userData?.kind) {
        obj = obj.parent;
      }
      if (!obj) return;

      const { kind, payload } = obj.userData;
      if (kind === 'slot' && callbacksRef.current.onSlotClick) {
        callbacksRef.current.onSlotClick(payload as StickSegment);
      } else if (kind === 'placed' && callbacksRef.current.onPlacedClick) {
        callbacksRef.current.onPlacedClick(payload as StickSegment);
      } else if (kind === 'trap' && callbacksRef.current.onTrapClick) {
        callbacksRef.current.onTrapClick(payload as StickSegment);
      } else if (kind === 'peg' && callbacksRef.current.onPegClick) {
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
    const clock = new THREE.Clock();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Gentle pulse for target slots and trap ghosts
      dynamicGroup.traverse((obj) => {
        if (obj.userData?.kind === 'trap') {
          obj.position.y = 0.13 + Math.sin(t * 4.2) * 0.025;
        } else if (obj.userData?.kind === 'slot') {
          const mesh = obj as THREE.Mesh;
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (mat && typeof mat.opacity === 'number') {
            mat.opacity = 0.34 + Math.sin(t * 3.5) * 0.12;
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

  // Center & frame camera nicely whenever placedSegments or cameraPreset changes
  useEffect(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    const allSegs = [...placedSegments, ...targetSlots];
    let minX = 0;
    let maxX = 2;
    let minY = 0;
    let maxY = 1.5;

    if (allSegs.length > 0) {
      minX = Infinity;
      maxX = -Infinity;
      minY = Infinity;
      maxY = -Infinity;
      for (const s of allSegs) {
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
    const span = Math.max(maxX - minX, maxY - minY, 2.4);

    controls.target.set(cx, 0, cz);
    if (cameraPreset === 'top') {
      camera.position.set(cx, Math.max(3.8, span * 1.45), cz + 0.01);
    } else {
      camera.position.set(cx + span * 0.15, Math.max(3.2, span * 1.05), cz + Math.max(3.6, span * 1.15));
    }
    controls.update();
  }, [cameraPreset, placedSegments.length, targetSlots.length, pegs?.length]);

  // Rebuild dynamic 3D sticks, slots, traps, and pegs
  useEffect(() => {
    const group = dynamicGroupRef.current;
    const models = modelsRef.current;
    if (!group || !modelsReady || !models) return;

    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
    const interactables: THREE.Object3D[] = [];

    // 1. Collect unique pegs
    const pegMap = new Map<string, Point2D>();
    if (pegs && pegs.length > 0) {
      for (const p of pegs) pegMap.set(pointKey(p), p);
    } else {
      for (const s of [...placedSegments, ...targetSlots]) {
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
        // Add larger invisible hit cylinder for touch/kid-friendly tapping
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

      if (highlightMode === 'cluster') {
        if (seg.role === 'anchor') {
          tintMatchstick(stick, ANCHOR_COLOR, 0.32);
        } else {
          const idx = ((seg.stepIndex ?? 1) - 1) % STEP_COLORS.length;
          tintMatchstick(stick, STEP_COLORS[idx], 0.28);
        }
      }

      if (callbacksRef.current.onPlacedClick) {
        const hitGeo = new THREE.BoxGeometry(0.85, 0.22, 0.24);
        const hitMat = new THREE.MeshBasicMaterial({ visible: false });
        const hit = new THREE.Mesh(hitGeo, hitMat);
        hit.position.y = 0.04;
        stick.add(hit);
        stick.userData = { kind: 'placed', payload: seg };
        interactables.push(stick);
      }
      group.add(stick);
    }

    // 3. Target empty slots (clickable magnetic guides)
    for (const slot of targetSlots) {
      const len = Math.hypot(slot.b.x - slot.a.x, slot.b.y - slot.a.y) || 1;
      const geo = new THREE.CylinderGeometry(0.055, 0.055, len * 0.84, 14);
      geo.rotateZ(Math.PI / 2);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x0d948a,
        transparent: true,
        opacity: 0.38,
        emissive: 0x0d948a,
        emissiveIntensity: 0.35,
        roughness: 0.4,
      });
      const slotMesh = new THREE.Mesh(geo, mat);
      const cx = (slot.a.x + slot.b.x) / 2;
      const cz = -((slot.a.y + slot.b.y) / 2);
      const angle = Math.atan2(slot.b.y - slot.a.y, slot.b.x - slot.a.x);
      slotMesh.position.set(cx, 0.032, cz);
      slotMesh.rotation.set(0, angle, 0);

      // Kid- and touch-friendly wider tap hitbox
      const hitGeo = new THREE.BoxGeometry(len * 0.92, 0.3, 0.36);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      slotMesh.add(new THREE.Mesh(hitGeo, hitMat));
      slotMesh.userData = { kind: 'slot', payload: slot };
      interactables.push(slotMesh);
      group.add(slotMesh);
    }

    // 4. Double-counted trap phantom sticks
    for (const trap of trapSegments) {
      const ghost = cloneWithUniqueMaterials(models.matchstick);
      orientStickAlongSegment(ghost, trap, 0.13);
      ghost.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.isMesh) {
          const mat = m.material as THREE.MeshStandardMaterial;
          mat.transparent = true;
          mat.opacity = 0.72;
          mat.color.setHex(0xef4444);
          mat.emissive.setHex(0xdc2626);
          mat.emissiveIntensity = 0.55;
        }
      });
      const hitGeo = new THREE.BoxGeometry(0.9, 0.32, 0.32);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      ghost.add(new THREE.Mesh(hitGeo, hitMat));
      ghost.userData = { kind: 'trap', payload: trap };
      interactables.push(ghost);
      group.add(ghost);
    }

    interactablesRef.current = interactables;
  }, [modelsReady, placedSegments, targetSlots, trapSegments, pegs, highlightMode, selectedPeg]);

  // Render live collaborator 3D pointers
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
            Loading 3D Blender matchsticks...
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
