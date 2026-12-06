import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getLocoById } from '../data/indianRailwaysData';
import { InterlockingRoomState, StationTier } from '../types/railway';
import {
  applySignalAspectToGantry,
  buildCoachModel,
  buildIndianSignal,
  buildLocomotiveModel,
  buildStationComplex,
  createBallastTexture,
} from './proceduralModels';

interface StationMasterOfficeSceneProps {
  interlocking: InterlockingRoomState;
  selectedTier: StationTier;
  simClockSeconds: number;
  viewFocus: 'DESK' | 'WINDOW';
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const StationMasterOfficeScene: React.FC<StationMasterOfficeSceneProps> = ({
  interlocking,
  selectedTier,
  simClockSeconds,
  viewFocus,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const interlockingRef = useRef(interlocking);
  const tierRef = useRef(selectedTier);
  const clockSecRef = useRef(simClockSeconds);
  const focusRef = useRef(viewFocus);

  const lookRef = useRef({
    yaw: 0,
    pitch: 0,
    targetYaw: 0,
    targetPitch: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    interlockingRef.current = interlocking;
  }, [interlocking]);
  useEffect(() => {
    tierRef.current = selectedTier;
  }, [selectedTier]);
  useEffect(() => {
    clockSecRef.current = simClockSeconds;
  }, [simClockSeconds]);
  useEffect(() => {
    focusRef.current = viewFocus;
    lookRef.current.targetYaw = 0;
    lookRef.current.targetPitch = 0;
  }, [viewFocus]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const canvasEl = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      lookRef.current.dragging = true;
      lookRef.current.lastX = e.clientX;
      lookRef.current.lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!lookRef.current.dragging) return;
      const dx = e.clientX - lookRef.current.lastX;
      const dy = e.clientY - lookRef.current.lastY;
      lookRef.current.lastX = e.clientX;
      lookRef.current.lastY = e.clientY;
      lookRef.current.targetYaw = THREE.MathUtils.clamp(
        lookRef.current.targetYaw - dx * 0.004,
        -1.2,
        1.2
      );
      lookRef.current.targetPitch = THREE.MathUtils.clamp(
        lookRef.current.targetPitch - dy * 0.003,
        -0.45,
        0.45
      );
    };
    const onPointerUp = () => {
      lookRef.current.dragging = false;
    };
    canvasEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      62,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      500
    );

    scene.background = new THREE.Color(0x87b5e5);
    scene.fog = new THREE.FogExp2(0x87b5e5, 0.0028);

