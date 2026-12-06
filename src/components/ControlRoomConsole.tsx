import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Clock,
  FastForward,
  LogOut,
  Pause,
  Play,
  Radio,
  Save,
  ShieldAlert,
  TrainFront,
} from 'lucide-react';
import { formatRailwayClock, WorldSimulationState } from '../engine/worldTrafficEngine';
import {
  CareerRole,
  RadioChannel,
  RouteData,
  WorldTrainState,
} from '../types/railway';
import { WalkieTalkieRadio } from './WalkieTalkieRadio';

interface ControlRoomConsoleProps {
  route: RouteData;
  world: WorldSimulationState;
  callsign: string;
  onTogglePause: () => void;
  onSetTimeScale: (scale: 1 | 5 | 20) => void;
  onHoldTrainInLoop: (trainId: string) => void;
  onReleaseTrain: (trainId: string) => void;
  onToggleMaintenanceBlock: (blockId: string) => void;
  onSendRadio: (channel: RadioChannel, text: string, priority?: 'NORMAL' | 'URGENT') => void;
  onSwitchRole: (role: CareerRole) => void;
  onSaveWorld: () => void;
  onExit: () => void;
}

export const ControlRoomConsole: React.FC<ControlRoomConsoleProps> = ({
  route,
  world,
  callsign,
  onTogglePause,
  onSetTimeScale,
  onHoldTrainInLoop,
  onReleaseTrain,
  onToggleMaintenanceBlock,
  onSendRadio,
  onSwitchRole,
  onSaveWorld,
  onExit,
}) => {
  const [filterDir, setFilterDir] = useState<'ALL' | 'DOWN' | 'UP'>('ALL');
  const [savedNotice, setSavedNotice] = useState(false);

  const visibleTrains = world.trains
    .filter((t) => filterDir === 'ALL' || t.direction === filterDir)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const delayedCount = world.trains.filter((t) => t.delayMin > 0).length;
  const loopedCount = world.trains.filter((t) => t.status === 'LOOP_HOLD_OVERTAKE').length;

  const statusLabel = (t: WorldTrainState) => {
    if (t.status === 'LOOP_HOLD_OVERTAKE') return `LOOPED (${t.overtakenBy || 'PRIORITY'})`;
    if (t.status === 'CROSSING_HOLD') return 'CROSSING WAIT';
    if (t.status === 'DIVERTED') return 'CAUTION BLOCK';
    if (t.status === 'SIGNAL_WAIT') return 'AT RED SIGNAL';
    if (t.status === 'STATION_HALT') return 'STATION HALT';
    return 'ON RUN';
  };

  return (
    <div className="min-h-screen bg-[#090D14] text-slate-100 flex flex-col">
      <header className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-800 bg-[#0E1420]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
            title="Return to Dispatch Hub"
          >
            <LogOut className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-display text-xl font-bold tracking-wide text-slate-50">
              {route.division} — Section Control Room
            </h1>
            <p className="text-xs text-slate-400">
              Controller {callsign} · {route.name} ({route.totalKm} km) · {world.trains.length} Active Trains
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="px-3 py-1.5 rounded-lg bg-[#090D15] border border-slate-700 font-mono text-sm font-bold text-amber-400 tabular-nums flex items-center gap-2">
            <Clock className="w-4 h-4" />
            <span>{formatRailwayClock(world.simClockSeconds)} IST</span>
          </div>

          <button
            type="button"
            onClick={onTogglePause}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5"
          >
            {world.paused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
            <span>{world.paused ? 'Resume' : 'Pause'}</span>
          </button>

          {([1, 5, 20] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => onSetTimeScale(sc)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold flex items-center gap-1 ${
                world.timeScale === sc
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <FastForward className="w-3 h-3" />
              <span>{sc}x</span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              onSaveWorld();
              setSavedNotice(true);
              setTimeout(() => setSavedNotice(false), 1800);
            }}
            className="px-3 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-600/60 text-emerald-300 hover:bg-emerald-600/30 text-xs font-semibold flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savedNotice ? 'Saved' : 'Save World'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSwitchRole('STATION_MASTER')}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
          >
            Take Station Cabin
          </button>
          <button
            type="button"
            onClick={() => onSwitchRole('LOCO_PILOT')}
            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950"
          >
            Enter Loco Cab
          </button>
        </div>
      </header>

      <main className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-4 p-4 sm:p-5">
        <div className="xl:col-span-8 space-y-4">
          {/* Corridor Live Line Graph */}
          <section className="bg-[#0E1420] border border-slate-800 rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-amber-400" />
                  <span>Corridor Train Position Chart (Live 24h Traffic)</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Delayed: {delayedCount} · Loop Overtake Holds: {loopedCount} · Active Blocks:{' '}
                  {world.maintenanceBlocks.filter((b) => b.active).length}
                </p>
              </div>
              <div className="flex items-center gap-1 text-xs">
                {(['ALL', 'DOWN', 'UP'] as const).map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    onClick={() => setFilterDir(dir)}
                    className={`px-2.5 py-1 rounded-md font-mono ${
                      filterDir === dir
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {dir}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#070B12] border border-slate-800 rounded-lg p-3 overflow-x-auto">
              <svg viewBox="0 0 1000 170" className="w-full min-w-[680px] h-auto select-none">
                {/* Down Main & Up Main tracks */}
                <line x1="30" y1="55" x2="970" y2="55" stroke="#334155" strokeWidth="4" />
                <line x1="30" y1="105" x2="970" y2="105" stroke="#334155" strokeWidth="4" />
                <text x="14" y="59" fill="#94A3B8" fontSize="9" fontFamily="JetBrains Mono">DN</text>
                <text x="14" y="109" fill="#94A3B8" fontSize="9" fontFamily="JetBrains Mono">UP</text>

                {/* Active Maintenance Blocks */}
                {world.maintenanceBlocks
                  .filter((b) => b.active && b.routeId === route.id)
                  .map((b) => {
                    const x1 = 30 + (b.kmStart / route.totalKm) * 940;
                    const x2 = 30 + (b.kmEnd / route.totalKm) * 940;
                    const y = b.affectedLane === 'DOWN_MAIN' ? 55 : 105;
                    return (
                      <line
                        key={b.id}
                        x1={x1}
                        y1={y}
                        x2={Math.max(x1 + 12, x2)}
                        y2={y}
                        stroke="#EF4444"
                        strokeWidth="8"
                        strokeDasharray="4 3"
                      />
                    );
                  })}

                {/* Station Markers */}
                {route.stations.map((st) => {
                  const x = 30 + (st.km / route.totalKm) * 940;
                  return (
                    <g key={st.code}>
                      <line x1={x} y1="36" x2={x} y2="124" stroke="#1E293B" strokeWidth="1.5" />
                      <text
                        x={x}
                        y="145"
                        textAnchor="middle"
                        fill="#CBD5E1"
                        fontSize="10"
                        fontWeight="bold"
                        fontFamily="JetBrains Mono"
                      >
                        {st.code}
                      </text>
                      <text
                        x={x}
                        y="159"
                        textAnchor="middle"
                        fill="#64748B"
                        fontSize="8.5"
                        fontFamily="JetBrains Mono"
                      >
                        {st.km}km
                      </text>
                    </g>
                  );
                })}

                {/* Live Trains */}
                {world.trains.map((t) => {
                  const x = 30 + (t.distanceKm / route.totalKm) * 940;
                  const y =
                    t.lane === 'DOWN_LOOP'
                      ? 38
                      : t.lane === 'UP_LOOP'
                      ? 122
                      : t.direction === 'DOWN'
                      ? 55
                      : 105;
                  const fill = t.isPlayerTrain
                    ? '#F59E0B'
                    : t.priority === 1
                    ? '#10B981'
                    : t.category === 'Freight'
                    ? '#64748B'
                    : '#38BDF8';
                  return (
                    <g key={t.id}>
                      <circle cx={x} cy={y} r={t.isPlayerTrain ? 6 : 4.5} fill={fill} stroke="#090D14" strokeWidth="1.5" />
                      {(t.isPlayerTrain || t.priority <= 2 || t.status === 'LOOP_HOLD_OVERTAKE') && (
                        <text
                          x={x}
                          y={t.direction === 'DOWN' ? y - 10 : y + 14}
                          textAnchor="middle"
                          fill={fill}
                          fontSize="8.5"
                          fontWeight="bold"
                          fontFamily="JetBrains Mono"
                        >
                          {t.trainNumber}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          </section>

          {/* Train Dispatch Table & Loop Overtake Controls */}
          <section className="bg-[#0E1420] border border-slate-800 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2 mb-3">
              <TrainFront className="w-4 h-4 text-amber-400" />
              <span>Division Train Sheet & Priority Dispatching</span>
            </h3>
            <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
              {visibleTrains.map((tr) => (
                <div
                  key={tr.id}
                  className="px-3 py-2 rounded-lg bg-[#121A29] border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-[210px]">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-amber-400">{tr.trainNumber}</span>
                      <span className="font-semibold text-slate-100">{tr.name}</span>
                      {tr.isPlayerTrain && (
                        <span className="font-mono text-[10px] text-emerald-400">· PLAYER</span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400">
                      Prio P{tr.priority} · {tr.direction} · {tr.lane} · Next {tr.nextStationCode}
                    </div>
                  </div>

                  <div className="font-mono tabular-nums text-slate-200">
                    KM {tr.distanceKm.toFixed(1)} · {Math.round(tr.speedKmh)} km/h ·{' '}
                    <span
                      className={
                        tr.status === 'LOOP_HOLD_OVERTAKE'
                          ? 'text-amber-400'
                          : tr.status === 'SIGNAL_WAIT'
                          ? 'text-red-400'
                          : 'text-emerald-400'
                      }
                    >
                      {statusLabel(tr)}
                    </span>
                  </div>

                  {!tr.isPlayerTrain && (
                    <div className="flex items-center gap-1.5">
                      {tr.status === 'LOOP_HOLD_OVERTAKE' ? (
                        <button
                          type="button"
                          onClick={() => onReleaseTrain(tr.id)}
                          className="px-2.5 py-1 rounded bg-emerald-600/25 border border-emerald-500 text-emerald-300 text-[11px] font-semibold"
                        >
                          Release Loop
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onHoldTrainInLoop(tr.id)}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-200 text-[11px] font-semibold transition-colors"
                        >
                          Loop for Overtake
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Column: Emergency Maintenance Blocks + AI Overtake Log + VHF Radio */}
        <div className="xl:col-span-4 space-y-4">
          <section className="bg-[#0E1420] border border-slate-800 rounded-xl p-4 space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>Maintenance Blocks & Diversions</span>
            </h3>
            {world.maintenanceBlocks.map((mb) => (
              <div
                key={mb.id}
                className="p-2.5 rounded-lg bg-[#121A29] border border-slate-800 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-100">
                    KM {mb.kmStart}–{mb.kmEnd} ({mb.affectedLane})
                  </div>
                  <div className="text-[11px] text-slate-400">{mb.reason}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleMaintenanceBlock(mb.id)}
                  className={`px-2.5 py-1.5 rounded-md font-semibold text-[11px] shrink-0 ${
                    mb.active
                      ? 'bg-red-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {mb.active ? 'Block Active' : 'Activate'}
                </button>
              </div>
            ))}
          </section>

          <section className="bg-[#0E1420] border border-slate-800 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2 mb-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>AI Traffic & Overtake Log</span>
            </h3>
            <div className="h-32 overflow-y-auto space-y-1 text-[11px] font-mono text-slate-300">
              {world.overtakeLog.slice(-8).reverse().map((line, idx) => (
                <div key={idx} className="border-b border-slate-800/70 pb-1">
                  {line}
                </div>
              ))}
            </div>
          </section>

          <WalkieTalkieRadio
            messages={world.radioFeed}
            role="CONTROL_ROOM"
            callsign={callsign}
            nextStationName={route.stations[1]?.name || 'Kazipet Jn'}
            onSend={onSendRadio}
          />
        </div>
      </main>
    </div>
  );
};
