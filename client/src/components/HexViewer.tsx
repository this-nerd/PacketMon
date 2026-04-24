import React, { useState, useEffect, useRef } from 'react';
import { Play, Edit3, X } from 'lucide-react';

interface HexViewerProps {
  bytes: number[];
  direction?: 'TX' | 'RX';
  activePorts?: number[];
  onInject?: (bytes: number[], direction: 'TX' | 'RX', port: number) => void;
}

const PORT_LABELS: Record<number, string> = {
  2106: 'Login',
  7777: 'Game',
  7778: 'Chat',
};

export function HexViewer({ bytes, direction, activePorts = [], onInject }: HexViewerProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState('');
  const [targetPort, setTargetPort] = useState(7777);
  const [injected, setInjected] = useState(false);
  const injectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastInjectRef = useRef<number>(0);

  useEffect(() => {
    if (!isEditing) {
      setEditText(bytes ? bytes.map(b => b.toString(16).padStart(2, '0').toUpperCase()).join(' ') : '');
    }
  }, [bytes, isEditing]);

  if (!bytes || bytes.length === 0) {
    return (
      <div className="flex items-center justify-center h-full w-full text-slate-500 italic bg-[#0B0F19]/50">
        Select a packet to view its hex dump.
      </div>
    );
  }

  const handleInject = () => {
    if (!onInject) return;

    // Debounce: ignore if fired within 500ms of last inject
    const now = Date.now();
    if (now - lastInjectRef.current < 500) return;
    lastInjectRef.current = now;

    try {
      const parts = editText.split(/\s+/).filter(Boolean);
      const newBytes = parts.map(p => parseInt(p, 16));
      if (newBytes.some(isNaN)) {
        alert("Invalid hex format.");
        return;
      }
      onInject(newBytes, direction || 'TX', targetPort);

      // Visual feedback flash
      setInjected(true);
      if (injectTimeoutRef.current) clearTimeout(injectTimeoutRef.current);
      injectTimeoutRef.current = setTimeout(() => setInjected(false), 800);
    } catch {
      alert("Error parsing packet.");
    }
  };

  const lines = [];
  for (let i = 0; i < bytes.length; i += 16) {
    const chunk = bytes.slice(i, i + 16);
    const hex = chunk.map(b => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
    const ascii = chunk.map(b => (b >= 32 && b <= 126) ? String.fromCharCode(b) : '.').join('');
    const offset = i.toString(16).padStart(8, '0').toUpperCase();
    lines.push({ offset, hex, ascii });
  }

  return (
    <div className="flex flex-col h-full bg-[#0B0F19]/80 rounded-md shadow-inner border border-slate-700/50">
      
      {/* Tool Bar */}
      <div className="flex items-center justify-between p-3 flex-shrink-0 border-b border-slate-700/50 bg-slate-800/30">
        <h3 className="text-sm font-semibold tracking-wider text-slate-300">HEX INSPECTOR</h3>
        <div className="flex items-center gap-2">
          {/* Port selector */}
          <select
            value={targetPort}
            onChange={e => setTargetPort(Number(e.target.value))}
            className="bg-slate-900 border border-slate-700 text-slate-300 text-xs rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-cyan-500"
          >
            {[2106, 7777, 7778].map(p => (
              <option key={p} value={p} disabled={activePorts.length > 0 && !activePorts.includes(p)}>
                {PORT_LABELS[p]} ({p}){activePorts.includes(p) ? ' ●' : ''}
              </option>
            ))}
          </select>

          {isEditing ? (
            <button
              onClick={() => setIsEditing(false)}
              className="p-1.5 rounded bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors"
              title="Cancel Edit"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={() => setIsEditing(true)}
              className="p-1.5 rounded bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/40 transition-colors"
              title="Edit Data"
            >
              <Edit3 className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={handleInject}
            className={`flex items-center gap-2 px-3 py-1.5 rounded font-bold transition-all shadow-[0_0_10px_rgba(34,211,238,0.3)] ml-1 ${
              injected
                ? 'bg-emerald-500 text-white border border-emerald-400 scale-95'
                : 'bg-cyan-500 text-slate-900 border border-cyan-400 hover:bg-cyan-400'
            }`}
            title={`Inject this packet to port ${targetPort}`}
          >
            <Play className="w-4 h-4" />
            <span>{injected ? 'SENT ✓' : `INJECT ${direction || ''}`}</span>
          </button>
        </div>
      </div>
      
      {/* Scrollable Content */}
      <div className="flex-1 overflow-auto p-4 font-mono text-sm tracking-widest text-[#a8b2d1]">
        {isEditing ? (
          <textarea
            className="w-full h-full bg-[#030712] text-emerald-400 p-4 rounded outline-none resize-none leading-relaxed tracking-widest font-mono shadow-inner border border-slate-800 focus:border-emerald-500/50 transition-colors"
            value={editText}
            onChange={e => setEditText(e.target.value)}
            spellCheck={false}
          />
        ) : (
          <div className="min-w-fit pr-4 pb-4">
            {lines.map((line, idx) => (
              <div key={idx} className="flex items-center mb-1 hover:bg-slate-800/80 rounded px-2 transition-colors cursor-default group">
                <span className="text-[#64ffda] opacity-70 group-hover:opacity-100 mr-4 select-none flex-shrink-0">{line.offset}</span>
                <span className="text-slate-300 mr-4 w-[430px] flex-shrink-0 inline-block whitespace-pre">{line.hex.padEnd(47, ' ')}</span>
                <span className="text-[#f8f8f2] flex-shrink-0">{line.ascii}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
