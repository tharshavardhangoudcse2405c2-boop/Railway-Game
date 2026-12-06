import * as THREE from 'three';
import { COACHES } from '../data/indianRailwaysData';
import { CoachCategory, LocomotiveSpec, SignalAspect } from '../types/railway';

export function createLiveryTexture(
  bgColor: string,
  stripeColor: string,
  title: string,
  subLabel: string,
  isVandeBharat = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.fillStyle = stripeColor;
  ctx.fillRect(0, 148, 1024, 34);

  if (isVandeBharat) {
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(0, 182, 1024, 18);
  } else {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 224, 1024, 32);
  }

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(42, 46, 68, 56);
  ctx.fillRect(914, 46, 68, 56);
  ctx.fillStyle = '#334155';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(220 + i * 98, 64, 52, 42);
  }

  const darkBg =
    bgColor === '#991B1B' ||
    bgColor === '#7F1D1D' ||
    bgColor === '#B91C1C' ||
    bgColor === '#14532D' ||
    bgColor === '#0F766E' ||
    bgColor === '#1E3A8A' ||
    bgColor === '#1D4ED8' ||
    bgColor === '#0284C7' ||
    bgColor === '#0369A1' ||
    bgColor === '#C2410C';
  ctx.fillStyle = darkBg ? '#F8FAFC' : '#111827';
  ctx.font = 'bold 34px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 512, 128);

  ctx.font = 'bold 24px "JetBrains Mono", monospace';
  ctx.fillText(subLabel, 512, 214);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createCoachSideTexture(category: CoachCategory): THREE.CanvasTexture {
  const spec = COACHES[category];
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = spec.primaryColor;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.fillStyle = spec.stripeColor;
  ctx.fillRect(0, 152, 1024, 28);
  ctx.fillRect(0, 24, 1024, 18);

  if (category === 'BOXN_COAL') {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (let x = 30; x < 990; x += 72) {
      ctx.fillRect(x, 20, 12, 210);
    }
    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 28px "JetBrains Mono", monospace';
    ctx.fillText('SCR BOXNHL · COAL', 60, 130);
  } else {
    const windowCount = category === 'LHB_AC1' ? 7 : 9;
    const startX = 110;
    const spacing = 88;
    for (let i = 0; i < windowCount; i++) {
      const wx = startX + i * spacing;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(wx, 56, 66, 62);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, 56, 66, 62);
      ctx.fillStyle = 'rgba(253, 230, 138, 0.16)';
      ctx.fillRect(wx + 4, 60, 58, 54);
    }
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(24, 44, 52, 178);
    ctx.fillRect(948, 44, 52, 178);

    ctx.fillStyle =
      spec.primaryColor === '#F8FAFC' || spec.primaryColor === '#CBD5E1'
        ? '#0F172A'
        : '#F8FAFC';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`INDIAN RAILWAYS · ${spec.code}`, 512, 214);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createStationBoardTexture(
  englishName: string,
  hindiName: string,
  code: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 176);

  ctx.fillStyle = '#111827';
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px "Barlow Condensed", sans-serif';
  ctx.fillText('INDIAN RAILWAYS', 256, 56);

  ctx.font = 'bold 40px "Barlow Condensed", sans-serif';
  ctx.fillText(englishName.toUpperCase(), 256, 114);

  ctx.font = 'bold 24px "JetBrains Mono", monospace';
  ctx.fillText(`STATION CODE: ${code}`, 256, 158);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createPlatformDisplayTexture(
  trainNumber: string,
  trainName: string,
  platform: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090D16';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 120);

  ctx.fillStyle = '#F59E0B';
  ctx.font = 'bold 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${trainNumber}  ${platform}`, 22, 48);

  ctx.fillStyle = '#10B981';
  ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(trainName.slice(0, 32).toUpperCase(), 22, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBallastTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#3B3A36';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const shade = 42 + Math.floor(Math.random() * 48);
    ctx.fillStyle = `rgb(${shade + 4},${shade + 2},${shade - 2})`;
    ctx.fillRect(x, y, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRainWindshieldTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const len = 8 + Math.random() * 18;
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 2, y + len);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export interface BuiltLocomotive {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  pantographGroup: THREE.Group;
  headlightBeam: THREE.SpotLight;
  headlightBulbs: THREE.MeshStandardMaterial;
  cabDeskGroup: THREE.Group;
  throttleLever: THREE.Mesh;
  brakeLever: THREE.Mesh;
  reverserLever: THREE.Mesh;
  sa9Lever: THREE.Mesh;
  wiperLeft: THREE.Group;
  wiperRight: THREE.Group;
  rainGlassMesh: THREE.Mesh;
  rainGlassTex: THREE.CanvasTexture;
  cabScreenMat: THREE.MeshBasicMaterial;
  cabScreenCanvas: HTMLCanvasElement;
  cabScreenTex: THREE.CanvasTexture;
}

export function buildLocomotiveModel(
  spec: LocomotiveSpec,
  maxAnisotropy: number
): BuiltLocomotive {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  const length = spec.lengthMeters;
  const halfL = length / 2;

  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x1e242c,
    roughness: 0.65,
    metalness: 0.72,
  });
  const wheelSteelMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.35,
    metalness: 0.88,
  });
  const cowcatcherMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.5,
    metalness: 0.3,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.roofColor),
    roughness: 0.55,
    metalness: 0.45,
  });

  // 1. Underframe chassis + air brake reservoirs + battery/transformer belly
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.45, length), darkSteelMat);
  chassis.position.set(0, 1.05, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  const bellyTank = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.62, length * 0.38),
    darkSteelMat
  );
  bellyTank.position.set(0, 0.55, 0);
  bellyTank.castShadow = true;
  group.add(bellyTank);

  // Underbody air brake cylinders
  for (const sideX of [-1.25, 1.25]) {
    const airTank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 1.5, 10),
      wheelSteelMat
    );
    airTank.rotation.x = Math.PI / 2;
    airTank.position.set(sideX, 0.72, 1.4);
    group.add(airTank);
  }

  // 2. Front & Rear Cowcatchers, Buffers & CBC Couplers
  for (const dir of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.35, 0.3), cowcatcherMat);
    beam.position.set(0, 0.95, dir * (halfL + 0.08));
    group.add(beam);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.32, 0.45), cowcatcherMat);
    guard.position.set(0, 0.42, dir * (halfL + 0.16));
    group.add(guard);

    const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.25, 0.58), darkSteelMat);
    coupler.position.set(0, 0.92, dir * (halfL + 0.35));
    group.add(coupler);

    for (const bx of [-0.95, 0.95]) {
      const buf = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.42, 12),
        darkSteelMat
      );
      buf.rotation.x = Math.PI / 2;
      buf.position.set(bx, 0.95, dir * (halfL + 0.25));
      group.add(buf);
    }
  }

  // 3. Co-Co / Bo-Bo Bogies & Rotating Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.54, 0.54, 0.16, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const axleGeo = new THREE.CylinderGeometry(0.09, 0.09, 1.85, 10);
  axleGeo.rotateZ(Math.PI / 2);

  const bogieZPositions = spec.isTwinUnit
    ? [-halfL * 0.75, -halfL * 0.3, halfL * 0.3, halfL * 0.75]
    : [-halfL * 0.55, halfL * 0.55];

  for (const bz of bogieZPositions) {
    const bogieFrame = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.38, 4.1), darkSteelMat);
    bogieFrame.position.set(0, 0.62, bz);
    bogieFrame.castShadow = true;
    group.add(bogieFrame);

    const axleOffsets = spec.wheelArrangement.includes('Bo-Bo') ? [-1.25, 1.25] : [-1.45, 0, 1.45];
    for (const az of axleOffsets) {
      const axle = new THREE.Mesh(axleGeo, darkSteelMat);
      axle.position.set(0, 0.54, bz + az);
      group.add(axle);

      for (const wx of [-0.84, 0.84]) {
        const w = new THREE.Mesh(wheelGeo, wheelSteelMat);
        w.position.set(wx, 0.54, bz + az);
        w.castShadow = true;
        group.add(w);
        wheels.push(w);
      }
    }
  }

  // 4. Class-Distinct Locomotive Body Shell
  const sideTex = createLiveryTexture(
    spec.bodyColor,
    spec.stripeColor,
    spec.id === 'VB-TRAIN18' ? 'VANDE BHARAT EXPRESS' : 'INDIAN RAILWAYS',
    `${spec.id} · ${spec.shed.split(' ')[0].toUpperCase()}`,
    spec.id === 'VB-TRAIN18'
  );
  sideTex.anisotropy = maxAnisotropy;

  const sideMat = new THREE.MeshStandardMaterial({
    map: sideTex,
    roughness: 0.32,
    metalness: 0.25,
  });
  const frontMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.bodyColor),
    roughness: 0.3,
    metalness: 0.25,
  });

  const isHoodDiesel =
    spec.id === 'WDM-2' ||
    spec.id === 'WDM-3A' ||
    spec.id === 'WDP-4' ||
    spec.id === 'WDP-4D' ||
    spec.id === 'WDG-4' ||
    spec.id === 'WDG-4G';

  if (spec.isTwinUnit) {
    // WAG-12B articulated twin-unit body with center gangway bellows
    const unitLen = length * 0.47;
    for (const dir of [-1, 1]) {
      const unitBody = new THREE.Mesh(
        new THREE.BoxGeometry(3.04, 2.65, unitLen),
        [sideMat, sideMat, roofMat, darkSteelMat, frontMat, frontMat]
      );
      unitBody.position.set(0, 2.55, dir * (unitLen * 0.52));
      unitBody.castShadow = true;
      unitBody.receiveShadow = true;
      group.add(unitBody);
    }
    const bellows = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 1.3), darkSteelMat);
    bellows.position.set(0, 2.5, 0);
    group.add(bellows);
  } else if (isHoodDiesel) {
    // Authentic Indian Diesel Hood Locomotive (Cab + narrower Long Hood + Side Walkways)
    const cabBody = new THREE.Mesh(
      new THREE.BoxGeometry(3.02, 2.68, 4.2),
      [sideMat, sideMat, roofMat, darkSteelMat, frontMat, frontMat]
    );
    cabBody.position.set(0, 2.56, -halfL + 2.5);
    cabBody.castShadow = true;
    group.add(cabBody);

    const longHood = new THREE.Mesh(
      new THREE.BoxGeometry(1.95, 2.38, length - 5.2),
      [sideMat, sideMat, roofMat, darkSteelMat, frontMat, frontMat]
    );
    longHood.position.set(0, 2.42, 2.0);
    longHood.castShadow = true;
    group.add(longHood);

    // Walkway handrails along the diesel hood
    for (const rx of [-1.42, 1.42]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, length - 5.2), wheelSteelMat);
      rail.position.set(rx, 2.05, 2.0);
      group.add(rail);
    }
  } else {
    const bodyHeight = 2.65;
    const bodyMesh = new THREE.Mesh(
      new THREE.BoxGeometry(3.04, bodyHeight, length - 0.6),
      [sideMat, sideMat, roofMat, darkSteelMat, frontMat, frontMat]
    );
    bodyMesh.position.set(0, 2.55, 0);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);
  }

  // Aerodynamic nose cone for Vande Bharat / WAP-5
  if (spec.id === 'VB-TRAIN18' || spec.id === 'WAP-5') {
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.52, 2.3, 6), frontMat);
    nose.rotation.x = Math.PI / 2;
    nose.scale.set(1.25, 1, 0.72);
    nose.position.set(0, 2.15, -halfL + 0.12);
    nose.castShadow = true;
    group.add(nose);
  }

  // Front stripe band + Red/White Marker Lights
  const noseBand = new THREE.Mesh(
    new THREE.BoxGeometry(3.08, 0.34, 0.45),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.stripeColor), roughness: 0.35 })
  );
  noseBand.position.set(0, 1.95, -halfL + 0.22);
  group.add(noseBand);

  const markerMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 1.4,
  });
  for (const mx of [-1.05, 1.05]) {
    const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 10), markerMat);
    marker.rotation.x = Math.PI / 2;
    marker.position.set(mx, 1.55, -halfL + 0.2);
    group.add(marker);
  }

  // Dual Cab Windshields + Rain Glass Overlay
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.35,
  });
  for (const wx of [-0.72, 0.72]) {
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.88, 0.06), glassMat);
    windshield.position.set(wx, 2.95, -halfL + 0.28);
    group.add(windshield);
  }

  const rainGlassTex = createRainWindshieldTexture();
  const rainGlassMat = new THREE.MeshBasicMaterial({
    map: rainGlassTex,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });
  const rainGlassMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.85), rainGlassMat);
  rainGlassMesh.position.set(0, 2.95, -halfL + 0.34);
  rainGlassMesh.visible = false;
  group.add(rainGlassMesh);

  // 5. Headlights + Roof Dual-Tone Horns + SpotLight beam
  const headlightBulbs = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff3c4,
    emissiveIntensity: 1.5,
  });
  const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 0.18), darkSteelMat);
  hlHousing.position.set(0, 3.62, -halfL + 0.28);
  group.add(hlHousing);

  for (const lx of [-0.24, 0.24]) {
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 12), headlightBulbs);
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(lx, 3.62, -halfL + 0.22);
    group.add(bulb);
  }

  // Dual roof air horns
  for (const hx of [-0.35, 0.35]) {
    const hornCone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 10), wheelSteelMat);
    hornCone.rotation.x = -Math.PI / 2;
    hornCone.position.set(hx, 3.98, -halfL + 1.5);
    group.add(hornCone);
  }

  const headlightBeam = new THREE.SpotLight(0xfff4d2, 0, 180, Math.PI / 6, 0.45, 1.2);
  headlightBeam.position.set(0, 3.55, -halfL);
  headlightBeam.target.position.set(0, 0.5, -halfL - 70);
  group.add(headlightBeam);
  group.add(headlightBeam.target);

  // 6. Articulated Roof Pantograph or Diesel Exhaust
  const pantographGroup = new THREE.Group();
  pantographGroup.position.set(0, 3.9, -halfL * 0.45);
  if (spec.driveType !== 'DIESEL') {
    const baseInsulator = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 1.2), cowcatcherMat);
    pantographGroup.add(baseInsulator);

    const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.08), cowcatcherMat);
    lowerArm.position.set(0, 0.45, 0.25);
    lowerArm.rotation.x = -0.55;
    pantographGroup.add(lowerArm);

    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.05, 0.07), cowcatcherMat);
    upperArm.position.set(0, 1.15, 0.2);
    upperArm.rotation.x = 0.55;
    pantographGroup.add(upperArm);

    const collectorBow = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.26), wheelSteelMat);
    collectorBow.position.set(0, 1.62, 0);
    pantographGroup.add(collectorBow);
  } else {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.45, 12), darkSteelMat);
    stack.position.set(0, 0.18, 2.0);
    pantographGroup.add(stack);
  }
  group.add(pantographGroup);

  // 7. Interactive 3D Cab Interior (Driver & ALP Desks, Seats, Levers, Gauges, Kavach Display)
  const cabDeskGroup = new THREE.Group();
  cabDeskGroup.position.set(0, 2.22, -halfL + 1.02);

  const deskBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.75, 0.62, 0.92),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.3 })
  );
  cabDeskGroup.add(deskBody);

  // Cab ceiling canopy & side frames for immersion during free-look
  const cabCeiling = new THREE.Mesh(
    new THREE.BoxGeometry(2.85, 0.12, 2.1),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
  );
  cabCeiling.position.set(0, 1.48, 0.45);
  cabDeskGroup.add(cabCeiling);

  // Driver Seat (Right) & Assistant Driver Seat (Left)
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.75 });
  for (const sx of [-0.62, 0.62]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.52), seatMat);
    cushion.position.set(sx, -0.05, 0.92);
    cabDeskGroup.add(cushion);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.72, 0.12), seatMat);
    backrest.position.set(sx, 0.32, 1.15);
    cabDeskGroup.add(backrest);
  }

  // Cab digital Kavach / Speedo / Gauges Canvas
  const cabScreenCanvas = document.createElement('canvas');
  cabScreenCanvas.width = 512;
  cabScreenCanvas.height = 192;
  const cabScreenTex = new THREE.CanvasTexture(cabScreenCanvas);
  cabScreenTex.colorSpace = THREE.SRGBColorSpace;
  const cabScreenMat = new THREE.MeshBasicMaterial({ map: cabScreenTex });
  const cabScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.34), cabScreenMat);
  cabScreen.position.set(0.32, 0.38, -0.22);
  cabScreen.rotation.x = -Math.PI / 5;
  cabDeskGroup.add(cabScreen);

  // ALP Repeat Monitor on Left Stand
  const alpScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.25), cabScreenMat);
  alpScreen.position.set(-0.62, 0.37, -0.22);
  alpScreen.rotation.x = -Math.PI / 5;
  cabDeskGroup.add(alpScreen);

  // 3D Throttle / Master Controller Lever
  const throttleLever = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.3, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 })
  );
  throttleLever.position.set(0.02, 0.36, 0.05);
  cabDeskGroup.add(throttleLever);

  // 3D Reverser Handle
  const reverserLever = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.2, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 })
  );
  reverserLever.position.set(-0.18, 0.34, 0.1);
  cabDeskGroup.add(reverserLever);

  // 3D A9 Train Brake Lever
  const brakeLever = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.28, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 })
  );
  brakeLever.position.set(0.86, 0.36, 0.05);
  cabDeskGroup.add(brakeLever);

  // 3D SA9 Independent Loco Brake Lever
  const sa9Lever = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.22, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.35 })
  );
  sa9Lever.position.set(1.06, 0.34, 0.08);
  cabDeskGroup.add(sa9Lever);

  // Windshield Wipers
  const wiperMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
  const wiperLeft = new THREE.Group();
  wiperLeft.position.set(-0.72, 2.58, -halfL + 0.22);
  const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.68, 0.03), wiperMat);
  bladeL.position.y = 0.34;
  wiperLeft.add(bladeL);
  group.add(wiperLeft);

  const wiperRight = new THREE.Group();
  wiperRight.position.set(0.72, 2.58, -halfL + 0.22);
  const bladeR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.68, 0.03), wiperMat);
  bladeR.position.y = 0.34;
  wiperRight.add(bladeR);
  group.add(wiperRight);

  group.add(cabDeskGroup);

  return {
    group,
    wheels,
    pantographGroup,
    headlightBeam,
    headlightBulbs,
    cabDeskGroup,
    throttleLever,
    brakeLever,
    reverserLever,
    sa9Lever,
    wiperLeft,
    wiperRight,
    rainGlassMesh,
    rainGlassTex,
    cabScreenMat,
    cabScreenCanvas,
    cabScreenTex,
  };
}

