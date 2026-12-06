import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Clock,
  Layers,
  MapPin,
  Play,
  Search,
  Shield,
  Sliders,
  TrainFront,
} from 'lucide-react';
import {
  COACHES,
  LOCOMOTIVES,
  ROUTES,
  SCENARIOS,
  STATION_TIERS,
  TRAINS,
} from '../data/indianRailwaysData';
import {
  CareerProfile,
  CareerRole,
  CoachCategory,
  GameMode,
  GraphicsPreset,
  ScenarioDef,
  TimeOfDay,
  WeatherMode,
} from '../types/railway';

export type HubSection = 'DISPATCH' | 'TRAINS' | 'LOCOS' | 'SCENARIOS' | 'TIMETABLE';

export interface LaunchConfig {
  mode: GameMode;
  role: CareerRole;
  trainNumber: string;
  locoId: string;
  routeId: string;
  startKm: number;
  weather: WeatherMode;
  timeOfDay: TimeOfDay;
  graphicsPreset: GraphicsPreset;
  stationTierId: string;
  callsign: string;
}

interface DispatchHubProps {
  career: CareerProfile;
  initialConfig: LaunchConfig;
  hasSavedWorld: boolean;
  onResumeSavedWorld: () => void;
  onLaunch: (cfg: LaunchConfig) => void;
  onUpdateCallsign: (name: string) => void;
}

const IMG_WAP7 = '/src/assets/images/wap7_locomotive_hero_1796576818232.jpg';
const IMG_VB = '/src/assets/images/vande_bharat_viaduct_1796576817777.jpg';
const IMG_SM = '/src/assets/images/station_master_cabin_1796576819927.jpg';

const ROLE_CARDS: { id: CareerRole; title: string; sub: string }[] = [
  { id: 'LOCO_PILOT', title: 'Loco Pilot', sub: '3D Cab & Driving Physics' },
  { id: 'STATION_MASTER', title: 'Station Master', sub: 'EI Interlocking & Loops' },
  { id: 'ASSISTANT_LOCO_PILOT', title: 'Asst. Loco Pilot', sub: 'Cab Instruments & VCD' },
  { id: 'GUARD', title: 'Railway Guard', sub: 'Brake Van & Hand Signals' },
  { id: 'CONTROL_ROOM', title: 'Control Room', sub: '24h Division Dispatch' },
];

