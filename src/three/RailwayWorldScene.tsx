import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getLocoById } from '../data/indianRailwaysData';
import {
  CameraMode,
  CoachCategory,
  GraphicsPreset,
  LocomotiveSpec,
  PhysicsState,
  RouteData,
  TimeOfDay,
  WeatherMode,
  WorldTrainState,
} from '../types/railway';
import {
  applySignalAspectToGantry,
  buildCoachModel,
  buildIndianSignal,
  buildLevelCrossing,
  buildLocomotiveModel,
  buildStationComplex,
  createBallastTexture,
  createPlatformDisplayTexture,
  createStationBoardTexture,
} from './proceduralModels';

interface RailwayWorldSceneProps {
  loco: LocomotiveSpec;
  composition: CoachCategory[];
  route: RouteData;
  physicsRef: React.MutableRefObject<PhysicsState>;
  worldTrainsRef: React.MutableRefObject<WorldTrainState[]>;
  playerTrainNumber: string;
  playerTrainName: string;
  cameraMode: CameraMode;
  weather: WeatherMode;
  timeOfDay: TimeOfDay;
  graphicsPreset: GraphicsPreset;
  onStepPhysics: (dt: number) => void;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _lookOffset = new THREE.Vector3();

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

export const RailwayWorldScene: React.FC<RailwayWorldSceneProps> = ({
  loco,
  composition,
  route,
  physicsRef,
  worldTrainsRef,
  playerTrainNumber,
  playerTrainName,
  cameraMode,
  weather,
  timeOfDay,
  graphicsPreset,
  onStepPhysics,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cameraModeRef = useRef<CameraMode>(cameraMode);
  const weatherRef = useRef<WeatherMode>(weather);
  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const stepCallbackRef = useRef(onStepPhysics);
  const routeRef = useRef(route);
  const locoSpecRef = useRef(loco);
  const playerTrainNumRef = useRef(playerTrainNumber);
  const playerTrainNameRef = useRef(playerTrainName);

  // Interactive free-look & walkable coach aisle state
  const freeLookRef = useRef({
    yaw: 0,
    pitch: 0,
    targetYaw: 0,
    targetPitch: 0,
    zoom: 1.0,
    coachWalkZ: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    cameraModeRef.current = cameraMode;
    freeLookRef.current.targetYaw = 0;
    freeLookRef.current.targetPitch = 0;
    freeLookRef.current.coachWalkZ = 0;
  }, [cameraMode]);
  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);
  useEffect(() => {
    timeOfDayRef.current = timeOfDay;
  }, [timeOfDay]);
  useEffect(() => {
    stepCallbackRef.current = onStepPhysics;
  }, [onStepPhysics]);
  useEffect(() => {
    routeRef.current = route;
  }, [route]);
  useEffect(() => {
    locoSpecRef.current = loco;
  }, [loco]);
  useEffect(() => {
    playerTrainNumRef.current = playerTrainNumber;
  }, [playerTrainNumber]);
  useEffect(() => {
    playerTrainNameRef.current = playerTrainName;
  }, [playerTrainName]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && graphicsPreset !== 'MOBILE',
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    const maxPixelRatio = graphicsPreset === 'MOBILE' ? 1.25 : 2;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxPixelRatio));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl && graphicsPreset !== 'MOBILE';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    // Free-look pointer & coach aisle walk listeners
    const canvasEl = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      freeLookRef.current.dragging = true;
      freeLookRef.current.lastX = e.clientX;
      freeLookRef.current.lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!freeLookRef.current.dragging) return;
      const dx = e.clientX - freeLookRef.current.lastX;
      const dy = e.clientY - freeLookRef.current.lastY;
      freeLookRef.current.lastX = e.clientX;
      freeLookRef.current.lastY = e.clientY;
      freeLookRef.current.targetYaw = THREE.MathUtils.clamp(
        freeLookRef.current.targetYaw - dx * 0.0045,
        -Math.PI * 0.9,
        Math.PI * 0.9
      );
      freeLookRef.current.targetPitch = THREE.MathUtils.clamp(
        freeLookRef.current.targetPitch - dy * 0.0035,
        -0.55,
        0.55
      );
    };
    const onPointerUp = () => {
      freeLookRef.current.dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      freeLookRef.current.zoom = THREE.MathUtils.clamp(
        freeLookRef.current.zoom + e.deltaY * 0.0008,
        0.45,
        2.2
      );
    };
    const onDblClick = () => {
      freeLookRef.current.targetYaw = 0;
      freeLookRef.current.targetPitch = 0;
      freeLookRef.current.zoom = 1.0;
    };
    const onCoachWalkKey = (e: KeyboardEvent) => {
      if (cameraModeRef.current !== 'COACH_INTERIOR') return;
      if (e.key.toLowerCase() === 'w' || e.key === 'ArrowUp') {
        freeLookRef.current.coachWalkZ = THREE.MathUtils.clamp(
          freeLookRef.current.coachWalkZ - 0.9,
          -9.0,
          9.0
        );
      } else if (e.key.toLowerCase() === 's' || e.key === 'ArrowDown') {
        freeLookRef.current.coachWalkZ = THREE.MathUtils.clamp(
          freeLookRef.current.coachWalkZ + 0.9,
          -9.0,
          9.0
        );
      }
    };

    canvasEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvasEl.addEventListener('wheel', onWheel, { passive: true });
    canvasEl.addEventListener('dblclick', onDblClick);
    window.addEventListener('keydown', onCoachWalkKey);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      62,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.15,
      950
    );

    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x3f2e21, 0.75);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    sunLight.position.set(45, 70, 35);
    if (renderer.shadowMap.enabled) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 5;
      sunLight.shadow.camera.far = 160;
      const d = 44;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.02;
    }
    scene.add(sunLight);

    // Thunderstorm lightning flash fill
    const lightningLight = new THREE.PointLight(0xdbeafe, 0, 450);
    lightningLight.position.set(30, 85, -120);
    scene.add(lightningLight);

    const skyColor = new THREE.Color(0x87b5e5);
    const fog = new THREE.FogExp2(0x87b5e5, 0.0024);
    scene.background = skyColor;
    scene.fog = fog;

    const terrainColor =
      route.terrain === 'WESTERN_GHATS'
        ? 0x284229
        : route.terrain === 'ARAVALLI_PLAINS'
        ? 0x6e5a3a
        : route.terrain === 'COASTAL_RIVER'
        ? 0x37543a
        : 0x3f4e32;
    const groundMat = new THREE.MeshStandardMaterial({
      color: terrainColor,
      roughness: 0.94,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    scene.add(ground);

    // Three Broad-Gauge Tracks: Down Main (X = 0), Up Main (X = 5.4), Down Loop (X = 10.8)
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const ballastTex = createBallastTexture();
    ballastTex.anisotropy = maxAniso;
    const ballastMat = new THREE.MeshStandardMaterial({
      map: ballastTex,
      roughness: 0.92,
      metalness: 0.05,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.25,
      metalness: 0.88,
    });

    const trackLength = 1050;
    for (const trackX of [0, 5.4, 10.8]) {
      const ballast = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.18, trackLength), ballastMat);
      ballast.position.set(trackX, 0.04, -180);
      ballast.receiveShadow = true;
      scene.add(ballast);

      for (const rx of [-0.84, 0.84]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, trackLength), railMat);
        rail.position.set(trackX + rx, 0.24, -180);
        scene.add(rail);
      }
    }

    const sleeperCount = 300;
    const sleeperGeo = new THREE.BoxGeometry(2.55, 0.12, 0.26);
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
    const sleeperInstanced = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount * 3);
    sleeperInstanced.frustumCulled = false;
    scene.add(sleeperInstanced);

    const oheSpacing = 48;
    const oheCount = 16;
    const oheGroup = new THREE.Group();
    const oheMastMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.7 });
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });

    if (route.electrified) {
      for (const tx of [0, 5.4, 10.8]) {
        const contactWire = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, trackLength), wireMat);
        contactWire.position.set(tx, 5.55, -180);
        scene.add(contactWire);
        const catenaryWire = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, trackLength), wireMat);
        catenaryWire.position.set(tx, 6.25, -180);
        scene.add(catenaryWire);
      }
    }

    const oheMasts: THREE.Group[] = [];
    for (let i = 0; i < oheCount; i++) {
      const portal = new THREE.Group();
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 7.1, 0.22), oheMastMat);
      postL.position.set(-2.6, 3.55, 0);
      portal.add(postL);
      const postR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 7.1, 0.22), oheMastMat);
      postR.position.set(13.2, 3.55, 0);
      portal.add(postR);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.2, 0.2), oheMastMat);
      beam.position.set(5.3, 6.6, 0);
      portal.add(beam);
      portal.position.z = 120 - i * oheSpacing;
      oheMasts.push(portal);
      oheGroup.add(portal);
    }
    if (route.electrified) scene.add(oheGroup);

    // Scenery: Trees + Rural Village Houses / Railway Colony Quarters + Moving Clouds
    const treeCount = 150;
    const trunkGeo = new THREE.CylinderGeometry(0.25, 0.4, 3.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.9 });
    const canopyGeo = new THREE.DodecahedronGeometry(2.3, 1);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x2f5a28, roughness: 0.85 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
    trunkInst.frustumCulled = false;
    canopyInst.frustumCulled = false;
    scene.add(trunkInst);
    scene.add(canopyInst);

    const treeSeeds = Array.from({ length: treeCount }, (_, idx) => {
      const side = idx % 2 === 0 ? -1 : 1;
      const dist = side === -1 ? -(13 + Math.random() * 54) : 19 + Math.random() * 54;
      return {
        x: dist,
        zBase: 140 - idx * 5.2,
        scale: 0.75 + Math.random() * 0.65,
      };
    });

    const houseCount = 26;
    const houseGeo = new THREE.BoxGeometry(5.5, 3.8, 5.2);
    const houseMat = new THREE.MeshStandardMaterial({ color: 0xe2d4b7, roughness: 0.85 });
    const houseInst = new THREE.InstancedMesh(houseGeo, houseMat, houseCount);
    houseInst.frustumCulled = false;
    scene.add(houseInst);
    const houseSeeds = Array.from({ length: houseCount }, (_, i) => ({
      x: i % 2 === 0 ? -(28 + (i % 4) * 10) : 28 + (i % 4) * 10,
      zBase: 120 - i * 32,
      scaleY: 0.8 + (i % 3) * 0.55,
    }));

    const cloudCount = 24;
    const cloudGeo = new THREE.DodecahedronGeometry(8, 1);
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95 });
    const cloudInst = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
    cloudInst.frustumCulled = false;
    scene.add(cloudInst);
    const cloudSeeds = Array.from({ length: cloudCount }, (_, i) => ({
      x: (i % 2 === 0 ? -1 : 1) * (35 + (i % 5) * 28),
      y: 55 + (i % 4) * 12,
      zBase: 180 - i * 35,
      scaleX: 1.5 + (i % 3) * 0.7,
    }));

    // 4-Aspect Signal Gantry
    const signalGantry = buildIndianSignal();
    signalGantry.group.position.set(-2.2, 0, -140);
    scene.add(signalGantry.group);

    // Living Station Complex (FOB, Tea Stall, Coolies, Walking Passengers, LED Train Board)
    const {
      stationGroup,
      platformMat,
      boardMat,
      displayMat,
      walkerGroups,
    } = buildStationComplex(
      route.stations[0].name,
      route.stations[0].hindiName,
      route.stations[0].code
    );
    let lastBoardCode = route.stations[0].code;
    scene.add(stationGroup);

    // Level Crossing Gate Assembly
    const levelCrossing = buildLevelCrossing();
    levelCrossing.visible = false;
    scene.add(levelCrossing);

    // Tunnel Portal Assembly
    const tunnelGroup = new THREE.Group();
    const tunnelWallMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.92 });
    const tunnelWallL = new THREE.Mesh(new THREE.BoxGeometry(2.5, 8.5, 90), tunnelWallMat);
    tunnelWallL.position.set(-4.2, 4.2, 0);
    tunnelGroup.add(tunnelWallL);
    const tunnelWallR = new THREE.Mesh(new THREE.BoxGeometry(2.5, 8.5, 90), tunnelWallMat);
    tunnelWallR.position.set(14.8, 4.2, 0);
    tunnelGroup.add(tunnelWallR);
    const tunnelRoof = new THREE.Mesh(new THREE.BoxGeometry(21.5, 1.8, 90), tunnelWallMat);
    tunnelRoof.position.set(5.3, 8.6, 0);
    tunnelGroup.add(tunnelRoof);
    tunnelGroup.visible = false;
    scene.add(tunnelGroup);

    // River Bridge
    const bridgeGroup = new THREE.Group();
    const trussMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.75 });
    const waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 120),
      new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.15, metalness: 0.65 })
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(0, 0.02, 0);
    bridgeGroup.add(waterMesh);
    for (let bz = -48; bz <= 48; bz += 16) {
      for (const bx of [-2.4, 13.0]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5.2, 0.35), trussMat);
        beam.position.set(bx, 2.6, bz);
        bridgeGroup.add(beam);
      }
      const topCross = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.35, 0.35), trussMat);
      topCross.position.set(5.3, 5.2, bz);
      bridgeGroup.add(topCross);
    }
    bridgeGroup.visible = false;
    scene.add(bridgeGroup);

    // Player Train Consist
    const playerTrainGroup = new THREE.Group();
    const builtLoco = buildLocomotiveModel(loco, maxAniso);
    playerTrainGroup.add(builtLoco.group);

    const allWheels: THREE.Mesh[] = [...builtLoco.wheels];
    const allDoorMeshes: THREE.Mesh[] = [];
    let tailLampMat: THREE.MeshStandardMaterial | undefined;
    let currentZOffset = loco.lengthMeters / 2 + 0.5;
    const renderCoaches = composition.slice(0, 8);
    let firstCoachZ = currentZOffset + 11.75;
    let lastCoachZ = currentZOffset;

    renderCoaches.forEach((cat, idx) => {
      const isFirst = idx === 0;
      const isLast = idx === renderCoaches.length - 1;
      const builtCoach = buildCoachModel(cat, isFirst, isLast, maxAniso);
      const coachHalf = cat === 'BOXN_COAL' ? 5.5 : 11.75;
      currentZOffset += coachHalf;
      builtCoach.group.position.z = currentZOffset;
      if (isFirst) firstCoachZ = currentZOffset;
      lastCoachZ = currentZOffset;
      currentZOffset += coachHalf + 0.45;
      playerTrainGroup.add(builtCoach.group);
      allWheels.push(...builtCoach.wheels);
      allDoorMeshes.push(...builtCoach.doorMeshes);
      if (builtCoach.tailLampMat) tailLampMat = builtCoach.tailLampMat;
    });
    scene.add(playerTrainGroup);

    // Pool of 4 Live AI Train Consists
    const aiPoolSpecs = [
      { loco: getLocoById('WAG-12B'), coach: 'BOXN_COAL' as CoachCategory },
      { loco: getLocoById('VB-TRAIN18'), coach: 'VB_CC' as CoachCategory },
      { loco: getLocoById('WAP-7'), coach: 'LHB_AC3' as CoachCategory },
      { loco: getLocoById('MEMU-3P'), coach: 'MEMU_COACH' as CoachCategory },
    ];
    const aiPoolGroups = aiPoolSpecs.map((spec) => {
      const grp = new THREE.Group();
      const lModel = buildLocomotiveModel(spec.loco, maxAniso);
      grp.add(lModel.group);
      for (let c = 0; c < 4; c++) {
        const cModel = buildCoachModel(spec.coach, false, c === 3, maxAniso);
        const stepLen = spec.coach === 'BOXN_COAL' ? 11.4 : 24.0;
        cModel.group.position.z = spec.loco.lengthMeters / 2 + stepLen * 0.5 + c * stepLen;
        grp.add(cModel.group);
      }
      grp.visible = false;
      scene.add(grp);
      return grp;
    });

    // Rain Particle Rig
    const rainCount = 950;
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPositions[i * 3] = (Math.random() - 0.5) * 48;
      rainPositions[i * 3 + 1] = Math.random() * 22;
      rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.14, transparent: true, opacity: 0.65 });
    const rainPoints = new THREE.Points(rainGeo, rainMat);
    rainPoints.visible = false;
    scene.add(rainPoints);

    const dummy = new THREE.Object3D();
    const clock = new THREE.Clock();
    let frameId = 0;
    let wiperPhase = 0;
    let cabHudTick = 0;
    let lightningTimer = 0;

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    camera.position.set(0.58, 3.04, -loco.lengthMeters / 2 + 1.48);
    camera.lookAt(0.2, 2.68, -loco.lengthMeters / 2 - 42);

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

    function updateEnvironment(tod: TimeOfDay, wx: WeatherMode, dt: number) {
      const isRaining = wx === 'MONSOON' || wx === 'LIGHT_RAIN' || wx === 'THUNDERSTORM';
      if (tod === 'DAWN') {
        skyColor.setHex(0xd99b78);
        sunLight.color.setHex(0xffb580);
        sunLight.intensity = 1.25;
        sunLight.position.set(60, 18, -40);
        hemiLight.intensity = 0.6;
      } else if (tod === 'MORNING') {
        skyColor.setHex(0x93c5fd);
        sunLight.color.setHex(0xfff7ed);
        sunLight.intensity = 1.65;
        sunLight.position.set(55, 42, -25);
        hemiLight.intensity = 0.78;
      } else if (tod === 'GOLDEN') {
        skyColor.setHex(0xd98245);
        sunLight.color.setHex(0xffa45b);
        sunLight.intensity = 1.65;
        sunLight.position.set(-55, 22, -30);
        hemiLight.intensity = 0.65;
      } else if (tod === 'NIGHT' || tod === 'MIDNIGHT') {
        skyColor.setHex(tod === 'MIDNIGHT' ? 0x03060c : 0x070b14);
        sunLight.color.setHex(0x3b5998);
        sunLight.intensity = tod === 'MIDNIGHT' ? 0.14 : 0.24;
        sunLight.position.set(20, 50, 20);
        hemiLight.intensity = tod === 'MIDNIGHT' ? 0.16 : 0.25;
      } else {
        skyColor.setHex(isRaining ? 0x5d6d7e : wx === 'SUMMER_HEAT' ? 0xe0c89a : 0x7cb3e8);
        sunLight.color.setHex(isRaining ? 0xd0d7de : 0xfff5e0);
        sunLight.intensity = isRaining ? 0.92 : wx === 'SUMMER_HEAT' ? 2.15 : 1.85;
        sunLight.position.set(45, 70, 35);
        hemiLight.intensity = isRaining ? 0.72 : 0.8;
      }

      // Wet reflective track/platform materials during rain
      platformMat.roughness = isRaining ? 0.18 : 0.85;
      platformMat.metalness = isRaining ? 0.38 : 0.08;
      railMat.roughness = isRaining ? 0.1 : 0.25;

      // Thunderstorm lightning flashes
      if (wx === 'THUNDERSTORM') {
        lightningTimer -= dt;
        if (lightningTimer <= 0) {
          lightningLight.intensity = 12;
          lightningTimer = 3.5 + Math.random() * 5.0;
        } else {
          lightningLight.intensity = THREE.MathUtils.damp(lightningLight.intensity, 0, 14, dt);
        }
      } else {
        lightningLight.intensity = 0;
      }

      if (wx === 'FOG') {
        skyColor.lerp(new THREE.Color(0xb8c2cc), 0.72);
        fog.density = 0.0145;
      } else if (wx === 'MIST') {
        skyColor.lerp(new THREE.Color(0xcbd5e1), 0.45);
        fog.density = 0.0085;
      } else if (wx === 'MONSOON' || wx === 'THUNDERSTORM') {
        fog.density = 0.0058;
      } else if (wx === 'LIGHT_RAIN') {
        fog.density = 0.0038;
      } else {
        fog.density = tod === 'NIGHT' || tod === 'MIDNIGHT' ? 0.004 : 0.0022;
      }
      fog.color.copy(skyColor);
      scene.background = skyColor;
    }

    function tick() {
      const dt = Math.min(clock.getDelta(), 0.08);
      stepCallbackRef.current(dt);

      const phys = physicsRef.current;
      const curRoute = routeRef.current;
      const curLoco = locoSpecRef.current;
      const tod = timeOfDayRef.current;
      const wx = weatherRef.current;
      const camMode = cameraModeRef.current;
      const fl = freeLookRef.current;

      fl.yaw = THREE.MathUtils.damp(fl.yaw, fl.targetYaw, 10, dt);
      fl.pitch = THREE.MathUtils.damp(fl.pitch, fl.targetPitch, 10, dt);

      updateEnvironment(tod, wx, dt);

      const totalMetersTravelled = phys.distanceKm * 1000;
      ballastTex.offset.y = -(totalMetersTravelled * 0.09) % 1;

      const sleeperSpacing = 0.65;
      const sleeperMod = totalMetersTravelled % sleeperSpacing;
      let idx = 0;
      for (const tx of [0, 5.4, 10.8]) {
        for (let i = 0; i < sleeperCount; i++) {
          dummy.position.set(tx, 0.14, 110 - i * sleeperSpacing + sleeperMod);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          sleeperInstanced.setMatrixAt(idx++, dummy.matrix);
        }
      }
      sleeperInstanced.instanceMatrix.needsUpdate = true;

      const oheMod = totalMetersTravelled % oheSpacing;
      for (let i = 0; i < oheCount; i++) {
        oheMasts[i].position.z = 120 - i * oheSpacing + oheMod;
      }

      const treeSpan = treeCount * 5.2;
      for (let i = 0; i < treeCount; i++) {
        const t = treeSeeds[i];
        let z = (t.zBase + totalMetersTravelled) % treeSpan;
        if (z > 140) z -= treeSpan;
        if (z < -treeSpan + 140) z += treeSpan;
        dummy.position.set(t.x, 1.5 * t.scale, z);
        dummy.scale.set(t.scale, t.scale, t.scale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(t.x, 3.8 * t.scale, z);
        dummy.scale.set(t.scale, t.scale * 0.9, t.scale);
        dummy.updateMatrix();
        canopyInst.setMatrixAt(i, dummy.matrix);
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      canopyInst.instanceMatrix.needsUpdate = true;

      // Rural village & railway colony buildings scrolling past
      const houseSpan = houseCount * 32;
      for (let i = 0; i < houseCount; i++) {
        const h = houseSeeds[i];
        let z = (h.zBase + totalMetersTravelled) % houseSpan;
        if (z > 140) z -= houseSpan;
        if (z < -houseSpan + 140) z += houseSpan;
        dummy.position.set(h.x, 1.9 * h.scaleY, z);
        dummy.scale.set(1, h.scaleY, 1);
        dummy.updateMatrix();
        houseInst.setMatrixAt(i, dummy.matrix);
      }
      houseInst.instanceMatrix.needsUpdate = true;

      // Moving 3D Cloud Layer
      const cloudSpan = cloudCount * 35;
      for (let i = 0; i < cloudCount; i++) {
        const c = cloudSeeds[i];
        let z = (c.zBase + totalMetersTravelled * 0.2 + clock.elapsedTime * 2.2) % cloudSpan;
        if (z > 200) z -= cloudSpan;
        if (z < -cloudSpan + 200) z += cloudSpan;
        dummy.position.set(c.x, c.y, z);
        dummy.scale.set(c.scaleX, 0.55, 1.2);
        dummy.updateMatrix();
        cloudInst.setMatrixAt(i, dummy.matrix);
      }
      cloudInst.instanceMatrix.needsUpdate = true;

      // Sync AI Trains
      const nearbyAi = worldTrainsRef.current
        .filter(
          (t) =>
            t.trainNumber !== playerTrainNumRef.current &&
            Math.abs(t.distanceKm - phys.distanceKm) < 1.2
        )
        .sort(
          (a, b) =>
            Math.abs(a.distanceKm - phys.distanceKm) - Math.abs(b.distanceKm - phys.distanceKm)
        )
        .slice(0, 4);

      for (let i = 0; i < aiPoolGroups.length; i++) {
        const grp = aiPoolGroups[i];
        const ai = nearbyAi[i];
        if (!ai) {
          grp.visible = false;
          continue;
        }
        grp.visible = true;
        const relZ = -(ai.distanceKm - phys.distanceKm) * 1000;
        const trackX =
          ai.lane === 'UP_MAIN' || ai.lane === 'UP_LOOP'
            ? 5.4
            : ai.lane === 'DOWN_LOOP'
            ? 10.8
            : 0;
        grp.position.set(trackX, 0, relZ);
        grp.rotation.y = ai.direction === 'UP' ? Math.PI : 0;
      }

      const sigDist = Math.min(340, Math.max(8, phys.nextSignalDistanceM));
      signalGantry.group.position.z = -curLoco.lengthMeters / 2 - sigDist;
      applySignalAspectToGantry(signalGantry, phys.nextSignalAspect);

      // Station Complex & Animated Platform Life
      let nearestStation = curRoute.stations[0];
      let bestDistM = Infinity;
      for (const st of curRoute.stations) {
        const diffM = (st.km - phys.distanceKm) * 1000;
        if (Math.abs(diffM) < Math.abs(bestDistM)) {
          bestDistM = diffM;
          nearestStation = st;
        }
      }
      if (Math.abs(bestDistM) < 420) {
        stationGroup.visible = true;
        stationGroup.position.z = -bestDistM;
        if (lastBoardCode !== nearestStation.code) {
          lastBoardCode = nearestStation.code;
          boardMat.map?.dispose();
          boardMat.map = createStationBoardTexture(
            nearestStation.name,
            nearestStation.hindiName,
            nearestStation.code
          );
          boardMat.needsUpdate = true;

          displayMat.map?.dispose();
          displayMat.map = createPlatformDisplayTexture(
            playerTrainNumRef.current,
            playerTrainNameRef.current,
            'PF-3'
          );
          displayMat.needsUpdate = true;
        }

        // Animate passengers walking along platform
        for (const w of walkerGroups) {
          const offset = Math.sin(clock.elapsedTime * w.speed + w.baseZ) * 4.5 * w.dir;
          w.mesh.position.z = w.baseZ + offset;
        }
      } else {
        stationGroup.visible = false;
      }

      // Level Crossing, Bridge & Tunnel features
      const nearLc = curRoute.features.find(
        (f) => f.type === 'LEVEL_CROSSING' && Math.abs(f.kmStart - phys.distanceKm) < 0.4
      );
      levelCrossing.visible = Boolean(nearLc);
      if (nearLc) {
        levelCrossing.position.z = -(nearLc.kmStart - phys.distanceKm) * 1000;
      }

      const onTunnel = curRoute.features.find(
        (f) => f.type === 'TUNNEL' && phys.distanceKm >= f.kmStart - 0.15 && phys.distanceKm <= f.kmEnd + 0.15
      );
      tunnelGroup.visible = Boolean(onTunnel);
      if (onTunnel) {
        tunnelGroup.position.z = -(totalMetersTravelled % 40) + 20;
      }

      const onBridge = curRoute.features.find(
        (f) => f.type === 'BRIDGE' && phys.distanceKm >= f.kmStart - 0.3 && phys.distanceKm <= f.kmEnd + 0.3
      );
      bridgeGroup.visible = Boolean(onBridge);
      if (onBridge) {
        bridgeGroup.position.z = -(totalMetersTravelled % 90) + 45;
      }

      const wheelRot = (phys.speedMs * dt) / 0.52;
      for (const w of allWheels) {
        w.rotation.x -= wheelRot;
      }

      // Sliding coach doors animation
      const doorShift = phys.doorsOpen ? 0.85 : 0;
      for (const door of allDoorMeshes) {
        const targetZ = (door.userData.baseZ as number) + doorShift;
        door.position.z = THREE.MathUtils.damp(door.position.z, targetZ, 7, dt);
      }

      const targetPantoY = phys.pantographUp ? 3.9 : 3.25;
      builtLoco.pantographGroup.position.y = THREE.MathUtils.damp(
        builtLoco.pantographGroup.position.y,
        targetPantoY,
        6,
        dt
      );

      const hlIntensity =
        phys.headlightMode === 'BRIGHT'
          ? tod === 'NIGHT' || tod === 'MIDNIGHT'
            ? 38
            : 10
          : phys.headlightMode === 'DIM'
          ? 14
          : 0;
      builtLoco.headlightBeam.intensity = hlIntensity;
      builtLoco.headlightBulbs.emissiveIntensity =
        phys.headlightMode === 'BRIGHT' ? 3.5 : phys.headlightMode === 'DIM' ? 1.4 : 0.05;

      if (tailLampMat) {
        tailLampMat.emissiveIntensity = Math.sin(clock.elapsedTime * 5) > 0 ? 3.2 : 0.2;
      }

      // Animated 3D Cab Levers
      builtLoco.throttleLever.rotation.x = THREE.MathUtils.damp(
        builtLoco.throttleLever.rotation.x,
        -phys.throttleNotch * 0.055,
        10,
        dt
      );
      builtLoco.brakeLever.rotation.x = THREE.MathUtils.damp(
        builtLoco.brakeLever.rotation.x,
        phys.a9Brake * 0.55,
        10,
        dt
      );
      builtLoco.sa9Lever.rotation.x = THREE.MathUtils.damp(
        builtLoco.sa9Lever.rotation.x,
        phys.sa9Brake * 0.55,
        10,
        dt
      );
      builtLoco.reverserLever.rotation.x = THREE.MathUtils.damp(
        builtLoco.reverserLever.rotation.x,
        -phys.reverser * 0.35,
        10,
        dt
      );

      if (phys.wiperActive) {
        wiperPhase += dt * 4.5;
        const swing = Math.sin(wiperPhase) * 0.65;
        builtLoco.wiperLeft.rotation.z = swing;
        builtLoco.wiperRight.rotation.z = swing;
      } else {
        builtLoco.wiperLeft.rotation.z = THREE.MathUtils.damp(builtLoco.wiperLeft.rotation.z, 0.25, 8, dt);
        builtLoco.wiperRight.rotation.z = THREE.MathUtils.damp(builtLoco.wiperRight.rotation.z, 0.25, 8, dt);
      }

      const isRaining = wx === 'MONSOON' || wx === 'LIGHT_RAIN' || wx === 'THUNDERSTORM';
      const showCab = camMode === 'CAB' || camMode === 'ALP_SEAT';
      builtLoco.cabDeskGroup.visible = showCab;
      builtLoco.rainGlassMesh.visible = showCab && isRaining && !phys.wiperActive;
      if (builtLoco.rainGlassMesh.visible) {
        builtLoco.rainGlassTex.offset.y = (clock.elapsedTime * 0.45) % 1;
      }

      cabHudTick += dt;
      if (showCab && cabHudTick > 0.16) {
        cabHudTick = 0;
        const ctx = builtLoco.cabScreenCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#070B12';
          ctx.fillRect(0, 0, 512, 192);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 4;
          ctx.strokeRect(4, 4, 504, 184);

          ctx.fillStyle = '#F59E0B';
          ctx.font = 'bold 24px monospace';
          ctx.fillText(`KAVACH · ${curLoco.id}`, 24, 38);

          ctx.fillStyle = '#F8FAFC';
          ctx.font = 'bold 64px monospace';
          ctx.fillText(`${Math.round(phys.speedKmh)}`, 26, 118);
          ctx.font = '22px monospace';
          ctx.fillStyle = '#94A3B8';
          ctx.fillText(`KM/H  (LIM ${phys.permittedSpeedKmh})`, 145, 118);

          ctx.fillStyle = '#38BDF8';
          ctx.font = '20px monospace';
          ctx.fillText(`BP:${phys.bpPressure.toFixed(1)}  BC:${phys.bcPressure.toFixed(1)}  ${phys.tractiveEffortKN}kN`, 24, 162);

          ctx.beginPath();
          ctx.arc(452, 92, 34, 0, Math.PI * 2);
          ctx.fillStyle =
            phys.nextSignalAspect === 'GREEN'
              ? '#10B981'
              : phys.nextSignalAspect === 'RED'
              ? '#EF4444'
              : '#F59E0B';
          ctx.fill();
          builtLoco.cabScreenTex.needsUpdate = true;
        }
      }

      rainPoints.visible = isRaining;
      if (isRaining) {
        const activeRainCount = wx === 'LIGHT_RAIN' ? 350 : rainCount;
        rainGeo.setDrawRange(0, activeRainCount);
        const arr = rainGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < activeRainCount; i++) {
          arr[i * 3 + 1] -= dt * 24;
          arr[i * 3 + 2] += (phys.speedMs + 4) * dt;
          if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 20;
          if (arr[i * 3 + 2] > 45) arr[i * 3 + 2] = -45;
        }
        rainGeo.attributes.position.needsUpdate = true;
      }

      // 11 Camera Perspectives + Smooth Free-Look Drag
      const halfL = curLoco.lengthMeters / 2;
      if (camMode === 'CAB') {
        _camTargetPos.set(0.58, 3.04, -halfL + 1.48);
        _lookOffset.set(
          Math.sin(fl.yaw) * 42,
          Math.sin(fl.pitch) * 28,
          -Math.cos(fl.yaw) * 42
        );
        _camTargetLook.copy(_camTargetPos).add(_lookOffset);
      } else if (camMode === 'ALP_SEAT') {
        _camTargetPos.set(-0.58, 3.04, -halfL + 1.48);
        _lookOffset.set(
          Math.sin(fl.yaw) * 42,
          Math.sin(fl.pitch) * 28,
          -Math.cos(fl.yaw) * 42
        );
        _camTargetLook.copy(_camTargetPos).add(_lookOffset);
      } else if (camMode === 'FRONT_LOCO') {
        _camTargetPos.set(0, 1.48, -halfL - 0.75);
        _camTargetLook.set(Math.sin(fl.yaw) * 20, 1.35 + Math.sin(fl.pitch) * 10, -halfL - 50);
      } else if (camMode === 'REAR_LOCO') {
        _camTargetPos.set(1.85, 2.9, halfL + 1.2);
        _camTargetLook.set(0, 2.2, halfL + 42);
      } else if (camMode === 'CHASE') {
        _camTargetPos.set(7.5 * fl.zoom, 5.8 * fl.zoom, halfL + 18 * fl.zoom);
        _camTargetLook.set(0, 2.2, -halfL - 12);
      } else if (camMode === 'TRACKSIDE') {
        _camTargetPos.set(-10.5, 2.6, -halfL - 16);
        _camTargetLook.set(0, 2.3, 6);
      } else if (camMode === 'COACH_INTERIOR') {
        _camTargetPos.set(0.15, 2.48, firstCoachZ + fl.coachWalkZ);
        _lookOffset.set(
          Math.sin(fl.yaw - 0.25) * 14,
          Math.sin(fl.pitch) * 10,
          -Math.cos(fl.yaw - 0.25) * 14
        );
        _camTargetLook.copy(_camTargetPos).add(_lookOffset);
      } else if (camMode === 'STATION_PLATFORM') {
        const stZ = stationGroup.visible ? stationGroup.position.z : -18;
        _camTargetPos.set(-3.3, 2.5, stZ - 12);
        _camTargetLook.set(0, 2.3, 0);
      } else if (camMode === 'ROOF_INSPECT') {
        _camTargetPos.set(2.2, 5.6, -halfL * 0.15);
        _camTargetLook.set(0, 4.4, -halfL * 0.45);
      } else if (camMode === 'GUARD_VAN') {
        _camTargetPos.set(-1.65, 2.65, lastCoachZ + 2.0);
        _lookOffset.set(
          Math.sin(fl.yaw) * 35,
          Math.sin(fl.pitch) * 20,
          -Math.cos(fl.yaw) * 35
        );
        _camTargetLook.copy(_camTargetPos).add(_lookOffset);
      } else {
        // FREE_CAM orbital around train
        const radius = 26 * fl.zoom;
        const angle = fl.yaw - 0.65;
        const height = THREE.MathUtils.clamp(12 + fl.pitch * 18, 2.5, 32);
        _camTargetPos.set(Math.sin(angle) * radius, height, Math.cos(angle) * radius);
        _camTargetLook.set(0, 2.0, 0);
      }

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, 7, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, 7, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, 7, dt);
      camera.lookAt(_camTargetLook);

      const targetFov =
        camMode === 'CAB' || camMode === 'ALP_SEAT' || camMode === 'FRONT_LOCO'
          ? 60 + Math.min(8, phys.speedKmh * 0.05)
          : 56;
      if (Math.abs(camera.fov - targetFov) > 0.1) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5, dt);
        camera.updateProjectionMatrix();
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    tick();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvasEl.removeEventListener('wheel', onWheel);
      canvasEl.removeEventListener('dblclick', onDblClick);
      window.removeEventListener('keydown', onCoachWalkKey);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      ballastTex.dispose();
      boardMat.map?.dispose();
      displayMat.map?.dispose();
      builtLoco.cabScreenTex.dispose();
      builtLoco.rainGlassTex.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [loco, composition, route, graphicsPreset, physicsRef, worldTrainsRef]);

  return <div ref={mountRef} className="w-full h-full relative select-none overflow-hidden cursor-grab active:cursor-grabbing" />;
};