export function buildCoachModel(
  category: CoachCategory,
  withInterior: boolean,
  isLastCoach: boolean,
  maxAnisotropy: number
): {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  tailLampMat?: THREE.MeshStandardMaterial;
  doorMeshes: THREE.Mesh[];
} {
  const spec = COACHES[category];
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  const doorMeshes: THREE.Mesh[] = [];
  const length = spec.lengthMeters;
  const halfL = length / 2;

  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.6 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.85 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.35, length), darkSteelMat);
  frame.position.set(0, 1.0, 0);
  frame.castShadow = true;
  group.add(frame);

  // Underbody AC / Battery box
  if (category !== 'BOXN_COAL') {
    const acPod = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.45, 4.2), darkSteelMat);
    acPod.position.set(0, 0.68, 0);
    group.add(acPod);
  }

  // Two Bogies
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.14, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const bz of [-halfL * 0.62, halfL * 0.62]) {
    const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.3, 3.0), darkSteelMat);
    bogie.position.set(0, 0.56, bz);
    group.add(bogie);
    for (const az of [-1.05, 1.05]) {
      for (const wx of [-0.84, 0.84]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, 0.46, bz + az);
        group.add(w);
        wheels.push(w);
      }
    }
  }

  if (category === 'BOXN_COAL') {
    const sideTex = createCoachSideTexture(category);
    sideTex.anisotropy = maxAnisotropy;
    const wagonMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.65, metalness: 0.4 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.85, length - 0.3), wagonMat);
    body.position.set(0, 2.08, 0);
    body.castShadow = true;
    group.add(body);

    const coal = new THREE.Mesh(
      new THREE.BoxGeometry(2.72, 0.35, length - 0.65),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.95 })
    );
    coal.position.set(0, 3.05, 0);
    group.add(coal);
  } else if (withInterior) {
    // Walkable Detailed Coach Interior: aisle, seats, berths, luggage racks, passengers, sliding doors
    const wallMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.primaryColor),
      roughness: 0.4,
      metalness: 0.2,
    });
    const innerCreamMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.7,
    });
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(3.02, 0.2, length - 0.2),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.roofColor), roughness: 0.5 })
    );
    roof.position.set(0, 3.78, 0);
    group.add(roof);

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(2.96, 0.14, length - 0.2),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 })
    );
    floor.position.set(0, 1.24, 0);
    group.add(floor);

    for (const sx of [-1.45, 1.45]) {
      const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, length - 1.6), wallMat);
      lowerWall.position.set(sx, 1.75, 0);
      group.add(lowerWall);
      const upperWall = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, length - 0.2), wallMat);
      upperWall.position.set(sx, 3.45, 0);
      group.add(upperWall);

      // End Sliding/Plug Coach Doors (animated on doorsOpen!)
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 2.05, 0.92),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.4 })
      );
      door.position.set(sx, 2.3, -halfL + 0.72);
      door.userData.baseZ = -halfL + 0.72;
      group.add(door);
      doorMeshes.push(door);

      for (let pz = -halfL + 1.8; pz <= halfL - 1.8; pz += 2.3) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.1, 0.35), innerCreamMat);
        pillar.position.set(sx, 2.7, pz);
        group.add(pillar);
      }
    }

    const seatColor = category.includes('AC') ? 0x1d4ed8 : 0x991b1b;
    const seatMat = new THREE.MeshStandardMaterial({ color: seatColor, roughness: 0.68 });
    const rackMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 });
    const clothingColors = [0xf59e0b, 0xe11d48, 0x0284c7, 0x059669, 0xf8fafc, 0x7c3aed];

    let bayIdx = 0;
    for (let z = -halfL + 2.4; z <= halfL - 2.4; z += 2.35) {
      const lowerSeat = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 0.68), seatMat);
      lowerSeat.position.set(-0.78, 1.72, z);
      group.add(lowerSeat);

      const sideSeat = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 1.5), seatMat);
      sideSeat.position.set(1.02, 1.72, z);
      group.add(sideSeat);

      const upperBerth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.68), seatMat);
      upperBerth.position.set(-0.78, 2.68, z);
      group.add(upperBerth);

      // Luggage Rack
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 1.5), rackMat);
      rack.position.set(1.0, 3.05, z);
      group.add(rack);

      // Seated Passenger inside compartment
      if (bayIdx % 2 === 0) {
        const paxBody = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.18, 0.55, 4, 8),
          new THREE.MeshStandardMaterial({
            color: clothingColors[bayIdx % clothingColors.length],
            roughness: 0.75,
          })
        );
        paxBody.position.set(-0.85, 2.1, z);
        group.add(paxBody);
        const paxHead = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.7 })
        );
        paxHead.position.set(-0.85, 2.55, z);
        group.add(paxHead);
      }
      bayIdx++;
    }

    const cabinLight = new THREE.PointLight(0xfff3d6, 1.9, 20);
    cabinLight.position.set(0, 3.4, 0);
    group.add(cabinLight);
  } else {
    const sideTex = createCoachSideTexture(category);
    sideTex.anisotropy = maxAnisotropy;
    const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.35, metalness: 0.2 });
    const endMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.primaryColor), roughness: 0.4 });
    const roofMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.roofColor), roughness: 0.5 });

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 2.55, length - 0.25),
      [sideMat, sideMat, roofMat, darkSteelMat, endMat, endMat]
    );
    body.position.set(0, 2.48, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
  }

  let tailLampMat: THREE.MeshStandardMaterial | undefined;
  if (isLastCoach) {
    const lvBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.75, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    lvBoard.position.set(0, 2.35, halfL - 0.05);
    group.add(lvBoard);

    tailLampMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 2.0,
    });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), tailLampMat);
    lamp.position.set(0.82, 2.0, halfL - 0.02);
    group.add(lamp);
  }

  return { group, wheels, tailLampMat, doorMeshes };
}

