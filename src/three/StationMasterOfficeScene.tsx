import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getLocoById } from '../data/indianRailwaysData';
import {
  InterlockingRoomState,
  StationCameraView,
  StationTier,
  TimeOfDay,
  WeatherMode,
} from '../types/railway';
import {
  applySignalAspectToGantry,
  buildCoachModel,
  buildIndianSignal,
  buildLocomotiveModel,
  buildStationComplex,
  createBallastTexture,
  createPlatformDisplayTexture,
} from './proceduralModels';

interface StationMasterOfficeSceneProps {
  interlocking: InterlockingRoomState;
  selectedTier: StationTier;
  simClockSeconds: number;
  viewFocus: StationCameraView;
  weather: WeatherMode;
  timeOfDay: TimeOfDay;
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
  weather,
  timeOfDay,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const interlockingRef = useRef(interlocking);
  const tierRef = useRef(selectedTier);
  const clockSecRef = useRef(simClockSeconds);
  const focusRef = useRef(viewFocus);
  const weatherRef = useRef(weather);
  const timeRef = useRef(timeOfDay);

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
    weatherRef.current = weather;
  }, [weather]);
  useEffect(() => {
    timeRef.current = timeOfDay;
  }, [timeOfDay]);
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
        -1.5,
        1.5
      );
      lookRef.current.targetPitch = THREE.MathUtils.clamp(
        lookRef.current.targetPitch - dy * 0.003,
        -0.5,
        0.5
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
      520
    );

    const skyColor = new THREE.Color(0x87b5e5);
    scene.background = skyColor;
    const sceneFog = new THREE.FogExp2(0x87b5e5, 0.0028);
    scene.fog = sceneFog;

    const hemi = new THREE.HemisphereLight(0xbfe0ff, 0x3f2e21, 0.85);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 1.5);
    sun.position.set(25, 45, 20);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    // Warm Office Overhead & Desk Lamp Lights
    const officeLamp = new THREE.PointLight(0xfff3d6, 2.8, 16);
    officeLamp.position.set(-10.5, 4.4, -12);
    scene.add(officeLamp);

    const deskLampGlow = new THREE.PointLight(0xfde68a, 1.8, 5);
    deskLampGlow.position.set(-9.7, 2.95, -13.1);
    scene.add(deskLampGlow);

    // Outside Ground & 4 Broad-Gauge Station Tracks (PF-3, PF-2, PF-4, PF-1)
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 600),
      new THREE.MeshStandardMaterial({ color: 0x3b4d30, roughness: 0.94 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    scene.add(ground);

    const ballastTex = createBallastTexture();
    ballastTex.anisotropy = maxAniso;
    const ballastMat = new THREE.MeshStandardMaterial({ map: ballastTex, roughness: 0.92 });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.25,
      metalness: 0.88,
    });
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });

    const trackPositions = [0, 5.4, 10.8, 18.0];
    for (const tx of trackPositions) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.18, 340), ballastMat);
      b.position.set(tx, 0.04, 0);
      b.receiveShadow = true;
      scene.add(b);
      for (const rx of [-0.84, 0.84]) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 340), railMat);
        r.position.set(tx + rx, 0.24, 0);
        scene.add(r);
      }
      for (let sz = -140; sz <= 140; sz += 2.4) {
        const sleeper = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 0.24), sleeperMat);
        sleeper.position.set(tx, 0.14, sz);
        scene.add(sleeper);
      }
    }

    const { stationGroup, walkerGroups, platformLampMats, displayMat } = buildStationComplex(
      selectedTier.stationName,
      selectedTier.stationName,
      selectedTier.stationCode
    );
    scene.add(stationGroup);

    // All 6 Station Signals outside the Station Master Office Window!
    const signalGantries: Record<string, ReturnType<typeof buildIndianSignal>> = {
      S1: buildIndianSignal(),
      S2: buildIndianSignal(),
      S3: buildIndianSignal(),
      S4: buildIndianSignal(),
      S5: buildIndianSignal(),
      S6: buildIndianSignal(),
    };
    signalGantries.S1.group.position.set(-2.1, 0, -96);
    signalGantries.S2.group.position.set(7.1, 0, 96);
    signalGantries.S2.group.rotation.y = Math.PI;
    signalGantries.S3.group.position.set(-1.9, 0, 56);
    signalGantries.S4.group.position.set(9.1, 0, 56);
    signalGantries.S5.group.position.set(7.1, 0, -56);
    signalGantries.S5.group.rotation.y = Math.PI;
    signalGantries.S6.group.position.set(16.1, 0, -56);
    signalGantries.S6.group.rotation.y = Math.PI;
    Object.values(signalGantries).forEach((g) => scene.add(g.group));

    // 3D Station Master Office Room Interior (located at X = -10.8, overlooking platforms)
    const officeGroup = new THREE.Group();
    officeGroup.position.set(-10.8, 1.05, -12);

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.6,
    });

    const officeFloor = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 9.2), floorMat);
    officeFloor.position.set(0, 0.07, 0);
    officeGroup.add(officeFloor);

    const officeCeiling = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.16, 9.2), wallMat);
    officeCeiling.position.set(0, 3.6, 0);
    officeGroup.add(officeCeiling);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.55, 9.2), wallMat);
    backWall.position.set(-3.3, 1.8, 0);
    officeGroup.add(backWall);

    for (const wz of [-4.5, 4.5]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.55, 0.18), wallMat);
      sideWall.position.set(0, 1.8, wz);
      officeGroup.add(sideWall);
    }

    const sillWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.05, 9.2), wallMat);
    sillWall.position.set(3.25, 0.52, 0);
    officeGroup.add(sillWall);

    const headerWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 9.2), wallMat);
    headerWall.position.set(3.25, 3.3, 0);
    officeGroup.add(headerWall);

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
    monTex.anisotropy = maxAniso;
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

    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.4 })
    );
    lampShade.position.set(1.15, 1.48, -1.52);
    officeGroup.add(lampShade);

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

    // 5 Distinct 3D AI Train Rakes Outside the Station Master Office
    const trainTemplates = [
      { locoId: 'VB-TRAIN18', coach: 'VB_CC' as const, count: 5 },
      { locoId: 'WAP-7', coach: 'LHB_AC3' as const, count: 5 },
      { locoId: 'WAG-12B', coach: 'BOXN_COAL' as const, count: 6 },
      { locoId: 'MEMU-3P', coach: 'MEMU_COACH' as const, count: 4 },
      { locoId: 'WAP-4', coach: 'LHB_SL' as const, count: 5 },
    ];
    const trainPool = trainTemplates.map((spec) => {
      const g = new THREE.Group();
      const locoSpec = getLocoById(spec.locoId);
      const builtLoco = buildLocomotiveModel(locoSpec, maxAniso);
      g.add(builtLoco.group);
      const wheels = [...builtLoco.wheels];
      for (let i = 0; i < spec.count; i++) {
        const c = buildCoachModel(
          spec.coach,
          false,
          i === spec.count - 1,
          maxAniso
        );
        const step = spec.coach === 'BOXN_COAL' ? 11.4 : 24;
        c.group.position.z = locoSpec.lengthMeters / 2 + step * 0.5 + i * step;
        g.add(c.group);
        wheels.push(...c.wheels);
      }
      g.visible = false;
      scene.add(g);
      return { group: g, builtLoco, wheels };
    });

    // 3D Weather Rain Particles
    const rainCount = 900;
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPositions[i * 3] = (Math.random() - 0.5) * 90;
      rainPositions[i * 3 + 1] = Math.random() * 28;
      rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.16,
      transparent: true,
      opacity: 0.65,
    });
    const rainPoints = new THREE.Points(rainGeo, rainMat);
    rainPoints.visible = false;
    scene.add(rainPoints);

    const clock = new THREE.Clock();
    let frameId = 0;
    let monTick = 0;
    let lightningTimer = 0;
    let lastLedKey = '';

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

      // Dynamic Sky, Fog, Sun & Platform Lights from Weather & Time of Day
      const tod = timeRef.current;
      const wth = weatherRef.current;
      const isNight = tod === 'NIGHT' || tod === 'MIDNIGHT';
      const isGolden = tod === 'GOLDEN' || tod === 'DAWN';
      const isRainy = wth === 'LIGHT_RAIN' || wth === 'MONSOON' || wth === 'THUNDERSTORM';

      if (isNight) {
        skyColor.setHex(0x060b16);
        sun.intensity = 0.25;
        sun.color.setHex(0x93c5fd);
        hemi.intensity = 0.35;
      } else if (isGolden) {
        skyColor.setHex(tod === 'DAWN' ? 0xfdba74 : 0xf59e0b);
        sun.intensity = 1.15;
        sun.color.setHex(0xffedd5);
        hemi.intensity = 0.72;
      } else {
        skyColor.setHex(isRainy ? 0x475569 : wth === 'FOG' ? 0xcbd5e1 : 0x87b5e5);
        sun.intensity = isRainy ? 0.65 : 1.5;
        sun.color.setHex(0xfff1d6);
        hemi.intensity = isRainy ? 0.6 : 0.85;
      }

      if (wth === 'THUNDERSTORM') {
        lightningTimer -= dt;
        if (lightningTimer <= 0) {
          lightningTimer = 4 + Math.random() * 8;
          sun.intensity = 3.2;
        }
      }

      sceneFog.color.copy(skyColor);
      sceneFog.density =
        wth === 'FOG'
          ? 0.022
          : wth === 'MIST'
          ? 0.011
          : wth === 'MONSOON' || wth === 'THUNDERSTORM'
          ? 0.0085
          : 0.0028;

      const lampIntensity = isNight || isGolden || wth === 'FOG' || isRainy ? 2.8 : 0.2;
      platformLampMats.forEach((m) => {
        m.emissiveIntensity = lampIntensity;
      });

      rainPoints.visible = isRainy;
      if (isRainy) {
        const posArr = rainGeo.attributes.position.array as Float32Array;
        const fallSpeed = wth === 'LIGHT_RAIN' ? 24 : 38;
        for (let i = 0; i < rainCount; i++) {
          posArr[i * 3 + 1] -= fallSpeed * dt;
          if (posArr[i * 3 + 1] < 0) {
            posArr[i * 3 + 1] = 28;
          }
        }
        rainGeo.attributes.position.needsUpdate = true;
      }

      // Sync all 6 Station Signals outside window
      const il = interlockingRef.current;
      for (const sig of il.signals) {
        const g = signalGantries[sig.id];
        if (g) applySignalAspectToGantry(g, sig.aspect);
      }

      // Animate Platform Passengers, Coolies & Staff
      const hasHaltedTrain = il.trains.some((t) => t.speedKmh < 3);
      for (const w of walkerGroups) {
        const moveScale = hasHaltedTrain ? 1.25 : 0.7;
        w.mesh.position.z += w.dir * w.speed * moveScale * dt;
        if (w.mesh.position.z > w.baseZ + 12) w.dir = -1;
        if (w.mesh.position.z < w.baseZ - 12) w.dir = 1;
        w.mesh.rotation.y = w.dir > 0 ? 0 : Math.PI;
      }

      // Sync 3D Trains on 4 tracks outside office window
      const stKm = tierRef.current.km;
      for (let i = 0; i < trainPool.length; i++) {
        const poolItem = trainPool[i];
        const tr = il.trains[i];
        if (!tr) {
          poolItem.group.visible = false;
          continue;
        }
        poolItem.group.visible = true;
        const relZ = -(tr.distanceKm - stKm) * 1000;
        const clampedZ = THREE.MathUtils.clamp(relZ, -155, 155);
        const trackX =
          tr.assignedPlatform === 'PF-1'
            ? 18.0
            : tr.assignedPlatform === 'PF-4'
            ? 10.8
            : tr.assignedPlatform === 'PF-2'
            ? 5.4
            : 0;
        poolItem.group.position.set(trackX, 0, clampedZ);
        poolItem.group.rotation.y = tr.direction === 'UP' ? Math.PI : 0;

        // Headlight intensity at night/fog/approach
        poolItem.builtLoco.headlightBeam.intensity =
          isNight || isGolden || wth === 'FOG' || tr.speedKmh > 5 ? 3.5 : 0.4;

        // Spin train wheels proportionally to speed
        const wheelSpin = (tr.speedKmh / 3.6) * dt * 1.4;
        for (const w of poolItem.wheels) {
          w.rotation.x -= wheelSpin;
        }
      }

      // Update Platform LED Indicator Board dynamically
      const leadTrain = il.trains[0];
      const nextLedKey = leadTrain
        ? `${leadTrain.trainNumber}-${leadTrain.assignedPlatform}`
        : 'NONE';
      if (nextLedKey !== lastLedKey && leadTrain) {
        lastLedKey = nextLedKey;
        const tex = createPlatformDisplayTexture(
          leadTrain.trainNumber,
          leadTrain.name,
          leadTrain.assignedPlatform
        );
        tex.anisotropy = maxAniso;
        if (displayMat.map) displayMat.map.dispose();
        displayMat.map = tex;
        displayMat.needsUpdate = true;
      }

      // Update Desk Computer Monitor Canvas
      monTick += dt;
      if (monTick > 0.35) {
        monTick = 0;
        const ctx = monCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#070B14';
          ctx.fillRect(0, 0, 512, 256);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 4;
          ctx.strokeRect(4, 4, 504, 248);

          ctx.fillStyle = '#F59E0B';
          ctx.font = 'bold 22px monospace';
          ctx.fillText(`EI CONSOLE · ${tierRef.current.stationCode} · SAFETY ${il.safetyScore}%`, 22, 38);

          ctx.fillStyle = '#E2E8F0';
          ctx.font = '17px monospace';
          ctx.fillText(`HANDLED: ${il.trainsHandled}  OVERTAKES: ${il.overtakesCompleted}`, 22, 72);
          il.trains.slice(0, 4).forEach((t, idx) => {
            ctx.fillStyle =
              t.status === 'WAITING_SIGNAL'
                ? '#F87171'
                : t.speedKmh < 3
                ? '#FBBF24'
                : '#34D399';
            ctx.fillText(
              `${t.trainNumber} · ${t.assignedPlatform} · ${t.status} (${t.speedKmh} km/h)`,
              22,
              112 + idx * 32
            );
          });
          monTex.needsUpdate = true;
        }
      }

      // 4 Camera Perspectives (Desk, Bay Window, Platform Overlook, Signal Yard Tower)
      if (focusRef.current === 'WINDOW') {
        targetPos.set(-8.1, 2.7, -12);
        targetLook.set(
          -8.1 + Math.cos(lk.yaw) * 20,
          2.4 + Math.sin(lk.pitch) * 10,
          -12 + Math.sin(lk.yaw) * 20
        );
      } else if (focusRef.current === 'PLATFORM') {
        targetPos.set(-3.8, 3.3, -22);
        targetLook.set(
          4.0 + Math.sin(lk.yaw) * 20,
          1.8 + Math.sin(lk.pitch) * 8,
          6 + Math.cos(lk.yaw) * 16
        );
      } else if (focusRef.current === 'SIGNAL_YARD') {
        targetPos.set(4.5, 11.5, -38);
        targetLook.set(
          4.5 + Math.sin(lk.yaw) * 25,
          1.2 + Math.sin(lk.pitch) * 12,
          12 + Math.cos(lk.yaw) * 25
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
      rainGeo.dispose();
      rainMat.dispose();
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
