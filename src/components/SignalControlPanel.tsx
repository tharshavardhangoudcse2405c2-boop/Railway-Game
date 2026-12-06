import React, { useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  GitBranch,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Wrench,
  XCircle,
} from 'lucide-react';
import { KZJ_ROUTES } from '../data/indianRailwaysData';
import { evaluateSignalConditions, getFriendlyCircuitName } from '../engine/worldTrafficEngine';
import {
  InterlockingRoomState,
  OperatingMode,
  SignalAspect,
} from '../types/railway';

interface SignalControlPanelProps {
  interlocking: InterlockingRoomState;
  signalId: string;
  operatingMode: OperatingMode;
  compact?: boolean;
  lastValidationMessage?: { type: 'SUCCESS' | 'ERROR' | 'INFO'; text: string } | null;
  onOneClickAuthorize: (routeId: string) => void;
  onLockRoute: (routeId: string) => void;
  onClearSignal: (signalId: string) => void;
  onSetSignalDanger: (signalId: string) => void;
  onCancelRoute: (routeId: string) => void;
  onAuthorizeCallingOn: (routeId: string) => void;
  onRepairSignalFault: (signalId: string) => void;
}

type InspectTab = 'CONDITIONS' | 'TRACK_AHEAD' | 'POINTS';

export function getFriendlySignalName(
  sig: InterlockingRoomState['signals'][number],
  mode: OperatingMode
): string {
  if (mode === 'ADVANCED') return sig.name;
  switch (sig.id) {
    case 'S1':
      return 'West Home Signal';
    case 'S2':
      return 'East Home Signal';
    case 'S3':
      return 'Platform 3 Departure Signal';
    case 'S4':
      return 'Platform 4 Departure Signal';
    case 'S5':
      return 'Platform 2 Departure Signal';
    case 'S6':
      return 'Platform 1 Departure Signal';
    case 'SH1':
      return 'West Yard Signal';
    case 'SH2':
      return 'East Yard Signal';
    default:
      return sig.beginnerLabel || sig.name;
  }
}

export function formatAspectLabel(aspect: SignalAspect, mode: OperatingMode): string {
  if (mode === 'ADVANCED') {
    if (aspect === 'DOUBLE_YELLOW') return 'DBL YELLOW';
    if (aspect === 'CALLING_ON') return 'C-ON (15)';
    if (aspect === 'SHUNT_PROCEED') return 'SHUNT CLR';
    return aspect;
  }
  switch (aspect) {
    case 'RED':
      return 'RED (Stop)';
    case 'YELLOW':
      return 'YELLOW (Proceed with Caution)';
    case 'DOUBLE_YELLOW':
      return 'YELLOW (Attention · Next Signal Caution)';
    case 'GREEN':
      return 'GREEN (Clear to Go)';
    case 'CALLING_ON':
      return 'YELLOW (Slow Entry · 15 km/h)';
    case 'SHUNT_PROCEED':
      return 'WHITE (Yard Move · 15 km/h)';
  }
}

export function formatSignalTypeLabel(
  type: InterlockingRoomState['signals'][number]['type'],
  mode: OperatingMode
): string {
  if (mode === 'ADVANCED') return type;
  switch (type) {
    case 'HOME':
      return 'Home Signal (Station Entry)';
    case 'STARTER':
      return 'Departure Signal (Platform Exit)';
    case 'ADV_STARTER':
      return 'Main Line Departure Signal';
    case 'DISTANT':
      return 'Approach Signal';
    case 'SHUNT':
      return 'Yard Shunting Signal';
  }
}