export interface BuiltSignalGantry {
  group: THREE.Group;
  redLight: THREE.MeshStandardMaterial;
  yellowTopLight: THREE.MeshStandardMaterial;
  yellowBotLight: THREE.MeshStandardMaterial;
  greenLight: THREE.MeshStandardMaterial;
  callingOnLight: THREE.MeshStandardMaterial;
}

export function buildIndianSignal(): BuiltSignalGantry {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.6 });
  const whiteBandMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 6.2, 10), poleMat);
  mast.position.set(0, 3.1, 0);
  mast.castShadow = true;
  group.add(mast);

  // Ladder & Foundation Plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.35, 0.75), whiteBandMat);
  plinth.position.set(0, 0.17, 0);
  group.add(plinth);

  for (let y = 1.0; y < 5.0; y += 1.2) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.5, 10), whiteBandMat);
    band.position.set(0, y, 0);
    group.add(band);
  }

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 2.15, 0.45),
    new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.5 })
  );
  head.position.set(0, 5.15, 0);
  group.add(head);

  // Calling-On Subsidiary Signal Box
  const coHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.45, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
  );
  coHead.position.set(0, 3.72, 0.02);
  group.add(coHead);

  const makeLamp = (yPos: number, color: number, radius = 0.15) => {
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.05,
      roughness: 0.2,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 12), mat);
    mesh.position.set(0, yPos, 0.22);
    group.add(mesh);
    return mat;
  };

  const yellowTopLight = makeLamp(5.83, 0xf59e0b);
  const greenLight = makeLamp(5.39, 0x10b981);
  const yellowBotLight = makeLamp(4.93, 0xf59e0b);
  const redLight = makeLamp(4.47, 0xef4444);
  const callingOnLight = makeLamp(3.72, 0xfef3c7, 0.11);

  return { group, redLight, yellowTopLight, yellowBotLight, greenLight, callingOnLight };
}

