import React, { useMemo, useState } from 'react';
import { Mic, Radio, Send, Volume2, VolumeX, X } from 'lucide-react';
import { railwayAudio } from '../audio/railwayAudio';
import { resolveActiveTrainIdentity } from '../engine/worldTrafficEngine';
import {
  RadioChannel,
  RadioMessage,
  StaffVoiceRole,
  WorldTrainState,
} from '../types/railway';

interface WalkieTalkieRadioProps {
  messages: RadioMessage[];
  trains: WorldTrainState[];
  selectedTrainId: string | null;
  onSelectTrain: (trainId: string) => void;
  role?: StaffVoiceRole;
  callsign: string;
  stationName: string;
  stationCode: string;
  onSend: (
    channel: RadioChannel,
    text: string,
    priority?: 'NORMAL' | 'URGENT',
    targetTrainNumber?: string,
    targetRole?: StaffVoiceRole
  ) => void;
  onClose?: () => void;
}

const CHANNELS: RadioChannel[] = [
  'CH-1 Platform-Guard',
  'CH-2 Loco Pilot VHF',
  'CH-3 Section Control',
  'CH-9 Emergency',
];

export const WalkieTalkieRadio: React.FC<WalkieTalkieRadioProps> = ({
  messages,
  trains,
  selectedTrainId,
  onSelectTrain,
  role = 'STATION_MASTER',
  callsign,
  stationName,
  stationCode,
  onSend,
  onClose,
}) => {
  const [channel, setChannel] = useState<RadioChannel>('CH-2 Loco Pilot VHF');
  const [draft, setDraft] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [pttActive, setPttActive] = useState(false);
  const [threadScope, setThreadScope] = useState<'SELECTED_TRAIN' | 'STATION_CONTROL'>('SELECTED_TRAIN');

  const selectedTrain = useMemo(
    () => trains.find((t) => t.id === selectedTrainId) || trains[0] || null,
    [trains, selectedTrainId]
  );

  const identity = useMemo(
    () => resolveActiveTrainIdentity(trains, selectedTrain?.trainNumber),
    [trains, selectedTrain?.trainNumber]
  );

  // Separate conversation history strictly isolated per train number (or Station/Control thread)
  const filteredMessages = useMemo(() => {
    if (threadScope === 'STATION_CONTROL' || !identity.valid) {
      return messages.filter((m) => !m.trainNumber || m.role === 'CONTROL_ROOM' || m.role === 'ADJACENT_SM' || m.role === 'MAINTENANCE');
    }
    return messages.filter((m) => m.trainNumber === identity.trainNumber);
  }, [messages, threadScope, identity.valid, identity.trainNumber]);

  const quickPhrases = useMemo(() => {
    if (!identity.valid || !selectedTrain) {
      return [
        `SM ${stationCode} to Section Control: Requesting updated corridor running status, over.`,
        `SM ${stationCode} calling Adjacent SM: Confirming Line Clear status on advance block, over.`,
      ];
    }
    return [
      `SM ${stationCode} to ${identity.trainNumber} (${selectedTrain.locoPilotName}): Home Signal cleared for ${selectedTrain.assignedPlatform}. Proceed per aspect, over.`,
      `SM ${stationCode} to ${identity.trainNumber} (${selectedTrain.locoPilotName}): Hold at Home Signal while priority express clears Main Line, over.`,
      `SM ${stationCode} to ${identity.trainNumber} (${selectedTrain.guardName}): Starter cleared, verify tail lamp & rear brake continuity, over.`,
      `SM ${stationCode} to Section Control: Advising ${identity.trainNumber} (${selectedTrain.name}) ${selectedTrain.direction} running status, over.`,
    ];
  }, [identity.valid, identity.trainNumber, selectedTrain, stationCode]);

  const handleTransmit = (text: string, priority: 'NORMAL' | 'URGENT' = 'NORMAL') => {
    const clean = text.trim();
    if (!clean) return;
    railwayAudio.init();
    railwayAudio.playRadioSquelch(true);
    const targetNum =
      threadScope === 'SELECTED_TRAIN' && identity.valid ? identity.trainNumber : undefined;
    onSend(channel, clean, priority, targetNum);
    if (voiceEnabled) {
      railwayAudio.speakRadio(clean, true, role, callsign, 0);
    }
    setDraft('');
  };

  return (
    <div className="bg-[#0C121E] border border-slate-800 rounded-xl flex flex-col w-full overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#11192A]">
        <div className="flex items-center gap-2.5 min-w-0">
          <Radio className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-100 truncate">
              VHF Railway Walkie-Talkie
            </h3>
            <p className="text-xs text-slate-400 truncate">
              {channel} · {stationName} ({stationCode})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setVoiceEnabled((v) => !v)}
            className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 transition-colors"
            title={voiceEnabled ? 'Mute Radio Voice' : 'Enable Radio Voice'}
          >
            {voiceEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-500" />
            )}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              aria-label="Close radio panel"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Per-Train Conversation Thread Isolation Selector */}
      <div className="p-2.5 bg-[#090E17] border-b border-slate-800 space-y-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setThreadScope('SELECTED_TRAIN')}
            className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors ${
              threadScope === 'SELECTED_TRAIN'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
            }`}
          >
            Per-Train Thread
          </button>
          <button
            type="button"
            onClick={() => setThreadScope('STATION_CONTROL')}
            className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors ${
              threadScope === 'STATION_CONTROL'
                ? 'bg-sky-500 text-slate-950'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
            }`}
          >
            Control / Adjacent SM
          </button>
        </div>

        {threadScope === 'SELECTED_TRAIN' && (
          <div className="space-y-1">
            <select
              value={selectedTrain?.id || ''}
              onChange={(e) => onSelectTrain(e.target.value)}
              aria-label="Select active train conversation thread"
              className="w-full bg-[#11192A] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
            >
              {trains.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {tr.trainNumber} — {tr.name} ({tr.direction}) · {tr.locoPilotName}
                </option>
              ))}
            </select>
            {selectedTrain && (
              <div className="text-[11px] text-slate-400 font-mono flex flex-wrap gap-x-2 px-1">
                <span>Crew: {selectedTrain.locoPilotName} ({selectedTrain.locoPilotShed})</span>
                <span>·</span>
                <span>{selectedTrain.guardName}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Channel Selector */}
      <div className="grid grid-cols-2 gap-1.5 p-2.5 bg-[#0B101A] border-b border-slate-800">
        {CHANNELS.map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => {
              railwayAudio.playRadioSquelch();
              setChannel(ch);
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium text-left truncate transition-colors ${
              channel === ch
                ? ch === 'CH-9 Emergency'
                  ? 'bg-red-600/90 text-white'
                  : 'bg-amber-500 text-slate-950 font-semibold'
                : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {ch}
          </button>
        ))}
      </div>

      {/* Isolated Conversation Feed */}
      <div className="h-56 overflow-y-auto p-3 space-y-2.5 bg-[#080C14]">
        {filteredMessages.length === 0 ? (
          <div className="text-xs text-slate-500 py-8 text-center">
            {threadScope === 'SELECTED_TRAIN'
              ? `No radio history yet for ${identity.displayLabel}. Transmit below to contact ${selectedTrain?.locoPilotName || 'train crew'}.`
              : 'No Control Room / Adjacent Station transmissions recorded yet.'}
          </div>
        ) : (
          filteredMessages.slice(-20).map((m) => (
            <div
              key={m.id}
              className={`p-2.5 rounded-lg border text-xs ${
                m.priority === 'URGENT'
                  ? 'bg-red-950/50 border-red-700/60 text-red-100'
                  : 'bg-[#121927] border-slate-800 text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 mb-1">
                <span className="font-semibold text-amber-400 truncate">
                  {m.sender} · {m.channel}
                </span>
                <span className="font-mono tabular-nums shrink-0">{m.timestamp}</span>
              </div>
              {m.trainNumber && (
                <div className="text-[10px] font-mono text-sky-300 mb-1">
                  Train: {m.trainNumber} – {m.trainName || 'Verified Service'}
                  {m.locationLabel ? ` · ${m.locationLabel}` : ''}
                </div>
              )}
              <p className="leading-relaxed">{m.text}</p>
            </div>
          ))
        )}
      </div>

      {/* Quick Authentic Station Master Radio Protocols */}
      <div className="p-2.5 border-t border-slate-800 bg-[#0F1624] space-y-1.5">
        <p className="text-[11px] font-medium text-slate-400">Quick Station Master Orders</p>
        <div className="space-y-1">
          {quickPhrases.map((phrase, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() =>
                handleTransmit(phrase, channel === 'CH-9 Emergency' ? 'URGENT' : 'NORMAL')
              }
              className="w-full text-left px-2.5 py-1.5 rounded-md bg-slate-800/70 hover:bg-slate-700/80 text-[11px] text-slate-200 transition-colors line-clamp-1"
              title={phrase}
            >
              {phrase}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Input + Push-To-Talk */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleTransmit(draft, channel === 'CH-9 Emergency' ? 'URGENT' : 'NORMAL');
        }}
        className="p-2.5 border-t border-slate-800 bg-[#131B2A] flex items-center gap-2"
      >
        <button
          type="button"
          onPointerDown={() => {
            setPttActive(true);
            railwayAudio.init();
            railwayAudio.playRadioSquelch();
          }}
          onPointerUp={() => {
            setPttActive(false);
            if (draft.trim()) {
              handleTransmit(draft, channel === 'CH-9 Emergency' ? 'URGENT' : 'NORMAL');
            }
          }}
          onPointerLeave={() => setPttActive(false)}
          className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors ${
            pttActive
              ? 'bg-red-600 text-white'
              : 'bg-slate-800 text-amber-400 hover:bg-slate-700'
          }`}
          title="Hold Push-To-Talk"
        >
          <Mic className="w-3.5 h-3.5" />
          <span>PTT</span>
        </button>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={
            threadScope === 'SELECTED_TRAIN' && identity.valid
              ? `Transmit to ${identity.trainNumber}...`
              : 'Transmit to Control / Adjacent SM...'
          }
          className="flex-1 min-w-0 bg-[#0A0F18] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
        />
        <button
          type="submit"
          className="p-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold transition-colors shrink-0"
          aria-label="Send radio message"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