export const SignalControlPanel: React.FC<SignalControlPanelProps> = ({
  interlocking,
  signalId,
  operatingMode,
  compact = false,
  lastValidationMessage,
  onOneClickAuthorize,
  onLockRoute,
  onClearSignal,
  onSetSignalDanger,
  onCancelRoute,
  onAuthorizeCallingOn,
  onRepairSignalFault,
}) => {
  const [inspectTab, setInspectTab] = useState<InspectTab>('CONDITIONS');
  const [showAdvancedInfo, setShowAdvancedInfo] = useState(false);

  const sig = interlocking.signals.find((s) => s.id === signalId) || interlocking.signals[0];
  if (!sig) return null;

  const evalResult = evaluateSignalConditions(interlocking, sig.id);
  const sigRoutes = KZJ_ROUTES.filter((r) => r.signalId === sig.id);
  const lockedRoute = sig.lockedRouteId
    ? KZJ_ROUTES.find((r) => r.id === sig.lockedRouteId) || null
    : null;
  const activeRoute = sig.activeRouteId
    ? KZJ_ROUTES.find((r) => r.id === sig.activeRouteId) || null
    : null;
  const currentRoute = activeRoute || lockedRoute;

  const aheadIds = currentRoute ? currentRoute.trackCircuits : sig.aheadCircuits || [];
  const aheadCircuits = aheadIds
    .map((id) => interlocking.circuits.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const occupiedAhead = aheadCircuits.find((c) => c.occupiedBy);
  const blockedAhead = aheadCircuits.find((c) => c.blockedForMaintenance);

  const relevantPointIds = Array.from(
    new Set(sigRoutes.flatMap((r) => Object.keys(r.requiredPoints)))
  );
  const relevantPoints = relevantPointIds
    .map((id) => interlocking.points.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const isCleared = sig.aspect !== 'RED';

  const clearanceLabel = sig.faulted
    ? operatingMode === 'BEGINNER'
      ? 'Needs Repair'
      : 'Faulted · Repair or Calling-On Required'
    : isCleared
    ? operatingMode === 'BEGINNER'
      ? 'Signal Given · Train May Proceed'
      : 'Signal Cleared for Movement'
    : lockedRoute
    ? operatingMode === 'BEGINNER'
      ? 'Train Path Ready · Waiting for Signal'
      : 'Route Locked · Awaiting Signal Clearance'
    : operatingMode === 'BEGINNER'
    ? 'Stopped (Red)'
    : 'At Danger (Red) · No Route Locked';

  return (
    <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-3.5 space-y-3 text-xs">
      {/* Signal Header + Multi-Aspect Lamp Preview */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] text-amber-400 font-medium">
            {formatSignalTypeLabel(sig.type, operatingMode)}
          </div>
          <h3 className="font-display text-lg font-bold text-slate-50 leading-snug">
            {getFriendlySignalName(sig, operatingMode)}
          </h3>
          {operatingMode === 'ADVANCED' && (
            <div className="text-[11px] text-slate-400">
              {sig.locationLabel || 'Station Interlocking Yard'} · Code:{' '}
              <span className="font-mono text-slate-300">{sig.id}</span>
            </div>
          )}
        </div>

        {/* Realistic Aspect Lamp Mast */}
        <div
          className="shrink-0 bg-[#070B12] border border-slate-700 rounded-lg px-2 py-1.5 flex items-center gap-1.5"
          title={formatAspectLabel(sig.aspect, operatingMode)}
        >
          {sig.type === 'SHUNT' ? (
            <>
              <span
                className={`w-3 h-3 rounded-full border border-slate-700 ${
                  sig.aspect === 'SHUNT_PROCEED' ? 'bg-slate-100' : 'bg-red-500'
                }`}
              />
              <span className="font-mono text-[10px] text-slate-200 font-bold">
                {sig.aspect === 'SHUNT_PROCEED' ? 'GO' : 'STOP'}
              </span>
            </>
          ) : (
            <>
              <span
                className={`w-2.5 h-2.5 rounded-full border border-slate-700 ${
                  sig.aspect === 'GREEN' ? 'bg-emerald-500' : 'bg-slate-800'
                }`}
              />
              <span
                className={`w-2.5 h-2.5 rounded-full border border-slate-700 ${
                  sig.aspect === 'DOUBLE_YELLOW' ? 'bg-amber-400' : 'bg-slate-800'
                }`}
              />
              <span
                className={`w-2.5 h-2.5 rounded-full border border-slate-700 ${
                  sig.aspect === 'YELLOW' || sig.aspect === 'DOUBLE_YELLOW'
                    ? 'bg-amber-400'
                    : 'bg-slate-800'
                }`}
              />
              <span
                className={`w-2.5 h-2.5 rounded-full border border-slate-700 ${
                  sig.aspect === 'RED' ? 'bg-red-500' : 'bg-slate-800'
                }`}
              />
              {sig.callingOnActive && (
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400 border border-sky-200" />
              )}
            </>
          )}
        </div>
      </div>

      {/* Simple Summary Card */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 bg-[#090E18] border border-slate-800 rounded-lg p-2.5 text-[11px]">
        <div className="col-span-2">
          <span className="text-slate-400">Signal Light: </span>
          <strong
            className={
              sig.faulted
                ? 'text-orange-400'
                : sig.aspect === 'GREEN'
                ? 'text-emerald-400'
                : sig.aspect === 'RED'
                ? 'text-red-400'
                : sig.aspect === 'CALLING_ON' || sig.aspect === 'SHUNT_PROCEED'
                ? 'text-sky-300'
                : 'text-amber-300'
            }
          >
            {sig.faulted ? 'Signal Needs Repair' : formatAspectLabel(sig.aspect, operatingMode)}
          </strong>
        </div>

        <div>
          <span className="text-slate-400">Track Ahead: </span>
          <span
            className={
              blockedAhead
                ? 'text-slate-300 font-semibold'
                : occupiedAhead
                ? 'text-red-400 font-semibold'
                : 'text-emerald-400 font-semibold'
            }
          >
            {blockedAhead
              ? 'Closed'
              : occupiedAhead
              ? operatingMode === 'BEGINNER'
                ? `Track in Use (${occupiedAhead.occupiedBy})`
                : `OCC (${occupiedAhead.occupiedBy})`
              : operatingMode === 'BEGINNER'
              ? 'Track Free'
              : 'CLEAR'}
          </span>
        </div>

        <div>
          <span className="text-slate-400">Status: </span>
          <span className="text-slate-100 font-medium">{clearanceLabel}</span>
        </div>

        {operatingMode === 'ADVANCED' && (
          <>
            <div className="col-span-2">
              <span className="text-slate-400">Next Section: </span>
              <span className="text-slate-100 font-mono">
                {aheadCircuits.map((c) => c.label).join(', ') || 'Yard'}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Route Lock: </span>
              <span className="inline-flex items-center gap-1 font-mono text-slate-100">
                {lockedRoute ? (
                  <>
                    <Lock className="w-3 h-3 text-amber-400" />
                    <span>Locked</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3 h-3 text-slate-400" />
                    <span>Unlocked</span>
                  </>
                )}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Points: </span>
              <span className="font-mono text-slate-100">
                {relevantPoints.length === 0
                  ? 'Direct'
                  : relevantPoints
                      .map(
                        (p) =>
                          `${p.id}:${p.position === 'NORMAL' ? 'N' : 'R'}${
                            p.faulted || p.detectionVerified === false ? '!' : '✓'
                          }`
                      )
                      .join(' ')}
              </span>
            </div>
          </>
        )}
      </div>

      {/* BEGINNER MODE: ONE-CLICK RELAXING CONTROLS */}
      {operatingMode === 'BEGINNER' ? (
        <div className="space-y-2">
          <div className="text-[11px] text-slate-300 leading-snug">
            {sig.faulted
              ? 'This signal has a lamp problem. Click Fix Signal below, or Allow Slow Entry (15 km/h).'
              : isCleared
              ? 'This signal is already open! The AI train will proceed safely.'
              : sig.type === 'HOME'
              ? 'Pick a platform below to automatically check the track, align the track direction, and give the Entry Signal:'
              : sig.type === 'SHUNT'
              ? 'Click below to safely move a train into the yard siding:'
              : 'Click below to automatically check the exit track and send the train on its way:'}
          </div>

          <div className="flex flex-col gap-2">
            {sigRoutes.map((rt) => {
              const activeOnThis = sig.activeRouteId === rt.id && isCleared;
              const label =
                sig.type === 'HOME'
                  ? `Give Entry Signal → ${rt.platform?.replace('PF-', 'Platform ') || 'Station'}`
                  : sig.type === 'SHUNT'
                  ? `Allow Yard Move → ${rt.platform?.replace('PF-', 'Platform ') || 'Siding'}`
                  : `Send Train (${rt.beginnerLabel?.replace('Departure Route: ', '') || rt.label})`;
              return (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => onOneClickAuthorize(rt.id)}
                  className={`w-full py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                    activeOnThis
                      ? 'bg-emerald-700 text-white'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </span>
                  <span className="text-[11px] font-semibold shrink-0">
                    {activeOnThis ? 'Active' : '1-Click'}
                  </span>
                </button>
              );
            })}
          </div>

          {isCleared && (
            <button
              type="button"
              onClick={() =>
                currentRoute ? onCancelRoute(currentRoute.id) : onSetSignalDanger(sig.id)
              }
              className="w-full py-2 px-3 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <AlertOctagon className="w-3.5 h-3.5" />
              <span>Set Signal Back to Red (Stop)</span>
            </button>
          )}

          {sig.faulted && (
            <div className="space-y-1.5 pt-1 border-t border-slate-800">
              <button
                type="button"
                onClick={() => onRepairSignalFault(sig.id)}
                className="w-full py-2 px-3 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Fix Signal Now</span>
              </button>
              {sig.type === 'HOME' && (
                <div className="grid grid-cols-2 gap-1.5">
                  {sigRoutes.map((rt) => (
                    <button
                      key={rt.id}
                      type="button"
                      onClick={() => onAuthorizeCallingOn(rt.id)}
                      className="py-1.5 px-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold"
                    >
                      Allow Slow Entry ({rt.platform?.replace('PF-', 'PF ')})
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* ADVANCED MODE: TWO-STAGE ROUTE LOCKING & EXPLICIT SIGNAL CLEARANCE */
        <div className="space-y-2">
          {!lockedRoute && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-300">
                Step 1 — Lock Associated Route Before Clearing Signal:
              </div>
              <div className="flex flex-col gap-1.5">
                {sigRoutes.map((rt) => (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() => onLockRoute(rt.id)}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-[#131C2E] hover:bg-amber-500 hover:text-slate-950 border border-slate-700 text-slate-100 text-[11px] font-semibold flex items-center justify-between gap-2 transition-colors"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <GitBranch className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{rt.label}</span>
                    </span>
                    <span className="font-mono text-[10px] shrink-0">Lock Route</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onClearSignal(sig.id)}
              className="sm:col-span-2 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {isCleared ? 'Re-Verify & Update Signal Aspect' : 'Request Signal Clearance'}
              </span>
            </button>

            <button
              type="button"
              disabled={!isCleared}
              onClick={() => onSetSignalDanger(sig.id)}
              className={`py-1.5 px-2.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors ${
                isCleared
                  ? 'bg-red-600 hover:bg-red-500 text-white'
                  : 'bg-slate-800/60 text-slate-500 cursor-not-allowed'
              }`}
            >
              <AlertOctagon className="w-3.5 h-3.5" />
              <span>Set Signal to Danger</span>
            </button>

            <button
              type="button"
              disabled={!lockedRoute}
              onClick={() => lockedRoute && onCancelRoute(lockedRoute.id)}
              className={`py-1.5 px-2.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors ${
                lockedRoute
                  ? 'bg-slate-700 hover:bg-slate-600 text-slate-100'
                  : 'bg-slate-800/60 text-slate-500 cursor-not-allowed'
              }`}
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Cancel Route</span>
            </button>
          </div>

          {sig.faulted && (
            <div className="space-y-1.5 pt-1 border-t border-slate-800">
              <button
                type="button"
                onClick={() => onRepairSignalFault(sig.id)}
                className="w-full py-1.5 px-3 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-bold flex items-center justify-center gap-1.5"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Dispatch S&T Repair ({sig.id})</span>
              </button>
              {sig.type === 'HOME' && (
                <div className="grid grid-cols-2 gap-1.5">
                  {sigRoutes.map((rt) => (
                    <button
                      key={rt.id}
                      type="button"
                      onClick={() => onAuthorizeCallingOn(rt.id)}
                      className="py-1.5 px-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold"
                    >
                      Calling-On ({rt.platform})
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Live Validation / Feedback Result */}
      {lastValidationMessage && (
        <div
          className={`px-2.5 py-2 rounded-lg border text-[11px] leading-snug ${
            lastValidationMessage.type === 'ERROR'
              ? 'bg-red-950/50 border-red-700/80 text-red-100'
              : lastValidationMessage.type === 'SUCCESS'
              ? 'bg-emerald-950/50 border-emerald-700/80 text-emerald-100'
              : 'bg-[#121A2B] border-slate-700 text-slate-200'
          }`}
        >
          {lastValidationMessage.text}
        </div>
      )}

      {/* In Beginner Mode, tuck technical inspection behind an optional "Advanced Information" toggle */}
      {operatingMode === 'BEGINNER' && (
        <button
          type="button"
          onClick={() => setShowAdvancedInfo((v) => !v)}
          className="w-full pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400 hover:text-slate-200"
        >
          <span>Advanced Information (Technical Safety Checks)</span>
          {showAdvancedInfo ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      )}

      {(operatingMode === 'ADVANCED' || showAdvancedInfo) && (
        <div className="pt-1 border-t border-slate-800 space-y-2">
          {operatingMode === 'BEGINNER' && (
            <div className="text-[11px] text-slate-400 font-mono">
              Signal ID: {sig.id} · Route: {currentRoute?.id || 'None'}
            </div>
          )}

          <div className="grid grid-cols-3 gap-1 bg-[#090E18] border border-slate-800 rounded-lg p-0.5 text-[10px]">
            {(
              [
                ['CONDITIONS', operatingMode === 'BEGINNER' ? 'Safety Checks' : 'Signal Conditions'],
                ['TRACK_AHEAD', 'Track Ahead'],
                ['POINTS', operatingMode === 'BEGINNER' ? 'Track Direction' : 'Point Status'],
              ] as Array<[InspectTab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setInspectTab(id)}
                className={`py-1 px-1.5 rounded font-semibold transition-colors ${
                  inspectTab === id
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {inspectTab === 'CONDITIONS' && (
            <div className={`space-y-1.5 ${compact ? 'max-h-40 overflow-y-auto pr-0.5' : ''}`}>
              {evalResult.checks.map((chk) => (
                <div
                  key={chk.id}
                  className="flex items-start gap-2 bg-[#090E18] border border-slate-800/80 rounded-lg p-2 text-[11px]"
                >
                  {chk.passed ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-100">{chk.label}</div>
                    <div className="text-slate-400 leading-snug">{chk.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {inspectTab === 'TRACK_AHEAD' && (
            <div className="space-y-1.5">
              {aheadCircuits.map((tc) => (
                <div
                  key={tc.id}
                  className="flex items-center justify-between gap-2 bg-[#090E18] border border-slate-800/80 rounded-lg p-2 text-[11px]"
                >
                  <div>
                    <div className="font-mono font-semibold text-slate-100">
                      {operatingMode === 'BEGINNER'
                        ? getFriendlyCircuitName(tc.id, tc.label)
                        : tc.label}
                    </div>
                    <div className="text-slate-400">
                      {tc.blockedForMaintenance
                        ? tc.blockReason || 'Maintenance Block'
                        : tc.occupiedBy
                        ? `In use by Train ${tc.occupiedBy}`
                        : tc.lockedRouteId
                        ? 'Train path reserved'
                        : 'Free for trains'}
                    </div>
                  </div>
                  <span
                    className={`font-mono font-bold ${
                      tc.blockedForMaintenance
                        ? 'text-slate-400'
                        : tc.occupiedBy
                        ? 'text-red-400'
                        : tc.lockedRouteId
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    {tc.blockedForMaintenance
                      ? 'CLOSED'
                      : tc.occupiedBy
                      ? operatingMode === 'BEGINNER'
                        ? 'IN USE'
                        : 'OCCUPIED'
                      : tc.lockedRouteId
                      ? 'READY'
                      : 'FREE'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {inspectTab === 'POINTS' && (
            <div className="space-y-1.5">
              {relevantPoints.length === 0 ? (
                <div className="text-[11px] text-slate-400 p-2 bg-[#090E18] rounded-lg">
                  No track switches required ahead of this signal.
                </div>
              ) : (
                relevantPoints.map((pt) => (
                  <div
                    key={pt.id}
                    className="flex items-center justify-between gap-2 bg-[#090E18] border border-slate-800/80 rounded-lg p-2 text-[11px]"
                  >
                    <div>
                      <div className="font-semibold text-slate-100">
                        {operatingMode === 'BEGINNER' && pt.beginnerLabel
                          ? pt.beginnerLabel
                          : pt.name}
                      </div>
                      <div className="text-slate-400 font-mono">
                        {pt.position === 'NORMAL' ? 'Straight (Main)' : 'Turn to Loop'} ·{' '}
                        {pt.lockedByRouteId ? 'Path Ready' : 'Unlocked'}
                      </div>
                    </div>
                    <span
                      className={`font-mono font-bold ${
                        pt.faulted || pt.detectionVerified === false
                          ? 'text-orange-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {pt.faulted || pt.detectionVerified === false ? 'NEEDS REPAIR' : 'READY'}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