export function applySignalAspectToGantry(gantry: BuiltSignalGantry, aspect: SignalAspect) {
  gantry.redLight.emissiveIntensity = aspect === 'RED' || aspect === 'CALLING_ON' ? 4.5 : 0.04;
  gantry.yellowBotLight.emissiveIntensity = aspect === 'YELLOW' || aspect === 'DOUBLE_YELLOW' ? 4.5 : 0.04;
  gantry.yellowTopLight.emissiveIntensity = aspect === 'DOUBLE_YELLOW' ? 4.5 : 0.04;
  gantry.greenLight.emissiveIntensity = aspect === 'GREEN' ? 4.5 : 0.04;
  gantry.callingOnLight.emissiveIntensity = aspect === 'CALLING_ON' ? 4.8 : 0.03;
}

export function buildStationComplex(
  initialName: string,
  initialHindi: string,
  initialCode: string
) {
  const stationGroup = new THREE.Group();

  const platformMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.85,
    metalness: 0.08,
  });

  // Main Down Platform (left of X=0) & Island Platform (between Up Main X=5.4 & Loop X=10.8)
  const platformMesh = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.05, 220), platformMat);
  platformMesh.position.set(-5.5, 0.52, 0);
  platformMesh.receiveShadow = true;
  stationGroup.add(platformMesh);

  const islandPlatform = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 210), platformMat);
  islandPlatform.position.set(8.1, 0.52, 0);
  islandPlatform.receiveShadow = true;
  stationGroup.add(islandPlatform);

  const outerUpLoopPlatform = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.05, 195), platformMat);
  outerUpLoopPlatform.position.set(14.5, 0.52, 0);
  outerUpLoopPlatform.receiveShadow = true;
  stationGroup.add(outerUpLoopPlatform);

  // Tactile Yellow Edges along all platform faces
  const tactileMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 });
  for (const tx of [-1.82, 6.62, 9.58, 12.82]) {
    const tactileEdge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.07, 200), tactileMat);
    tactileEdge.position.set(tx, 0.52, 0);
    stationGroup.add(tactileEdge);
  }

  // Main Platform & Island Shelter Roofs (Indian Railways Blue Corrugated Tin)
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.5, metalness: 0.3 });
  const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.16, 104), canopyMat);
  shelterRoof.position.set(-5.3, 4.45, 0);
  shelterRoof.castShadow = true;
  stationGroup.add(shelterRoof);

  const islandRoof = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.14, 84), canopyMat);
  islandRoof.position.set(8.1, 4.35, 0);
  islandRoof.castShadow = true;
  stationGroup.add(islandRoof);

  // Station Master Building & Ticket Counter Wing
  const smBuilding = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 4.2, 20),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78 })
  );
  smBuilding.position.set(-10.8, 2.6, -12);
  smBuilding.castShadow = true;
  stationGroup.add(smBuilding);

  const ticketHall = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 3.8, 16),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.8 })
  );
  ticketHall.position.set(-10.6, 2.4, 14);
  ticketHall.castShadow = true;
  stationGroup.add(ticketHall);

  const ticketCounterSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.55, 6.5),
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5 })
  );
  ticketCounterSign.position.set(-7.95, 3.6, 14);
  stationGroup.add(ticketCounterSign);

  const smOfficeWindow = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 1.6, 5.2),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.15,
      emissive: 0xfef08a,
      emissiveIntensity: 0.45,
    })
  );
  smOfficeWindow.position.set(-8.0, 2.8, -12);
  stationGroup.add(smOfficeWindow);

  // 25kV AC OHE Portal Masts spanning across all tracks
  const oheSteelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.7 });
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.8 });
  for (let oz = -90; oz <= 90; oz += 36) {
    for (const ox of [-2.0, 12.6]) {
      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.24, 7.6, 0.24), oheSteelMat);
      mast.position.set(ox, 3.8, oz);
      stationGroup.add(mast);
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.22, 0.22), oheSteelMat);
    crossBeam.position.set(5.3, 6.9, oz);
    stationGroup.add(crossBeam);
  }
  for (const wx of [0, 5.4, 10.8]) {
    const contactWire = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 220), wireMat);
    contactWire.position.set(wx, 5.65, 0);
    stationGroup.add(contactWire);
  }

  // Foot-Over-Bridge (FOB) spanning across all broad-gauge tracks with stairs
  const fobMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.65 });
  const fobBridge = new THREE.Mesh(new THREE.BoxGeometry(22.5, 0.38, 3.4), fobMat);
  fobBridge.position.set(4.8, 7.45, 24);
  fobBridge.castShadow = true;
  stationGroup.add(fobBridge);
  for (const fx of [-5.2, 8.1, 14.5]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.4, 0.45), fobMat);
    leg.position.set(fx, 3.7, 24);
    stationGroup.add(leg);
  }

  // Platform Lamp Posts (emissive glow controlled dynamically by Day/Night lighting!)
  const platformLampMats: THREE.MeshStandardMaterial[] = [];
  for (let lz = -54; lz <= 54; lz += 27) {
    for (const lx of [-3.6, 8.1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.2, 8), oheSteelMat);
      pole.position.set(lx, 3.1, lz);
      stationGroup.add(pole);

      const lampMat = new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        emissive: 0xfde047,
        emissiveIntensity: 0.25,
      });
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.3), lampMat);
      bulb.position.set(lx, 5.15, lz);
      stationGroup.add(bulb);
      platformLampMats.push(lampMat);
    }
  }

  // Concrete Passenger Benches & Drinking Water Booth
  const benchMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75 });
  for (const bz of [-28, -4, 16, 36]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.52, 2.4), benchMat);
    bench.position.set(-5.4, 1.31, bz);
    stationGroup.add(bench);
  }

  const waterBooth = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 2.3, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55 })
  );
  waterBooth.position.set(-6.5, 2.2, -24);
  stationGroup.add(waterBooth);

  // Tea / Refreshment Stall on Platform
  const stall = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 2.6, 4.4),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.6 })
  );
  stall.position.set(-6.4, 2.35, 8);
  stationGroup.add(stall);

  // Perimeter Station Trees (grounded clusters beyond the yard)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x573b26, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85 });
  for (let tz = -90; tz <= 90; tz += 26) {
    for (const tx of [-22, 24]) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 3.4, 8), trunkMat);
      trunk.position.y = 1.7;
      tree.add(trunk);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2, 1), leafMat);
      crown.position.y = 4.4;
      tree.add(crown);
      tree.position.set(tx + (tz % 5), 0, tz);
      stationGroup.add(tree);
    }
  }

  // LED Train Indicator Display Board suspended under platform shelter
  const displayTex = createPlatformDisplayTexture('20833', 'VANDE BHARAT EXP', 'PF-3');
  const displayMat = new THREE.MeshBasicMaterial({ map: displayTex });
  const ledBoard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 2.8), displayMat);
  ledBoard.position.set(-3.2, 3.75, -18);
  ledBoard.rotation.y = Math.PI / 2;
  stationGroup.add(ledBoard);

  // Animated Platform Passengers, Red-Shirt Porters (Coolies), Vendors & RPF Staff
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5 });
  const walkerGroups: Array<{ mesh: THREE.Group; baseZ: number; dir: number; speed: number }> = [];
  const attireColors = [0xe11d48, 0xf59e0b, 0x2563eb, 0xf8fafc, 0x10b981, 0xdc2626, 0x475569];

  for (let pz = -42; pz <= 42; pz += 7) {
    if (pz % 14 === 0) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.4, 8), pillarMat);
      p.position.set(-4.2, 2.7, pz);
      stationGroup.add(p);
    }

    const person = new THREE.Group();
    const isCoolie = Math.abs(pz) === 14 || Math.abs(pz) === 28;
    const isRpf = pz === 0;
    const bodyColor = isCoolie
      ? 0xdc2626
      : isRpf
      ? 0x78350f
      : attireColors[Math.abs(pz) % attireColors.length];
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.2, 0.94, 4, 8),
      new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.72 })
    );
    body.position.y = 0.72;
    person.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.7 })
    );
    head.position.y = 1.41;
    person.add(head);

    if (isCoolie) {
      const trunk = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.28, 0.35),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 })
      );
      trunk.position.y = 1.64;
      person.add(trunk);
    }

    const onIsland = Math.abs(pz) % 3 === 1;
    const startZ = pz + 2;
    person.position.set(
      onIsland ? 8.1 + (pz % 2 === 0 ? -0.6 : 0.6) : -2.8 - (Math.abs(pz) % 3) * 0.65,
      1.05,
      startZ
    );
    stationGroup.add(person);
    walkerGroups.push({
      mesh: person,
      baseZ: startZ,
      dir: pz % 2 === 0 ? 1 : -1,
      speed: 0.75 + (Math.abs(pz) % 5) * 0.2,
    });
  }

  // Iconic Golden Yellow English Station Nameboard
  const initialBoardTex = createStationBoardTexture(initialName, initialHindi, initialCode);
  const boardMat = new THREE.MeshStandardMaterial({ map: initialBoardTex, roughness: 0.45 });
  const boardMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.75, 4.6), boardMat);
  boardMesh.position.set(-3.2, 2.75, -62);
  boardMesh.rotation.y = Math.PI / 2;
  stationGroup.add(boardMesh);

  return {
    stationGroup,
    platformMat,
    boardMat,
    displayMat,
    walkerGroups,
    platformLampMats,
  };
}

export function buildLevelCrossing(): THREE.Group {
  const lc = new THREE.Group();
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
  const road = new THREE.Mesh(new THREE.BoxGeometry(58, 0.14, 7.5), roadMat);
  road.position.set(4, 0.08, 0);
  lc.add(road);

  const gateMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  for (const gx of [-4.2, 14.5]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.5, 0.3), postMat);
    post.position.set(gx, 0.75, -4.2);
    lc.add(post);

    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 8.2), gateMat);
    boom.position.set(gx, 1.15, 0);
    lc.add(boom);
  }
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 2.8, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 })
  );
  cabin.position.set(-7.5, 1.4, -6.5);
  lc.add(cabin);
  return lc;
}
