import { COACHES } from '../data/indianRailwaysData';
import {
  CoachCategory,
  LocomotiveSpec,
  MaintenanceBlock,
  PhysicsState,
  RouteData,
  SignalAspect,
  TimeOfDay,
  WeatherMode,
  WorldTrainState,
} from '../types/railway';

export function calculateTrainMassTons(loco: LocomotiveSpec, composition: CoachCategory[]): number {
  const coachMass = composition.reduce((sum, c) => sum + (COACHES[c]?.weightTons ?? 40), 0);
  return loco.weightTons + coachMass;
}

export function getGradientAtKm(route: RouteData, km: number): number {
  for (const f of route.features) {
    if (km >= f.kmStart && km <= f.kmEnd && typeof f.gradientPerMille === 'number') {
      return f.gradientPerMille;
    }
  }
  return 0;
}

export function getPermittedSpeedAtKm(
  route: RouteData,
  km: number,
  trainMaxSpeed: number,
  maintenanceBlocks: MaintenanceBlock[] = []
): number {
  let limit = Math.min(route.maxSectionSpeedKmh, trainMaxSpeed);
  for (const f of route.features) {
    if (km >= f.kmStart && km <= f.kmEnd && f.speedRestrictionKmh) {
      limit = Math.min(limit, f.speedRestrictionKmh);
    }
  }
  for (const st of route.stations) {
    if (Math.abs(km - st.km) < 1.0) {
      limit = Math.min(limit, st.speedLimitKmh);
    }
  }
  for (const mb of maintenanceBlocks) {
    if (mb.active && mb.routeId === route.id && km >= mb.kmStart && km <= mb.kmEnd) {
      limit = Math.min(limit, mb.speedLimitKmh);
    }
  }
  return limit;
}

export function evaluateNextSignal(
  route: RouteData,
  km: number,
  worldTrains: WorldTrainState[],
  playerTrainNumber: string,
  smOverrideAspect?: SignalAspect
): { aspect: SignalAspect; distanceM: number; name: string } {
  // Check actual physical AI train ahead on DOWN_MAIN
  const aheadTrain = worldTrains
    .filter(
      (t) =>
        t.trainNumber !== playerTrainNumber &&
        t.direction === 'DOWN' &&
        t.lane === 'DOWN_MAIN' &&
        t.distanceKm > km
    )
    .sort((a, b) => a.distanceKm - b.distanceKm)[0];

  const blockLengthKm = 1.4;
  const blockIndex = Math.floor(km / blockLengthKm) + 1;
  const nextBlockKm = blockIndex * blockLengthKm;
  let distanceM = Math.max(12, Math.round((nextBlockKm - km) * 1000));
  let aspect: SignalAspect = 'GREEN';
  let name = `AUTO-${blockIndex}`;

  if (aheadTrain) {
    const gapKm = aheadTrain.distanceKm - km;
    if (gapKm < 1.2) {
      aspect = 'RED';
      distanceM = Math.max(15, Math.round((gapKm - 0.15) * 1000));
      name = `BLK-${blockIndex} (AHEAD ${aheadTrain.trainNumber})`;
    } else if (gapKm < 2.5) {
      aspect = 'YELLOW';
    } else if (gapKm < 3.8) {
      aspect = 'DOUBLE_YELLOW';
    }
  }

  // Station Home / Starter integration
  const nearStation = route.stations.find((s) => s.km > km - 0.15 && s.km - km <= 2.2);
  if (nearStation) {
    const distToStation = nearStation.km - km;
    if (nearStation.code === 'KZJ' && smOverrideAspect) {
      return {
        aspect: smOverrideAspect,
        distanceM: Math.max(15, Math.round(Math.max(0.05, distToStation) * 1000)),
        name: `KZJ HOME S-1`,
      };
    }
    if (distToStation <= 0.18) {
      return {
        aspect: aspect === 'RED' ? 'RED' : 'GREEN',
        distanceM: 120,
        name: `${nearStation.code} STARTER`,
      };
    }
    if (distToStation < 0.85) {
      return {
        aspect: aspect === 'RED' ? 'RED' : 'YELLOW',
        distanceM: Math.max(15, Math.round(distToStation * 1000)),
        name: `${nearStation.code} HOME`,
      };
    }
  }

  return { aspect, distanceM, name };
}

