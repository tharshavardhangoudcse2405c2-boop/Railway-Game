import React, { useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudRain,
  Compass,
  DoorOpen,
  Flag,
  Lightbulb,
  LogOut,
  Megaphone,
  Pause,
  Play,
  Power,
  Radio,
  ShieldAlert,
  Sun,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { railwayAudio } from '../audio/railwayAudio';
import { formatRailwayClock } from '../engine/worldTrafficEngine';
import {
  CameraMode,
  CareerRole,
  GameMode,
  LocomotiveSpec,
  PhysicsState,
  RadioChannel,
  RadioMessage,
  RouteData,
  TimeOfDay,
  TrainService,
  WeatherMode,
  WorldTrainState,
} from '../types/railway';
import { WalkieTalkieRadio } from './WalkieTalkieRadio';

interface LocoPilotHUDProps {
  train: TrainService;
  loco: LocomotiveSpec;
  route: RouteData;
  mode: GameMode;
  physics: PhysicsState;
  simClockSeconds: number;
  paused: boolean;
  worldTrains: WorldTrainState[];
  cameraMode: CameraMode;
  weather: WeatherMode;
  timeOfDay: TimeOfDay;
  muted: boolean;
  radioMessages: RadioMessage[];
  callsign: string;
  onUpdateControls: (patch: Partial<PhysicsState>) => void;
  onAckVcd: () => void;
  onHornChange: (active: boolean) => void;
  onChangeCamera: (cam: CameraMode) => void;
  onChangeWeather: (w: WeatherMode) => void;
  onChangeTime: (t: TimeOfDay) => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onSwitchRole: (role: CareerRole) => void;
  onSendRadio: (channel: RadioChannel, text: string, priority?: 'NORMAL' | 'URGENT') => void;
  onExit: () => void;
}

export const LocoPilotHUD: React.FC<LocoPilotHUDProps> = ({
  train,
  loco,
  route,
  mode,
  physics,
  simClockSeconds,
  paused,
  worldTrains,
  cameraMode,
  weather,
  timeOfDay,
  muted,
  radioMessages,
  callsign,
  onUpdateControls,
  onAckVcd,
  onHornChange,
  onChangeCamera,
  onChangeWeather,
  onChangeTime,
  onToggleMute,
  onTogglePause,
  onSwitchRole,
  onSendRadio,
  onExit,
}) => {
  const [dockExpanded, setDockExpanded] = useState(true);
  const [radioOpen, setRadioOpen] = useState(false);

  const nextStation =
    route.stations.find((s) => s.km > physics.distanceKm - 0.15) ||
    route.stations[route.stations.length - 1];
  const distToNextKm = Math.max(0, nextStation.km - physics.distanceKm);
  const isElectric = loco.driveType === 'ELECTRIC' || loco.driveType === 'EMU';
  const energized = isElectric
    ? physics.pantographUp && physics.vcbClosed
    : physics.dieselEngineRunning;

  // Nearby AI traffic notice (within 1.5 km)
  const nearbyTraffic = worldTrains.find(
    (t) =>
      t.trainNumber !== train.number &&
      Math.abs(t.distanceKm - physics.distanceKm) < 1.5
  );

  const signalBadgeStyle =
    physics.nextSignalAspect === 'GREEN'
      ? 'bg-emerald-500 text-slate-950'
      : physics.nextSignalAspect === 'RED'
      ? 'bg-red-600 text-white'
      : 'bg-amber-400 text-slate-950';

  const quickCameraModes: { id: CameraMode; label: string }[] = [
    { id: 'CAB', label: 'Cab' },
    { id: 'FRONT_LOCO', label: 'Front' },
    { id: 'CHASE', label: 'Chase' },
    { id: 'COACH_INTERIOR', label: 'Coach' },
    { id: 'FREE_CAM', label: 'Free' },
  ];

  const allCameraModes: { id: CameraMode; label: string }[] = [
    { id: 'CAB', label: '1. Loco Pilot Seat (Cab)' },
    { id: 'ALP_SEAT', label: '2. Asst. Loco Pilot Seat' },
    { id: 'FRONT_LOCO', label: '3. Front Headlight View' },
    { id: 'REAR_LOCO', label: '4. Rear Locomotive View' },
    { id: 'CHASE', label: '5. Helicopter Chase' },
    { id: 'TRACKSIDE', label: '6. Trackside Railfan' },
    { id: 'FREE_CAM', label: '7. 360° Free Orbit' },
    { id: 'COACH_INTERIOR', label: '8. Walkable Coach Interior' },
    { id: 'STATION_PLATFORM', label: '9. Station Platform View' },
    { id: 'ROOF_INSPECT', label: '10. Roof & Pantograph' },
    { id: 'GUARD_VAN', label: '11. Guard Brake Van' },
  ];

  const isOverspeed = physics.speedKmh > physics.permittedSpeedKmh + 2;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-3 bg-[#0B0F17]/94 border border-slate-700/80 rounded-xl px-3.5 py-2 shadow-xl">
          <button
            type="button"
            onClick={onExit}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
            title="Return to Dispatch Hub"
          >
            <LogOut className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="font-mono font-semibold text-amber-400">{train.number}</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-100 font-semibold truncate max-w-[160px] sm:max-w-xs">
                {train.name}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{loco.id}</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono tabular-nums">
              <span>KM {physics.distanceKm.toFixed(2)}</span>
              <span>/</span>
              <span>
                Next: {nextStation.name} ({nextStation.code}) {distToNextKm.toFixed(1)} km
              </span>
              <span>·</span>
              <span className="text-amber-300 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatRailwayClock(simClockSeconds)}
              </span>
            </div>
          </div>
        </div>

        {/* Center Signal & Speed Limiter Plate */}
        <div className="pointer-events-auto flex items-center gap-3 bg-[#0B0F17]/94 border border-slate-700/80 rounded-xl px-4 py-2 shadow-xl">
          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold ${signalBadgeStyle}`}>
              {physics.nextSignalAspect.replace('_', ' ')}
            </span>
            <div className="text-xs font-mono tabular-nums">
              <div className="text-slate-200 font-semibold">{physics.nextSignalName}</div>
              <div className="text-slate-400">{physics.nextSignalDistanceM} m ahead</div>
            </div>
          </div>

          <div className="h-7 w-px bg-slate-700" />

          <div className="text-right font-mono tabular-nums">
            <div
              className={`text-xl font-bold leading-none ${
                isOverspeed ? 'text-red-400' : 'text-slate-50'
              }`}
            >
              {Math.round(physics.speedKmh)}{' '}
              <span className="text-xs font-normal text-slate-400">km/h</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Limit {physics.permittedSpeedKmh} · Grade {physics.gradientPerMille >= 0 ? '+' : ''}
              {physics.gradientPerMille}‰
            </div>
          </div>
        </div>

        {/* Camera, Role Switch & Environment Controls */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 bg-[#0B0F17]/94 border border-slate-700/80 rounded-xl p-1.5 shadow-xl">
          <Camera className="w-3.5 h-3.5 text-slate-400 ml-1 hidden sm:block" />
          {quickCameraModes.map((cm) => (
            <button
              key={cm.id}
              type="button"
              onClick={() => onChangeCamera(cm.id)}
              className={`px-2 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                cameraMode === cm.id
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {cm.label}
            </button>
          ))}

          <select
            value={cameraMode}
            onChange={(e) => onChangeCamera(e.target.value as CameraMode)}
            aria-label="All 3D Camera Views"
            className="bg-[#121927] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
          >
            {allCameraModes.map((cm) => (
              <option key={cm.id} value={cm.id}>
                {cm.label}
              </option>
            ))}
          </select>

          <div className="h-5 w-px bg-slate-700 mx-0.5" />

          <button
            type="button"
            onClick={() => {
              const order: WeatherMode[] = [
                'CLEAR',
                'LIGHT_RAIN',
                'MONSOON',
                'THUNDERSTORM',
                'FOG',
                'MIST',
                'SUMMER_HEAT',
              ];
              onChangeWeather(order[(order.indexOf(weather) + 1) % order.length]);
            }}
            className="px-2 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-1"
            title="Cycle Weather (7 Modes)"
          >
            <CloudRain className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden lg:inline">{weather.replace('_', ' ')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const order: TimeOfDay[] = ['DAWN', 'MORNING', 'DAY', 'GOLDEN', 'NIGHT', 'MIDNIGHT'];
              onChangeTime(order[(order.indexOf(timeOfDay) + 1) % order.length]);
            }}
            className="px-2 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-1"
            title="Cycle Time of Day"
          >
            <Sun className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden lg:inline">{timeOfDay}</span>
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            className="p-1.5 rounded-lg text-slate-200 hover:bg-slate-800"
            title={paused ? 'Resume Simulation' : 'Pause Simulation'}
          >
            {paused ? <Play className="w-4 h-4 text-emerald-400" /> : <Pause className="w-4 h-4 text-amber-400" />}
          </button>

          <button
            type="button"
            onClick={() => onSwitchRole('STATION_MASTER')}
            className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 whitespace-nowrap"
            title="Switch to Station Master Cabin"
          >
            SM Cabin
          </button>

          <button
            type="button"
            onClick={() => onSwitchRole('CONTROL_ROOM')}
            className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 whitespace-nowrap"
            title="Open Division Control Room"
          >
            Control
          </button>

          <button
            type="button"
            onClick={() => setRadioOpen((r) => !r)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 whitespace-nowrap transition-colors ${
              radioOpen ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-amber-400 hover:bg-slate-700'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>VHF</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>
      </div>

      {/* Middle Non-Occluding Operational Alerts, Departure Status Pop-up & Radio */}
      <div className="flex items-start justify-between gap-4 my-2">
        <div className="space-y-2 max-w-sm">
          {!energized && (
            <div className="pointer-events-auto bg-[#141B29]/95 border border-amber-500/60 rounded-xl px-3.5 py-2.5 text-xs text-amber-100 shadow-lg">
              <div className="font-semibold text-amber-400 mb-0.5">
                Cab Not Energized ({loco.driveType})
              </div>
              <p className="text-slate-300">
                {isElectric
                  ? 'Raise Pantograph (P) and Close VCB (V), set Reverser Forward, and release A9 Brake.'
                  : 'Start Diesel Prime Mover (V), set Reverser Forward, and release A9 Brake.'}
              </p>
            </div>
          )}

          {nearbyTraffic && (
            <div className="pointer-events-auto bg-[#0F1725]/92 border border-sky-700/60 rounded-xl px-3.5 py-2 text-xs text-sky-100 shadow-lg">
              <div className="font-semibold text-sky-300">
                {nearbyTraffic.lane.includes('LOOP')
                  ? `Overtaking ${nearbyTraffic.trainNumber} on Loop`
                  : nearbyTraffic.direction === 'UP'
                  ? `Crossing ${nearbyTraffic.trainNumber} (${nearbyTraffic.name})`
                  : `Ahead on Main: ${nearbyTraffic.trainNumber}`}
              </div>
              <div className="text-[11px] font-mono text-slate-300">
                {nearbyTraffic.lane} · {Math.round(nearbyTraffic.speedKmh)} km/h ·{' '}
                {Math.abs(nearbyTraffic.distanceKm - physics.distanceKm).toFixed(2)} km away
              </div>
            </div>
          )}

          {mode === 'TRAINING' && energized && (
            <div className="pointer-events-auto bg-[#0F1725]/92 border border-sky-700/60 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 shadow-lg">
              <div className="font-semibold text-sky-300 mb-1">Training Checklist</div>
              <div className="space-y-0.5 text-[11px] text-slate-300">
                <div>1. Energize Cab & Release Brakes (BP 5.0 kg/cm²)</div>
                <div>2. Sound Horn (H) & Notch Up Throttle (W)</div>
                <div>3. Halt at {nextStation.name}, Open Doors & Await Guard Green Flag</div>
              </div>
            </div>
          )}

          {physics.wheelSlip && (
            <div className="pointer-events-auto bg-red-950/92 border border-red-500 rounded-xl px-3.5 py-2 text-xs text-red-100 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>WHEEL SLIP DETECTED — Activate Sander (X) or reduce throttle notch.</span>
            </div>
          )}

          {physics.vcdWarning && (
            <button
              type="button"
              onClick={onAckVcd}
              className="pointer-events-auto bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl px-4 py-2.5 text-xs flex items-center gap-2 shadow-xl"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>ACKNOWLEDGE VCD VIGILANCE (K) — {Math.max(0, Math.round(60 - physics.vcdTimerSec))}s</span>
            </button>
          )}

          {/* Authentic Interactive Train Departure Status Pop-up when halted at station */}
          {physics.stationHaltedAtCode && (
            <div className="pointer-events-auto bg-[#0D161E]/95 border border-emerald-600/70 rounded-xl p-3.5 text-xs text-slate-100 shadow-2xl space-y-2">
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                <div className="font-mono font-bold text-amber-400">TRAIN DEPARTURE STATUS</div>
                <div className="flex items-center gap-1 font-mono text-[11px]">
                  <Flag
                    className={`w-3.5 h-3.5 ${
                      physics.departure.guardSignal === 'GREEN_FLAG' ||
                      physics.departure.guardSignal === 'GREEN_LAMP'
                        ? 'text-emerald-400'
                        : 'text-red-400'
                    }`}
                  />
                  <span>{physics.departure.guardSignal.replace('_', ' ')}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-mono">
                <span className="text-slate-400">Train / Station:</span>
                <span className="text-slate-100">{train.number} · {physics.departure.atStationName}</span>
                <span className="text-slate-400">Guard Readiness:</span>
                <span className={physics.departure.guardReady ? 'text-emerald-400' : 'text-amber-300'}>
                  {physics.departure.guardReady ? 'Ready (Confirmed)' : `Boarding ${Math.round(physics.boardingProgress)}%`}
                </span>
                <span className="text-slate-400">Brake Continuity:</span>
                <span className={physics.departure.brakeContinuityConfirmed ? 'text-emerald-400' : 'text-red-400'}>
                  {physics.departure.brakeContinuityConfirmed ? 'Confirmed (5.0 kg/cm²)' : 'Recharge BP'}
                </span>
                <span className="text-slate-400">Departure Signal:</span>
                <span className={physics.departure.departureSignalCleared ? 'text-emerald-400' : 'text-red-400'}>
                  {physics.departure.departureSignalCleared ? `Cleared (${physics.nextSignalAspect})` : 'Awaited (RED)'}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onUpdateControls({ doorsOpen: !physics.doorsOpen })}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold flex items-center gap-1.5"
                >
                  <DoorOpen className="w-3.5 h-3.5" />
                  <span>{physics.doorsOpen ? 'Close Doors' : 'Open Doors'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    railwayAudio.playStationAnnouncement(
                      train.number,
                      train.name,
                      physics.departure.atStationName || nextStation.name,
                      1
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-medium flex items-center gap-1"
                  title="Play Station Platform Announcement"
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>PA Chime</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchRole('GUARD')}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium"
                >
                  Guard Cabin
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Floating VHF Radio Drawer */}
        {radioOpen && (
          <div className="pointer-events-auto">
            <WalkieTalkieRadio
              messages={radioMessages}
              role="LOCO_PILOT"
              callsign={callsign}
              trainNumber={train.number}
              nextStationName={nextStation.name}
              onSend={onSendRadio}
              onClose={() => setRadioOpen(false)}
            />
          </div>
        )}
      </div>

      {/* Collapsible Bottom Control Dock */}
      <div className="flex flex-col items-center gap-1">
        <div className="text-[11px] font-mono text-slate-400 bg-[#0B0F17]/80 px-2.5 py-0.5 rounded border border-slate-800/80">
          {cameraMode === 'COACH_INTERIOR'
            ? 'Coach Interior: Hold W / S to walk along aisle · Drag mouse to look around · Double-click to reset view'
            : 'Drag 3D view to look around · Scroll to zoom · Double-click to reset camera'}
        </div>
        <button
          type="button"
          onClick={() => setDockExpanded((e) => !e)}
          className="pointer-events-auto px-3.5 py-1 rounded-t-lg bg-[#0B0F17]/94 border border-b-0 border-slate-700/80 text-[11px] font-medium text-slate-300 hover:text-white flex items-center gap-1.5"
        >
          {dockExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{dockExpanded ? 'Hide Cab Controls' : 'Show Cab Controls'}</span>
        </button>

        {dockExpanded && (
          <div className="pointer-events-auto w-full max-w-[980px] bg-[#0B0F17]/94 border border-slate-700/80 rounded-2xl p-3 sm:p-4 shadow-2xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
              <div className="lg:col-span-4 grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-3 gap-1.5">
                {isElectric ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateControls({
                          pantographUp: !physics.pantographUp,
                          vcbClosed: !physics.pantographUp ? physics.vcbClosed : false,
                        })
                      }
                      className={`px-2 py-2.5 rounded-lg text-[11px] font-semibold flex flex-col items-center justify-center gap-1 border transition-colors ${
                        physics.pantographUp
                          ? 'bg-emerald-600/25 border-emerald-500 text-emerald-300'
                          : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Panto (P)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateControls({ vcbClosed: physics.pantographUp ? !physics.vcbClosed : false })
                      }
                      className={`px-2 py-2.5 rounded-lg text-[11px] font-semibold flex flex-col items-center justify-center gap-1 border transition-colors ${
                        physics.vcbClosed
                          ? 'bg-emerald-600/25 border-emerald-500 text-emerald-300'
                          : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>VCB (V)</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateControls({ dieselEngineRunning: !physics.dieselEngineRunning })
                    }
                    className={`col-span-2 px-2 py-2.5 rounded-lg text-[11px] font-semibold flex flex-col items-center justify-center gap-1 border transition-colors ${
                      physics.dieselEngineRunning
                        ? 'bg-emerald-600/25 border-emerald-500 text-emerald-300'
                        : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>Prime Mover (V)</span>
                  </button>
                )}

                <button
                  type="button"
                  onPointerDown={() => onHornChange(true)}
                  onPointerUp={() => onHornChange(false)}
                  onPointerLeave={() => onHornChange(false)}
                  className={`px-2 py-2.5 rounded-lg text-[11px] font-semibold flex flex-col items-center justify-center gap-1 border transition-colors ${
                    physics.hornActive
                      ? 'bg-amber-500 border-amber-400 text-slate-950'
                      : 'bg-slate-800/80 border-slate-700 text-amber-300 hover:bg-slate-800'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Horn (H)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const next =
                      physics.headlightMode === 'OFF'
                        ? 'DIM'
                        : physics.headlightMode === 'DIM'
                        ? 'BRIGHT'
                        : 'OFF';
                    onUpdateControls({ headlightMode: next });
                  }}
                  className={`px-2 py-2.5 rounded-lg text-[11px] font-semibold flex flex-col items-center justify-center gap-1 border transition-colors ${
                    physics.headlightMode !== 'OFF'
                      ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                      : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>HL: {physics.headlightMode}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateControls({ wiperActive: !physics.wiperActive })}
                  className={`px-2 py-2.5 rounded-lg text-[11px] font-semibold flex flex-col items-center justify-center gap-1 border transition-colors ${
                    physics.wiperActive
                      ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                      : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Wind className="w-3.5 h-3.5" />
                  <span>Wiper (I)</span>
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateControls({ sanderActive: !physics.sanderActive })}
                  className={`px-2 py-2.5 rounded-lg text-[11px] font-semibold flex flex-col items-center justify-center gap-1 border transition-colors ${
                    physics.sanderActive
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                      : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Sand (X)</span>
                </button>
              </div>

              <div className="lg:col-span-4 bg-[#121927] border border-slate-800 rounded-xl p-2.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">
                    Controller:{' '}
                    <span className="font-mono text-amber-400">
                      {physics.throttleNotch > 0
                        ? `N${physics.throttleNotch} Traction`
                        : physics.throttleNotch < 0
                        ? `DB${Math.abs(physics.throttleNotch)} Dynamic`
                        : 'IDLE (0)'}
                    </span>
                  </span>
                  <div className="flex items-center gap-1">
                    {([-1, 0, 1] as const).map((rev) => (
                      <button
                        key={rev}
                        type="button"
                        onClick={() =>
                          physics.speedKmh < 1 && onUpdateControls({ reverser: rev })
                        }
                        className={`px-2 py-0.5 rounded text-[11px] font-mono font-semibold ${
                          physics.reverser === rev
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {rev === 1 ? 'FWD' : rev === 0 ? 'NEU' : 'REV'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateControls({
                        throttleNotch: Math.max(-5, physics.throttleNotch - 1),
                      })
                    }
                    className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-base shrink-0"
                  >
                    −
                  </button>
                  <input
                    type="range"
                    min={-5}
                    max={10}
                    step={1}
                    value={physics.throttleNotch}
                    onChange={(e) =>
                      onUpdateControls({ throttleNotch: Number(e.target.value) })
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                    aria-label="Throttle and Dynamic Brake Notch"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateControls({
                        throttleNotch: Math.min(10, physics.throttleNotch + 1),
                      })
                    }
                    className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-base shrink-0"
                  >
                    +
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                  <span>TE: {physics.tractiveEffortKN} kN</span>
                  <span>{physics.motorAmps} A</span>
                  <span>OHE: {physics.oheVoltageKV.toFixed(1)} kV</span>
                </div>
              </div>

              <div className="lg:col-span-4 bg-[#121927] border border-slate-800 rounded-xl p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="font-mono tabular-nums text-slate-200">
                    BP <span className="text-sky-400 font-semibold">{physics.bpPressure.toFixed(1)}</span> · BC{' '}
                    <span className="text-amber-400 font-semibold">{physics.bcPressure.toFixed(1)}</span> kg/cm²
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateControls({
                        emergencyBrake: !physics.emergencyBrake,
                        throttleNotch: 0,
                      })
                    }
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                      physics.emergencyBrake
                        ? 'bg-red-600 text-white'
                        : 'bg-red-950/80 border border-red-700 text-red-300 hover:bg-red-900'
                    }`}
                  >
                    {physics.emergencyBrake ? 'RESET EMERG' : 'EMERG (SPC)'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-0.5">
                      <span>A9 Train Brake</span>
                      <span className="font-mono tabular-nums">{Math.round(physics.a9Brake * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.1}
                      value={physics.a9Brake}
                      onChange={(e) =>
                        onUpdateControls({
                          a9Brake: Number(e.target.value),
                          emergencyBrake: false,
                        })
                      }
                      className="w-full accent-red-500 cursor-pointer"
                      aria-label="A9 Train Brake"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-0.5">
                      <span>SA9 Loco Brake</span>
                      <span className="font-mono tabular-nums">{Math.round(physics.sa9Brake * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.1}
                      value={physics.sa9Brake}
                      onChange={(e) =>
                        onUpdateControls({
                          sa9Brake: Number(e.target.value),
                          emergencyBrake: false,
                        })
                      }
                      className="w-full accent-sky-500 cursor-pointer"
                      aria-label="SA9 Locomotive Brake"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
