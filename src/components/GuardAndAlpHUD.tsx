import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Flag,
  LogOut,
  Radio,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import { formatRailwayClock } from '../engine/worldTrafficEngine';
import {
  CameraMode,
  CareerRole,
  LocomotiveSpec,
  PhysicsState,
  RadioChannel,
  RadioMessage,
  RouteData,
  TimeOfDay,
  TrainService,
} from '../types/railway';
import { WalkieTalkieRadio } from './WalkieTalkieRadio';

interface GuardAndAlpHUDProps {
  role: 'GUARD' | 'ASSISTANT_LOCO_PILOT';
  train: TrainService;
  loco: LocomotiveSpec;
  route: RouteData;
  physics: PhysicsState;
  simClockSeconds: number;
  timeOfDay: TimeOfDay;
  callsign: string;
  radioMessages: RadioMessage[];
  onChangeCamera: (cam: CameraMode) => void;
  onAckVcd: () => void;
  onUpdateControls: (patch: Partial<PhysicsState>) => void;
  onHornChange: (active: boolean) => void;
  onSendRadio: (channel: RadioChannel, text: string, priority?: 'NORMAL' | 'URGENT') => void;
  onSwitchRole: (role: CareerRole) => void;
  onExit: () => void;
}

export const GuardAndAlpHUD: React.FC<GuardAndAlpHUDProps> = ({
  role,
  train,
  loco,
  route,
  physics,
  simClockSeconds,
  timeOfDay,
  callsign,
  radioMessages,
  onChangeCamera,
  onAckVcd,
  onUpdateControls,
  onHornChange,
  onSendRadio,
  onSwitchRole,
  onExit,
}) => {
  const [radioOpen, setRadioOpen] = useState(true);
  const [guardHandFlag, setGuardHandFlag] = useState<'RED' | 'GREEN'>('RED');
  const [tailLampChecked, setTailLampChecked] = useState(true);

  const nextStation =
    route.stations.find((s) => s.km > physics.distanceKm - 0.15) ||
    route.stations[route.stations.length - 1];

  const isGuard = role === 'GUARD';
  const signalProceedable = physics.nextSignalAspect !== 'RED';

  const handleGuardShowGreen = () => {
    setGuardHandFlag('GREEN');
    onSendRadio(
      'CH-1 Cab-Guard',
      `Guard ${train.number} (${callsign}) to Loco Pilot: Brake continuity 5.0 kg/cm² verified, tail lamp intact. ${
        signalProceedable
          ? 'Showing Green Hand Signal — ready to depart on Starter aspect, over.'
          : 'Train ready, but Starter Signal is RED — hold departure until fixed signal clears, over.'
      }`
    );
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Role Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-3 bg-[#0B0F17]/94 border border-slate-700/80 rounded-xl px-4 py-2.5 shadow-xl">
          <button
            type="button"
            onClick={onExit}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
            title="Return to Hub"
          >
            <LogOut className="w-4 h-4" />
          </button>
          <div>
            <div className="text-xs font-mono text-amber-400">
              {isGuard ? 'RAILWAY GUARD (SLR / BVZI CABIN)' : 'ASSISTANT LOCO PILOT (CAB CO-PILOT)'} ·{' '}
              {formatRailwayClock(simClockSeconds)} IST
            </div>
            <div className="text-sm font-semibold text-slate-100">
              {train.number} {train.name} · KM {physics.distanceKm.toFixed(2)} · Next {nextStation.name}
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 bg-[#0B0F17]/94 border border-slate-700/80 rounded-xl p-1.5 shadow-xl">
          <button
            type="button"
            onClick={() => onChangeCamera(isGuard ? 'GUARD_VAN' : 'ALP_SEAT')}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
          >
            {isGuard ? 'Guard Van' : 'ALP Seat'}
          </button>
          <button
            type="button"
            onClick={() => onChangeCamera('COACH_INTERIOR')}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
          >
            Walk Coach
          </button>
          <button
            type="button"
            onClick={() => onChangeCamera('CHASE')}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
          >
            Chase
          </button>
          <button
            type="button"
            onClick={() => onChangeCamera('FREE_CAM')}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
          >
            360° Free
          </button>
          <button
            type="button"
            onClick={() => onSwitchRole('LOCO_PILOT')}
            className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950"
          >
            Drive Loco
          </button>
          <button
            type="button"
            onClick={() => onSwitchRole('STATION_MASTER')}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
          >
            Station Master
          </button>
          <button
            type="button"
            onClick={() => setRadioOpen((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 ${
              radioOpen ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-amber-400'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>VHF</span>
          </button>
        </div>
      </div>

      {/* Middle Radio & Guard / ALP Operational Panels */}
      <div className="flex flex-wrap items-start justify-between gap-4 my-2">
        <div className="pointer-events-auto bg-[#0B0F17]/94 border border-slate-700/80 rounded-xl p-4 w-full max-w-sm space-y-3 shadow-2xl">
          {isGuard ? (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <Flag className="w-4 h-4 text-amber-400" />
                  <span>Guard Brake Van & Departure Desk</span>
                </h2>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {Math.round(physics.speedKmh)} km/h
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                <div className="p-2.5 rounded-lg bg-[#121A29] border border-slate-800">
                  <div className="text-[10px] text-slate-400">Rear BP Pressure</div>
                  <div className="text-base font-bold text-sky-400">
                    {physics.bpPressure.toFixed(2)} kg/cm²
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#121A29] border border-slate-800">
                  <div className="text-[10px] text-slate-400">Fixed Starter Signal</div>
                  <div
                    className={`text-base font-bold ${
                      signalProceedable ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {physics.nextSignalAspect}
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#121A29] border border-slate-800 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Tail Lamp & LV Board</span>
                  <button
                    type="button"
                    onClick={() => setTailLampChecked(true)}
                    className="text-emerald-400 font-semibold flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{tailLampChecked ? 'Intact' : 'Check'}</span>
                  </button>
                </div>
                <div className="text-[11px] text-slate-400">
                  Rule GR 4.42: A green hand signal does not override a RED fixed Starter signal.
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleGuardShowGreen}
                  className={`py-2.5 rounded-lg text-xs font-bold border transition-colors ${
                    guardHandFlag === 'GREEN'
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-slate-800 border-slate-700 text-emerald-300 hover:bg-slate-700'
                  }`}
                >
                  {timeOfDay === 'NIGHT' || timeOfDay === 'MIDNIGHT'
                    ? 'Green Hand Lamp'
                    : 'Show Green Flag'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGuardHandFlag('RED');
                    onUpdateControls({ emergencyBrake: true });
                    onSendRadio(
                      'CH-1 Cab-Guard',
                      `URGENT: Guard ${train.number} displaying RED Flag and applying Guard Emergency Brake Valve!`,
                      'URGENT'
                    );
                  }}
                  className="py-2.5 rounded-lg text-xs font-bold bg-red-600/90 hover:bg-red-500 text-white"
                >
                  Red Flag / Guard Brake
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <Eye className="w-4 h-4 text-amber-400" />
                  <span>ALP Cab Co-Pilot Desk</span>
                </h2>
                <span className="font-mono text-xs text-emerald-400">AI LP Driving</span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                <div className="p-2 rounded-lg bg-[#121A29] border border-slate-800">
                  <div className="text-[10px] text-slate-400">Speed</div>
                  <div className="text-sm font-bold text-white">{Math.round(physics.speedKmh)} km/h</div>
                </div>
                <div className="p-2 rounded-lg bg-[#121A29] border border-slate-800">
                  <div className="text-[10px] text-slate-400">OHE</div>
                  <div className="text-sm font-bold text-sky-400">
                    {loco.driveType === 'DIESEL' ? 'DIESEL' : `${physics.oheVoltageKV.toFixed(1)} kV`}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#121A29] border border-slate-800">
                  <div className="text-[10px] text-slate-400">Amps</div>
                  <div className="text-sm font-bold text-amber-400">{physics.motorAmps} A</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onSendRadio(
                      'CH-1 Cab-Guard',
                      `ALP Callout: ${physics.nextSignalName} aspect is ${physics.nextSignalAspect} at ${physics.nextSignalDistanceM} meters, LP sir.`
                    )
                  }
                  className="py-2.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                >
                  Call Out Signal ({physics.nextSignalAspect})
                </button>
                <button
                  type="button"
                  onClick={onAckVcd}
                  className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1 ${
                    physics.vcdWarning
                      ? 'bg-red-600 text-white'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Ack VCD</span>
                </button>
                <button
                  type="button"
                  onPointerDown={() => onHornChange(true)}
                  onPointerUp={() => onHornChange(false)}
                  onPointerLeave={() => onHornChange(false)}
                  className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold"
                >
                  Sound Horn
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateControls({ sanderActive: !physics.sanderActive })}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 ${
                    physics.sanderActive
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-200'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Sander</span>
                </button>
              </div>
            </>
          )}
        </div>

        {radioOpen && (
          <div className="pointer-events-auto">
            <WalkieTalkieRadio
              messages={radioMessages}
              role={role}
              callsign={callsign}
              trainNumber={train.number}
              nextStationName={nextStation.name}
              onSend={onSendRadio}
              onClose={() => setRadioOpen(false)}
            />
          </div>
        )}
      </div>

      <div />
    </div>
  );
};