export function stepTrainPhysics(
  prev: PhysicsState,
  dtRaw: number,
  loco: LocomotiveSpec,
  composition: CoachCategory[],
  route: RouteData,
  trainMaxSpeed: number,
  weather: WeatherMode,
  timeOfDay: TimeOfDay,
  worldTrains: WorldTrainState[],
  playerTrainNumber: string,
  maintenanceBlocks: MaintenanceBlock[],
  smOverrideAspect?: SignalAspect
): PhysicsState {
  const dt = Math.min(dtRaw, 0.1);
  const totalMassTons = calculateTrainMassTons(loco, composition);
  const totalMassKg = totalMassTons * 1000;

  const isElectric = loco.driveType === 'ELECTRIC' || loco.driveType === 'EMU';
  const energized = isElectric ? prev.pantographUp && prev.vcbClosed : prev.dieselEngineRunning;
  const oheVoltageKV = isElectric && prev.pantographUp ? 25.2 : 0;

  let vcdTimerSec = prev.vcdTimerSec;
  let vcdWarning = false;
  let emergencyBrake = prev.emergencyBrake;

  if (prev.speedKmh > 15) {
    vcdTimerSec += dt;
    if (vcdTimerSec >= 45) vcdWarning = true;
    if (vcdTimerSec >= 60) {
      emergencyBrake = true;
      vcdWarning = true;
    }
  } else {
    vcdTimerSec = 0;
    vcdWarning = false;
  }

  const targetBP = emergencyBrake ? 0.0 : Math.max(3.2, 5.0 - prev.a9Brake * 1.8);
  const bpPressure = prev.bpPressure + (targetBP - prev.bpPressure) * Math.min(1, dt * 2.2);
  const targetBC = Math.min(
    3.8,
    (5.0 - bpPressure) * 2.1 + prev.sa9Brake * 3.5 + (emergencyBrake ? 3.8 : 0)
  );
  const bcPressure = prev.bcPressure + (targetBC - prev.bcPressure) * Math.min(1, dt * 2.8);

  let adhesion =
    weather === 'MONSOON' || weather === 'THUNDERSTORM'
      ? 0.2
      : weather === 'LIGHT_RAIN'
      ? 0.25
      : weather === 'FOG' || weather === 'MIST'
      ? 0.27
      : 0.34;
  if (prev.sanderActive) adhesion = Math.min(0.42, adhesion + 0.12);
  const maxAdhesionForceN = loco.weightTons * 1000 * 9.81 * adhesion;

  const vMs = Math.max(0, prev.speedMs);
  let tractiveForceN = 0;
  let wheelSlip = false;

  if (energized && prev.reverser !== 0 && prev.throttleNotch > 0 && !emergencyBrake && prev.a9Brake < 0.15) {
    const notchRatio = prev.throttleNotch / 10;
    const maxStartN = loco.maxTractiveEffortKN * 1000;
    const powerWatts = loco.powerKW * 1000 * notchRatio;
    const speedLimitedN = vMs > 1.5 ? powerWatts / vMs : maxStartN;
    tractiveForceN = Math.min(maxStartN * notchRatio, speedLimitedN) * prev.reverser;

    if (Math.abs(tractiveForceN) > maxAdhesionForceN) {
      wheelSlip = true;
      tractiveForceN *= 0.62;
    }
  }

  const dynamicBrakeRatio = prev.throttleNotch < 0 && energized ? Math.abs(prev.throttleNotch) / 5 : 0;
  const dynamicBrakeN = dynamicBrakeRatio * (loco.maxTractiveEffortKN * 0.55 * 1000);
  const pneumaticBrakeN = (bcPressure / 3.8) * (totalMassKg * 0.11 * 9.81);
  const totalBrakeN = dynamicBrakeN + pneumaticBrakeN;

  const gradientPerMille = getGradientAtKm(route, prev.distanceKm);
  const gradientForceN = totalMassKg * 9.81 * (gradientPerMille / 1000);
  const vKmh = vMs * 3.6;
  const davisResistanceN = totalMassTons * (1.2 + 0.014 * vKmh + 0.00028 * vKmh * vKmh) * 9.81;

  const directionSign = vMs > 0.02 ? 1 : tractiveForceN >= 0 ? 1 : -1;
  let netForceN =
    tractiveForceN - gradientForceN - directionSign * (davisResistanceN + totalBrakeN);

  if (vMs < 0.05 && Math.abs(tractiveForceN - gradientForceN) <= davisResistanceN + totalBrakeN) {
    netForceN = 0;
  }

  let newSpeedMs = vMs + (netForceN / totalMassKg) * dt;
  if (newSpeedMs < 0) newSpeedMs = 0;
  const hardCapMs = (loco.maxSpeedKmh + 8) / 3.6;
  if (newSpeedMs > hardCapMs) newSpeedMs = hardCapMs;

  const newSpeedKmh = newSpeedMs * 3.6;
  const deltaKm = (newSpeedMs * dt) / 1000;
  const newDistanceKm = Math.max(0, Math.min(route.totalKm, prev.distanceKm + deltaKm));

  const permittedSpeedKmh = getPermittedSpeedAtKm(
    route,
    newDistanceKm,
    trainMaxSpeed,
    maintenanceBlocks
  );
  const nextSignal = evaluateNextSignal(
    route,
    newDistanceKm,
    worldTrains,
    playerTrainNumber,
    smOverrideAspect
  );

  let spadCount = prev.spadCount;
  if (
    prev.nextSignalAspect === 'RED' &&
    nextSignal.name !== prev.nextSignalName &&
    newSpeedKmh > 2
  ) {
    spadCount += 1;
    emergencyBrake = true;
  }

  const overspeedSeconds =
    newSpeedKmh > permittedSpeedKmh + 4 ? prev.overspeedSeconds + dt : prev.overspeedSeconds;

  const accelG = Math.abs(newSpeedMs - vMs) / Math.max(dt, 0.001) / 9.81;
  let comfortScore = prev.comfortScore;
  if (accelG > 0.14) comfortScore = Math.max(0, comfortScore - dt * 4);
  if (newSpeedKmh > permittedSpeedKmh + 5) comfortScore = Math.max(0, comfortScore - dt * 2.5);

  // Station Halt & Realistic Guard Departure Procedure
  let stationHaltedAtCode: string | null = null;
  let boardingProgress = prev.boardingProgress;
  let doorsOpen = prev.doorsOpen;
  let departure = { ...prev.departure };

  const atStation = route.stations.find((s) => Math.abs(s.km - newDistanceKm) < 0.28);
  if (atStation && newSpeedKmh < 1.5) {
    stationHaltedAtCode = atStation.code;
    const isNewStation = prev.departure.atStationCode !== atStation.code;
    const scheduledHaltSec = 10; // Realistic condensed interactive halt window (10s)
    const elapsedHaltSec = isNewStation ? dt : prev.departure.elapsedHaltSec + dt;
    if (doorsOpen) {
      boardingProgress = Math.min(100, boardingProgress + dt * 18);
    }
    const boardingComplete = boardingProgress >= 95 || elapsedHaltSec >= scheduledHaltSec;
    const brakeContinuityConfirmed = bpPressure >= 4.7;
    const routeVerified = nextSignal.aspect !== 'RED';
    const departureSignalCleared = nextSignal.aspect !== 'RED';
    const guardReady = boardingComplete && brakeContinuityConfirmed;

    // Guard hand signal: Green Flag (day) or Green Lamp (night/midnight) ONLY when ready & route cleared; Red otherwise
    const guardSignal =
      guardReady && departureSignalCleared
        ? timeOfDay === 'NIGHT' || timeOfDay === 'MIDNIGHT'
          ? 'GREEN_LAMP'
          : 'GREEN_FLAG'
        : 'RED_FLAG';

    departure = {
      atStationCode: atStation.code,
      atStationName: atStation.name,
      scheduledHaltSec,
      elapsedHaltSec,
      boardingComplete,
      brakeContinuityConfirmed,
      guardSignal,
      guardReady,
      routeVerified,
      departureSignalCleared,
    };
  } else {
    doorsOpen = false;
    boardingProgress = 0;
    departure = {
      atStationCode: null,
      atStationName: null,
      scheduledHaltSec: 0,
      elapsedHaltSec: 0,
      boardingComplete: false,
      brakeContinuityConfirmed: bpPressure >= 4.7,
      guardSignal: 'NONE',
      guardReady: false,
      routeVerified: nextSignal.aspect !== 'RED',
      departureSignalCleared: nextSignal.aspect !== 'RED',
    };
  }

  const motorAmps =
    energized && prev.throttleNotch > 0
      ? Math.round((Math.abs(tractiveForceN) / (loco.maxTractiveEffortKN * 1000)) * 920)
      : 0;

  return {
    ...prev,
    distanceKm: newDistanceKm,
    speedMs: newSpeedMs,
    speedKmh: newSpeedKmh,
    emergencyBrake,
    tractiveEffortKN: Math.round(tractiveForceN / 1000),
    brakingEffortKN: Math.round(totalBrakeN / 1000),
    gradientPerMille,
    bpPressure: Number(bpPressure.toFixed(2)),
    fpPressure: 6.0,
    bcPressure: Number(bcPressure.toFixed(2)),
    oheVoltageKV,
    motorAmps,
    wheelSlip,
    vcdTimerSec,
    vcdWarning,
    permittedSpeedKmh,
    nextSignalAspect: nextSignal.aspect,
    nextSignalDistanceM: nextSignal.distanceM,
    nextSignalName: nextSignal.name,
    spadCount,
    overspeedSeconds,
    comfortScore: Number(comfortScore.toFixed(1)),
    doorsOpen,
    stationHaltedAtCode,
    boardingProgress,
    departure,
  };
}