export const DispatchHub: React.FC<DispatchHubProps> = ({
  career,
  initialConfig,
  hasSavedWorld,
  onResumeSavedWorld,
  onLaunch,
  onUpdateCallsign,
}) => {
  const [section, setSection] = useState<HubSection>('DISPATCH');
  const [trainQuery, setTrainQuery] = useState('');
  const [config, setConfig] = useState<LaunchConfig>(initialConfig);

  const selectedTrain = useMemo(
    () => TRAINS.find((t) => t.number === config.trainNumber) || TRAINS[0],
    [config.trainNumber]
  );
  const selectedLoco = useMemo(
    () => LOCOMOTIVES.find((l) => l.id === config.locoId) || LOCOMOTIVES[0],
    [config.locoId]
  );
  const selectedRoute = useMemo(
    () => ROUTES.find((r) => r.id === config.routeId) || ROUTES[0],
    [config.routeId]
  );

  const filteredTrains = useMemo(() => {
    const q = trainQuery.trim().toLowerCase();
    if (!q) return TRAINS;
    return TRAINS.filter(
      (t) =>
        t.number.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
    );
  }, [trainQuery]);

  const handleSelectTrain = (trainNum: string) => {
    const tr = TRAINS.find((t) => t.number === trainNum);
    if (!tr) return;
    setConfig((prev) => ({
      ...prev,
      trainNumber: tr.number,
      locoId: tr.defaultLocoId,
      routeId: tr.routeId,
      startKm: tr.routeId === 'SC-BZA' ? 128 : 0,
    }));
  };

  const launchScenario = (scn: ScenarioDef) => {
    onLaunch({
      ...config,
      mode: scn.mode,
      role: scn.role,
      trainNumber: scn.trainNumber,
      locoId: scn.locoId,
      routeId: scn.routeId,
      startKm: scn.startKm,
      weather: scn.weather,
      timeOfDay: scn.timeOfDay,
      stationTierId: scn.stationTierId || config.stationTierId,
    });
  };

  const ctaLabel =
    config.role === 'STATION_MASTER'
      ? 'Open Station Cabin'
      : config.role === 'CONTROL_ROOM'
      ? 'Open Control Room'
      : config.role === 'GUARD'
      ? 'Enter Guard Brake Van'
      : config.role === 'ASSISTANT_LOCO_PILOT'
      ? 'Join Cab as ALP'
      : 'Enter Loco Cab';

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="border-b border-slate-800/90 bg-[#0D131F]">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setSection('DISPATCH');
            }}
            className="font-display text-2xl font-bold tracking-wide text-slate-50 whitespace-nowrap shrink-0"
          >
            RailSanchalan
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
            {(
              [
                ['DISPATCH', 'Operations'],
                ['TRAINS', 'Trains & Routes'],
                ['LOCOS', 'Locomotives'],
                ['SCENARIOS', 'Scenarios'],
                ['TIMETABLE', '24h Timetable'],
              ] as [HubSection, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  section === id
                    ? 'text-amber-400 border-amber-400'
                    : 'border-transparent hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => onLaunch(config)}
            className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 transition-colors flex items-center gap-2"
          >
            <span>{ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex md:hidden items-center gap-4 overflow-x-auto px-5 pb-2.5 text-xs font-medium text-slate-400">
          {(
            [
              ['DISPATCH', 'Operations'],
              ['TRAINS', 'Trains'],
              ['LOCOS', 'Locos'],
              ['SCENARIOS', 'Scenarios'],
              ['TIMETABLE', 'Timetable'],
            ] as [HubSection, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`whitespace-nowrap shrink-0 pb-1 border-b-2 ${
                section === id ? 'text-amber-400 border-amber-400' : 'border-transparent'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-5 sm:px-8 py-8 space-y-10">
        {section === 'DISPATCH' && (
          <>
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-5 flex flex-col justify-between bg-[#121926] border border-slate-800 rounded-2xl p-6 sm:p-8">
                <div className="space-y-4">
                  <div className="text-xs text-amber-400 font-medium">
                    Single-Player Indian Railways Operations Simulator · 24h Live AI Network
                  </div>
                  <h1 className="font-display text-4xl sm:text-5xl font-bold leading-[1.06] text-slate-50 text-balance">
                    Five railway careers inside one living network
                  </h1>
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                    Drive WAP-7, WAG-12B, and Vande Bharat trains alongside AI expresses and loop-held freight, issue Guard hand signals, manage Station Master interlocking, or dispatch the entire 24-hour division.
                  </p>
                </div>

                {hasSavedWorld && (
                  <button
                    type="button"
                    onClick={onResumeSavedWorld}
                    className="mt-5 w-full py-2.5 px-4 rounded-xl bg-emerald-600/20 border border-emerald-500/70 hover:bg-emerald-600/30 text-emerald-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Resume Saved 24h Railway Simulation</span>
                  </button>
                )}

                <div className="mt-6 pt-6 border-t border-slate-800 grid grid-cols-3 gap-4 font-mono tabular-nums">
                  <div>
                    <div className="text-[11px] text-slate-400">LP / SM Rank</div>
                    <div className="text-sm font-semibold text-slate-100 truncate">{career.rank}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Distance Logged</div>
                    <div className="text-sm font-semibold text-amber-400">{career.kmDriven.toFixed(1)} km</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Career XP</div>
                    <div className="text-sm font-semibold text-emerald-400">{career.xp} XP</div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-slate-800 bg-[#121926] min-h-[300px]">
                <img
                  src={
                    config.role === 'STATION_MASTER' || config.role === 'CONTROL_ROOM'
                      ? IMG_SM
                      : config.locoId === 'VB-TRAIN18'
                      ? IMG_VB
                      : IMG_WAP7
                  }
                  alt="Indian Railways Train Simulation Preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-[#0B0F17]/40 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-6 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <div className="text-xs font-mono text-amber-400">
                      {selectedTrain.number} · {selectedLoco.id} · {selectedRoute.zone}
                    </div>
                    <div className="font-display text-2xl sm:text-3xl font-bold text-white">
                      {config.role === 'STATION_MASTER'
                        ? 'Station Master Electronic Interlocking Cabin'
                        : config.role === 'CONTROL_ROOM'
                        ? 'Section Control Room · 24h Traffic Dispatch'
                        : `${selectedTrain.name} (${selectedRoute.name})`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLaunch(config)}
                    className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold transition-colors flex items-center gap-2 shrink-0"
                  >
                    <span>{ctaLabel}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </section>

            {/* 3-Column Operations Configuration */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 bg-[#121926] border border-slate-800 rounded-2xl p-6 space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-amber-400" />
                    <span>1. Choose Railway Career</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    All other staff & trains run autonomously via AI. Switch roles anytime mid-run.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {ROLE_CARDS.map((rc) => (
                    <button
                      key={rc.id}
                      type="button"
                      onClick={() =>
                        setConfig((c) => ({
                          ...c,
                          role: rc.id,
                          mode:
                            rc.id === 'STATION_MASTER'
                              ? 'STATION_MASTER'
                              : rc.id === 'CONTROL_ROOM'
                              ? 'CONTROL_ROOM'
                              : c.mode === 'STATION_MASTER' || c.mode === 'CONTROL_ROOM'
                              ? 'FREE_DRIVE'
                              : c.mode,
                        }))
                      }
                      className={`p-2.5 rounded-xl border text-left transition-colors ${
                        config.role === rc.id
                          ? 'bg-amber-500/15 border-amber-500 text-slate-50'
                          : 'bg-[#0D131F] border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <div className="text-xs font-semibold">{rc.title}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{rc.sub}</div>
                    </button>
                  ))}
                </div>

                {config.role === 'STATION_MASTER' && (
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Station Posting Tier</label>
                    <select
                      value={config.stationTierId}
                      onChange={(e) => setConfig((c) => ({ ...c, stationTierId: e.target.value }))}
                      className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100"
                    >
                      {STATION_TIERS.map((st) => (
                        <option key={st.id} value={st.id} disabled={career.xp < st.requiredXp}>
                          {st.tierName} — {st.stationName} ({st.stationCode})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Crew Callsign</label>
                  <input
                    type="text"
                    value={career.callsign}
                    onChange={(e) => onUpdateCallsign(e.target.value)}
                    className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="lg:col-span-4 bg-[#121926] border border-slate-800 rounded-2xl p-6 space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                    <TrainFront className="w-4 h-4 text-amber-400" />
                    <span>2. Train, Loco & Corridor</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    20+ scheduled AI trains run simultaneously with loop overtakes and crossings.
                  </p>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Assigned Train Service</label>
                  <select
                    value={config.trainNumber}
                    onChange={(e) => handleSelectTrain(e.target.value)}
                    className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    {TRAINS.map((tr) => (
                      <option key={tr.number} value={tr.number}>
                        {tr.number} · {tr.name} (P{tr.priority})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Locomotive / EMU Unit</label>
                  <select
                    value={config.locoId}
                    onChange={(e) => setConfig((c) => ({ ...c, locoId: e.target.value }))}
                    className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    {LOCOMOTIVES.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} — {l.powerHP.toLocaleString()} HP · {l.maxSpeedKmh} km/h
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Railway Route Corridor</label>
                  <select
                    value={config.routeId}
                    onChange={(e) =>
                      setConfig((c) => ({
                        ...c,
                        routeId: e.target.value,
                        startKm: e.target.value === 'SC-BZA' ? 128 : 0,
                      }))
                    }
                    className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    {ROUTES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.totalKm} km)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pt-2 border-t border-slate-800 text-xs text-slate-400 flex flex-wrap gap-x-3 gap-y-1 font-mono tabular-nums">
                  <span>{selectedTrain.composition.length} Coaches</span>
                  <span>·</span>
                  <span>Priority P{selectedTrain.priority}</span>
                  <span>·</span>
                  <span>{selectedLoco.maxTractiveEffortKN} kN TE</span>
                </div>
              </div>

              <div className="lg:col-span-4 bg-[#121926] border border-slate-800 rounded-2xl p-6 space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-amber-400" />
                    <span>3. Weather, Time & Graphics</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Configure weather adhesion, night lighting, and device optimization.
                  </p>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Season & Weather (7 Modes)</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['CLEAR', 'Clear Sky'],
                        ['LIGHT_RAIN', 'Light Rain'],
                        ['MONSOON', 'Heavy Rain'],
                        ['THUNDERSTORM', 'Thunderstorm'],
                        ['FOG', 'Dense Fog'],
                        ['MIST', 'Morning Mist'],
                        ['SUMMER_HEAT', 'Summer Heat'],
                      ] as [WeatherMode, string][]
                    ).map(([w, label]) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setConfig((c) => ({ ...c, weather: w }))}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          config.weather === w
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'bg-[#0D131F] text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Time of Day (6 Cycles)</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['DAWN', 'MORNING', 'DAY', 'GOLDEN', 'NIGHT', 'MIDNIGHT'] as TimeOfDay[]).map(
                      (t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setConfig((c) => ({ ...c, timeOfDay: t }))}
                          className={`px-2 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            config.timeOfDay === t
                              ? 'bg-amber-500 text-slate-950 font-semibold'
                              : 'bg-[#0D131F] text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {t}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Cross-Platform Graphics Profile
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['ULTRA', 'PC Ultra'],
                        ['HIGH', 'Mac / High'],
                        ['MOBILE', 'Mobile Opt'],
                      ] as [GraphicsPreset, string][]
                    ).map(([g, label]) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setConfig((c) => ({ ...c, graphicsPreset: g }))}
                        className={`px-2 py-2 rounded-lg text-xs font-medium transition-colors ${
                          config.graphicsPreset === g
                            ? 'bg-sky-500 text-slate-950 font-semibold'
                            : 'bg-[#0D131F] text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {section === 'TRAINS' && (
          <section className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl font-bold text-slate-50">
                  Indian Railways Train Directory & Corridors
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  Search by train number or name to inspect coach rakes, priorities, and corridors.
                </p>
              </div>
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={trainQuery}
                  onChange={(e) => setTrainQuery(e.target.value)}
                  placeholder="Search e.g. 12727, Vande Bharat..."
                  className="w-full bg-[#121926] border border-slate-700 rounded-xl pl-9 pr-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredTrains.map((tr) => (
                <div
                  key={tr.number}
                  className="bg-[#121926] border border-slate-800 hover:border-slate-700 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="text-xs font-mono text-amber-400">
                      {tr.number} · {tr.category} · Priority P{tr.priority}
                    </div>
                    <h3 className="text-lg font-semibold text-slate-50">{tr.name}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">{tr.summary}</p>
                    <div className="pt-2 text-xs text-slate-300 font-mono tabular-nums">
                      {tr.originCode} → {tr.destinationCode} · Max {tr.maxPermittedSpeedKmh} km/h ·{' '}
                      {tr.defaultLocoId}
                    </div>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {tr.composition.map((c: CoachCategory, i: number) => (
                        <span
                          key={i}
                          className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0B0F17] text-slate-300 border border-slate-800"
                        >
                          {COACHES[c].code}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      handleSelectTrain(tr.number);
                      onLaunch({
                        ...config,
                        role: 'LOCO_PILOT',
                        trainNumber: tr.number,
                        locoId: tr.defaultLocoId,
                        routeId: tr.routeId,
                        startKm: tr.routeId === 'SC-BZA' ? 128 : 0,
                      });
                    }}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-100 text-xs font-semibold transition-colors"
                  >
                    Drive Train {tr.number}
                  </button>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-800 space-y-4">
              <h2 className="font-display text-2xl font-bold text-slate-50 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-amber-400" />
                <span>Recreated Railway Corridors</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {ROUTES.map((r) => (
                  <div key={r.id} className="bg-[#121926] border border-slate-800 rounded-2xl p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-amber-400 font-mono">
                          {r.zone} · {r.totalKm} km · {r.trackType}
                        </div>
                        <h3 className="text-lg font-semibold text-slate-50 mt-0.5">{r.name}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setConfig((c) => ({ ...c, routeId: r.id, startKm: 0 }));
                          setSection('DISPATCH');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-xs font-semibold shrink-0 transition-colors"
                      >
                        Select Route
                      </button>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{r.description}</p>
                    <div className="text-[11px] font-mono text-slate-300 flex flex-wrap gap-x-2 gap-y-1">
                      {r.stations.map((s, idx) => (
                        <span key={s.code}>
                          {s.name} ({s.km}km){idx < r.stations.length - 1 ? ' →' : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {section === 'LOCOS' && (
          <section className="space-y-8">
            <div>
              <h1 className="font-display text-3xl font-bold text-slate-50">
                Locomotives & Coach Fleet
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Every unit features distinct tractive effort curves, cab instruments, and procedural 3D liveries.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {LOCOMOTIVES.map((l) => (
                <div
                  key={l.id}
                  className="bg-[#121926] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-amber-400">
                        {l.driveType} · {l.wheelArrangement}
                      </span>
                      <span
                        className="w-5 h-5 rounded border border-slate-600"
                        style={{
                          background: `linear-gradient(180deg, ${l.bodyColor} 55%, ${l.stripeColor} 55%)`,
                        }}
                        title={l.liveryName}
                      />
                    </div>
                    <h3 className="text-lg font-semibold text-slate-50">{l.name}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">{l.description}</p>
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 font-mono tabular-nums text-xs">
                      <div>
                        <div className="text-[10px] text-slate-500">Power</div>
                        <div className="text-slate-100 font-semibold">{l.powerHP} HP</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">Max TE</div>
                        <div className="text-slate-100 font-semibold">{l.maxTractiveEffortKN} kN</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">Top Speed</div>
                        <div className="text-slate-100 font-semibold">{l.maxSpeedKmh} km/h</div>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setConfig((c) => ({ ...c, locoId: l.id, role: 'LOCO_PILOT' }));
                      setSection('DISPATCH');
                    }}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-100 text-xs font-semibold transition-colors"
                  >
                    Assign {l.id}
                  </button>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-800 space-y-4">
              <h2 className="font-display text-2xl font-bold text-slate-50 flex items-center gap-2">
                <Layers className="w-5 h-5 text-amber-400" />
                <span>Indian Railways Coach Specifications</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {Object.values(COACHES).map((coach) => (
                  <div
                    key={coach.id}
                    className="bg-[#121926] border border-slate-800 rounded-xl p-4 space-y-2"
                  >
                    <div className="text-xs font-mono text-amber-400">
                      {coach.family} · {coach.code} · {coach.weightTons}t
                    </div>
                    <div className="text-sm font-semibold text-slate-100">{coach.name}</div>
                    <p className="text-xs text-slate-400 leading-relaxed">{coach.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {section === 'SCENARIOS' && (
          <section className="space-y-6">
            <div>
              <h1 className="font-display text-3xl font-bold text-slate-50 flex items-center gap-2.5">
                <Award className="w-7 h-7 text-amber-400" />
                <span>Traffic, Overtaking, Guard & Control Room Scenarios</span>
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Experience loop-line overtakes, double-line parallel running, Guard hand signals, and division dispatch.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {SCENARIOS.map((scn) => {
                const done = career.completedScenarios.includes(scn.id);
                return (
                  <div
                    key={scn.id}
                    className="bg-[#121926] border border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-3">
                      <div className="text-xs font-mono text-amber-400">
                        {scn.role.replace(/_/g, ' ')} · {scn.difficulty} · {scn.weather} / {scn.timeOfDay}
                        {done ? ' · COMPLETED' : ''}
                      </div>
                      <h3 className="text-xl font-semibold text-slate-50">{scn.title}</h3>
                      <p className="text-xs text-slate-300 leading-relaxed">{scn.briefing}</p>
                      <ul className="space-y-1 text-xs text-slate-400 pt-2 border-t border-slate-800">
                        {scn.objectives.map((obj, idx) => (
                          <li key={idx}>• {obj}</li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => launchScenario(scn)}
                      className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors flex items-center justify-center gap-2"
                    >
                      <span>Start {scn.role.replace(/_/g, ' ')}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {section === 'TIMETABLE' && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl font-bold text-slate-50 flex items-center gap-2.5">
                  <Clock className="w-7 h-7 text-amber-400" />
                  <span>24-Hour Indian Railways Master Timetable</span>
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  All scheduled trains operate continuously across Morning, Afternoon, Evening, and Night shifts.
                </p>
              </div>
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={trainQuery}
                  onChange={(e) => setTrainQuery(e.target.value)}
                  placeholder="Filter timetable by train # or name..."
                  className="w-full bg-[#121926] border border-slate-700 rounded-xl pl-9 pr-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="space-y-4">
              {filteredTrains.map((tr) => (
                <div
                  key={tr.number}
                  className="bg-[#121926] border border-slate-800 rounded-2xl p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono text-amber-400">
                        {tr.number} · {tr.category} · Priority P{tr.priority} · Loco {tr.defaultLocoId}
                      </div>
                      <h3 className="text-lg font-semibold text-slate-50">{tr.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectTrain(tr.number);
                        onLaunch({
                          ...config,
                          mode: 'TIMETABLE',
                          role: 'LOCO_PILOT',
                          trainNumber: tr.number,
                          locoId: tr.defaultLocoId,
                          routeId: tr.routeId,
                          startKm: tr.timetable[0]?.km || 0,
                        });
                      }}
                      className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                    >
                      Run Scheduled Service
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="py-1.5 pr-4">Station</th>
                          <th className="py-1.5 pr-4">KM</th>
                          <th className="py-1.5 pr-4">Arr</th>
                          <th className="py-1.5 pr-4">Dep</th>
                          <th className="py-1.5">Halt</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tr.timetable.map((stop) => (
                          <tr key={stop.stationCode} className="border-b border-slate-800/50 text-slate-200">
                            <td className="py-1.5 pr-4">
                              {stop.stationName} ({stop.stationCode})
                            </td>
                            <td className="py-1.5 pr-4">{stop.km}</td>
                            <td className="py-1.5 pr-4 text-sky-300">{stop.arrivalTime}</td>
                            <td className="py-1.5 pr-4 text-emerald-300">{stop.departureTime}</td>
                            <td className="py-1.5 text-slate-400">{stop.haltMin}m</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