    const hemi = new THREE.HemisphereLight(0xbfe0ff, 0x3f2e21, 0.85);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 1.5);
    sun.position.set(25, 45, 20);
    scene.add(sun);

    // Warm Office Overhead & Desk Lamp Lights
    const officeLamp = new THREE.PointLight(0xfff3d6, 2.8, 16);
    officeLamp.position.set(-10.5, 4.4, -12);
    scene.add(officeLamp);

    const deskLampGlow = new THREE.PointLight(0xfde68a, 1.8, 5);
    deskLampGlow.position.set(-9.7, 2.95, -13.1);
    scene.add(deskLampGlow);

    // Outside Ground & 3 Broad-Gauge Station Tracks
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(500, 500),
      new THREE.MeshStandardMaterial({ color: 0x3b4d30, roughness: 0.94 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    scene.add(ground);

    const ballastTex = createBallastTexture();
    ballastTex.anisotropy = maxAniso;
    const ballastMat = new THREE.MeshStandardMaterial({ map: ballastTex, roughness: 0.92 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.88 });
    for (const tx of [0, 5.4, 10.8]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.18, 320), ballastMat);
      b.position.set(tx, 0.04, 0);
      scene.add(b);
      for (const rx of [-0.84, 0.84]) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 320), railMat);
        r.position.set(tx + rx, 0.24, 0);
        scene.add(r);
      }
    }

    const { stationGroup } = buildStationComplex(
      selectedTier.stationName,
      selectedTier.stationName,
      selectedTier.stationCode
    );
    scene.add(stationGroup);

    // Signals outside the Station Master office window
    const s1Gantry = buildIndianSignal();
    s1Gantry.group.position.set(-2.1, 0, -68);
    scene.add(s1Gantry.group);

    const s3Gantry = buildIndianSignal();
    s3Gantry.group.position.set(1.9, 0, 52);
    scene.add(s3Gantry.group);

    // 3D Station Master Office Room Interior (located at X = -10.8, overlooking platforms at X = -1.8..+10.8)
    const officeGroup = new THREE.Group();
    officeGroup.position.set(-10.8, 1.05, -12);

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.6 });

    const officeFloor = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 9.2), floorMat);
    officeFloor.position.set(0, 0.07, 0);
    officeGroup.add(officeFloor);

    const officeCeiling = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.16, 9.2), wallMat);
    officeCeiling.position.set(0, 3.6, 0);
    officeGroup.add(officeCeiling);

    // Back wall & Side walls (East wall toward tracks has a wide panoramic glass bay window!)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.55, 9.2), wallMat);
    backWall.position.set(-3.3, 1.8, 0);
    officeGroup.add(backWall);

    for (const wz of [-4.5, 4.5]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.55, 0.18), wallMat);
      sideWall.position.set(0, 1.8, wz);
      officeGroup.add(sideWall);
    }

    // Front window sill wall (overlooking platform)
    const sillWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.05, 9.2), wallMat);
    sillWall.position.set(3.25, 0.52, 0);
    officeGroup.add(sillWall);

    const headerWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 9.2), wallMat);
    headerWall.position.set(3.25, 3.3, 0);
    officeGroup.add(headerWall);

    // Station Master's Desk facing the platform window
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.1, 3.6), woodMat);
    deskTop.position.set(1.35, 0.92, 0);
    officeGroup.add(deskTop);

    for (const lz of [-1.5, 1.5]) {
      const deskLeg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.88, 0.12), darkMetalMat);
      deskLeg.position.set(1.35, 0.44, lz);
      officeGroup.add(deskLeg);
    }

    // Dual Computer Monitors on Desk (displaying live interlocking & train status canvas)
    const monCanvas = document.createElement('canvas');
    monCanvas.width = 512;
    monCanvas.height = 256;
    const monTex = new THREE.CanvasTexture(monCanvas);
    monTex.colorSpace = THREE.SRGBColorSpace;
    const monMat = new THREE.MeshBasicMaterial({ map: monTex });

    for (const mz of [-0.65, 0.45]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.95), darkMetalMat);
      frame.position.set(1.75, 1.38, mz);
      frame.rotation.y = mz < 0 ? 0.14 : -0.14;
      officeGroup.add(frame);

      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.5), monMat);
      screen.position.set(1.7, 1.38, mz);
      screen.rotation.y = -Math.PI / 2 + (mz < 0 ? 0.14 : -0.14);
      officeGroup.add(screen);
    }

    // Railway Control Telephone & VHF Walkie-Talkie on Desk
    const phoneBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.1, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4 })
    );
    phoneBase.position.set(1.15, 1.02, 1.25);
    officeGroup.add(phoneBase);

    const vhfRadio = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.1), darkMetalMat);
    vhfRadio.position.set(1.15, 1.08, -1.25);
    officeGroup.add(vhfRadio);
    const vhfAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.22, 6), darkMetalMat);
    vhfAntenna.position.set(1.15, 1.3, -1.22);
    officeGroup.add(vhfAntenna);

    // Desk Lamp
    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.4 })
    );
    lampShade.position.set(1.15, 1.48, -1.52);
    officeGroup.add(lampShade);

    // Rotating Ceiling Fan
    const fanGroup = new THREE.Group();
    fanGroup.position.set(0.2, 3.25, 0);
    const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.16, 12), woodMat);
    fanGroup.add(fanHub);
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 0.2), woodMat);
      const ang = (b * Math.PI * 2) / 3;
      blade.position.set(Math.cos(ang) * 0.6, 0, Math.sin(ang) * 0.6);
      blade.rotation.y = -ang;
      fanGroup.add(blade);
    }
    officeGroup.add(fanGroup);

    // Analog Station Wall Clock on South Wall
    const clockBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.08, 24),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    clockBody.rotation.x = Math.PI / 2;
    clockBody.position.set(1.4, 2.55, -4.38);
    officeGroup.add(clockBody);

    const minuteHand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.03), darkMetalMat);
    minuteHand.position.set(1.4, 2.55, -4.32);
    officeGroup.add(minuteHand);

    scene.add(officeGroup);

    // Live 3D Trains Visible Outside the Office Window
    const trainPool = [
      { loco: getLocoById('WAP-7'), coach: 'LHB_AC3' as const },
      { loco: getLocoById('WAG-12B'), coach: 'BOXN_COAL' as const },
      { loco: getLocoById('VB-TRAIN18'), coach: 'VB_CC' as const },
    ].map((spec) => {
      const g = new THREE.Group();
      const l = buildLocomotiveModel(spec.loco, maxAniso);
      g.add(l.group);
      for (let i = 0; i < 4; i++) {
        const c = buildCoachModel(spec.coach, false, i === 3, maxAniso);
        const step = spec.coach === 'BOXN_COAL' ? 11.4 : 24;
        c.group.position.z = spec.loco.lengthMeters / 2 + step * 0.5 + i * step;
        g.add(c.group);
      }
      g.visible = false;
      scene.add(g);
      return g;
    });

    const clock = new THREE.Clock();
    let frameId = 0;
    let monTick = 0;

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const targetPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3();

    function tick() {
      const dt = Math.min(clock.getDelta(), 0.08);
      const lk = lookRef.current;
      lk.yaw = THREE.MathUtils.damp(lk.yaw, lk.targetYaw, 8, dt);
      lk.pitch = THREE.MathUtils.damp(lk.pitch, lk.targetPitch, 8, dt);

      // Spin ceiling fan & update station wall clock
      fanGroup.rotation.y += dt * 5.2;
      minuteHand.rotation.z = -((clockSecRef.current % 3600) / 3600) * Math.PI * 2;

      // Sync 3D Signals outside window
      const il = interlockingRef.current;
      const s1 = il.signals.find((s) => s.id === 'S1');
      const s3 = il.signals.find((s) => s.id === 'S3');
      if (s1) applySignalAspectToGantry(s1Gantry, s1.aspect);
      if (s3) applySignalAspectToGantry(s3Gantry, s3.aspect);

      // Sync 3D Trains on tracks outside office window
      const stKm = tierRef.current.km;
      for (let i = 0; i < trainPool.length; i++) {
        const grp = trainPool[i];
        const tr = il.trains[i];
        if (!tr) {
          grp.visible = false;
          continue;
        }
        grp.visible = true;
        const relZ = -(tr.distanceKm - stKm) * 1000;
        const clampedZ = THREE.MathUtils.clamp(relZ, -135, 135);
        const trackX =
          tr.assignedPlatform === 'PF-4'
            ? 10.8
            : tr.assignedPlatform === 'PF-2' || tr.assignedPlatform === 'PF-1'
            ? 5.4
            : 0;
        grp.position.set(trackX, 0, clampedZ);
        grp.rotation.y = tr.direction === 'UP' ? Math.PI : 0;
      }

      // Update Desk Computer Monitor Canvas
      monTick += dt;
      if (monTick > 0.4) {
        monTick = 0;
        const ctx = monCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#070B14';
          ctx.fillRect(0, 0, 512, 256);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 4;
          ctx.strokeRect(4, 4, 504, 248);

          ctx.fillStyle = '#F59E0B';
          ctx.font = 'bold 24px monospace';
          ctx.fillText(`STATION CONTROL · ${tierRef.current.stationCode}`, 22, 42);

          ctx.fillStyle = '#E2E8F0';
          ctx.font = '18px monospace';
          ctx.fillText(`TRAINS IN ZONE: ${il.trains.length}`, 22, 82);
          il.trains.slice(0, 3).forEach((t, idx) => {
            ctx.fillStyle = t.speedKmh < 3 ? '#FBBF24' : '#34D399';
            ctx.fillText(
              `${t.trainNumber} · ${t.assignedPlatform} · ${t.status} (${t.speedKmh} km/h)`,
              22,
              122 + idx * 34
            );
          });
          monTex.needsUpdate = true;
        }
      }

      // Camera inside 3D Office (sitting at SM Desk or standing by Bay Window)
      if (focusRef.current === 'WINDOW') {
        targetPos.set(-8.1, 2.7, -12);
        targetLook.set(
          -8.1 + Math.cos(lk.yaw) * 20,
          2.4 + Math.sin(lk.pitch) * 10,
          -12 + Math.sin(lk.yaw) * 20
        );
      } else {
        targetPos.set(-10.25, 2.58, -12);
        targetLook.set(
          -10.25 + Math.cos(lk.yaw) * 14,
          2.35 + Math.sin(lk.pitch) * 8,
          -12 + Math.sin(lk.yaw) * 14
        );
      }

      camera.position.lerp(targetPos, Math.min(1, dt * 6));
      camera.lookAt(targetLook);

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    if (!isSoftwareGl) renderer.compile(scene, camera);
    tick();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      ballastTex.dispose();
      monTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [selectedTier.stationName, selectedTier.stationCode]);

  return (
    <div
      ref={mountRef}
      className="w-full h-full relative select-none overflow-hidden cursor-grab active:cursor-grabbing"
    />
  );
};
