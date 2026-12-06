import React, { useState } from 'react';
import { Mic, Radio, Send, Volume2, VolumeX, X } from 'lucide-react';
import { railwayAudio } from '../audio/railwayAudio';
import { CareerRole, RadioChannel, RadioMessage } from '../types/railway';

interface WalkieTalkieRadioProps {
  messages: RadioMessage[];
  role: CareerRole;
  callsign: string;
  trainNumber?: string;
  nextStationName?: string;
  onSend: (channel: RadioChannel, text: string, priority?: 'NORMAL' | 'URGENT') => void;
  onClose?: () => void;
}

const CHANNELS: RadioChannel[] = [
  'CH-1 Cab-Guard',
  'CH-2 Station Master',
  'CH-3 Section Control',
  'CH-9 Emergency',
];

export const WalkieTalkieRadio: React.FC<WalkieTalkieRadioProps> = ({
  messages,
  role,
  trainNumber = '12727',
  nextStationName = 'Kazipet Jn',
  onSend,
  onClose,
}) => {
  const [channel, setChannel] = useState<RadioChannel>(
    role === 'STATION_MASTER' ? 'CH-2 Station Master' : 'CH-2 Station Master'
  );
  const [draft, setDraft] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [pttActive, setPttActive] = useState(false);

  const quickPhrases =
    role === 'STATION_MASTER'
      ? [
          `SM ${nextStationName} to ${trainNumber} LP: Home Signal cleared for Main Line. Proceed with caution, over.`,
          `SM ${nextStationName} to ${trainNumber} LP: Hold at Home S-1 for crossing priority Express, over.`,
          `SM ${nextStationName} to ${trainNumber} Guard & LP: Starter Green, All-Right signal given, depart, over.`,
        ]
      : [
          `LP ${trainNumber} calling ${nextStationName} SM: Approaching Home Signal, requesting platform clearance, over.`,
          `LP ${trainNumber} to Guard: Brake Pipe pressure 5.0 kg/cm² stabilized, ready to start, give 2 short horn, over.`,
          `LP ${trainNumber} to Section Control: Crossing restriction observed, proceeding normal speed, over.`,
        ];

  const handleTransmit = (text: string, priority: 'NORMAL' | 'URGENT' = 'NORMAL') => {
    const clean = text.trim();
    if (!clean) return;
    railwayAudio.init();
    railwayAudio.playRadioSquelch();
    onSend(channel, clean, priority);
    if (voiceEnabled) {
      railwayAudio.speakRadio(clean, true);
    }
    setDraft('');
  };

  return (
    <div className="bg-[#0E1420] border border-slate-700/80 rounded-xl shadow-2xl flex flex-col w-full max-w-md overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#141C2B]">
        <div className="flex items-center gap-2.5 min-w-0">
          <Radio className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-100 truncate">VHF Railway Walkie-Talkie</h3>
            <p className="text-xs text-slate-400 truncate">
              {channel} · {role === 'STATION_MASTER' ? 'Control Desk' : `Train ${trainNumber}`}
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
            {voiceEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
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
            className={`px-2.5 py-2 rounded-lg text-xs font-medium text-left truncate transition-colors ${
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

      {/* Transmissions Feed */}
      <div className="h-48 overflow-y-auto p-3 space-y-2.5 bg-[#090D15]">
        {messages.slice(-12).map((m) => (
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
            <p className="leading-relaxed">{m.text}</p>
          </div>
        ))}
      </div>

      {/* Quick Authentic Railway Protocols */}
      <div className="p-2.5 border-t border-slate-800 bg-[#0F1624] space-y-1.5">
        <p className="text-[11px] font-medium text-slate-400">Quick Radio Protocols</p>
        <div className="space-y-1">
          {quickPhrases.map((phrase, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleTransmit(phrase, channel === 'CH-9 Emergency' ? 'URGENT' : 'NORMAL')}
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
          className={`px-3 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors ${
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
          placeholder="Transmit VHF message..."
          className="flex-1 min-w-0 bg-[#0A0F18] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
        />
        <button
          type="submit"
          className="p-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold transition-colors shrink-0"
          aria-label="Send radio message"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
