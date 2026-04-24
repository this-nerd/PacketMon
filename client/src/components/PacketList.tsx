import React from 'react';
import { format } from 'date-fns';
import { DictEntry } from './PacketDictionary';

export interface Packet {
  id: string;
  direction: 'TX' | 'RX';
  bytes: number[];
  timestamp: number;
  server: string;
}

interface PacketListProps {
  packets: Packet[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  dictionary?: Record<string, DictEntry>;
  highlightDictId?: string | null;
}

export function PacketList({ packets, selectedId, onSelect, dictionary = {}, highlightDictId }: PacketListProps) {
  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden flex flex-col bg-[#0f172a]/90 backdrop-blur-xl border border-slate-700/50 rounded-xl shadow-2xl">
      {/* Sticky Header */}
      <div className="grid grid-cols-[56px_56px_1fr_64px] gap-2 p-3 bg-slate-800/80 sticky top-0 z-10 border-b border-slate-700 shadow-md font-semibold text-xs tracking-wider uppercase text-slate-400">
        <div className="text-center">Dir</div>
        <div className="text-center font-mono">ID</div>
        <div>Name / Time</div>
        <div className="text-right">Size</div>
      </div>
      
      {/* Table Body */}
      <div className="flex-1 divide-y divide-slate-800/50">
        {packets.length === 0 ? (
          <div className="flex items-center justify-center h-40 text-slate-500 italic text-sm">
            Waiting for packets…
          </div>
        ) : (
          packets.map((pkt) => {
            const isSelected = pkt.id === selectedId;
            const isRx = pkt.direction === 'RX';
            const rawId = pkt.bytes[0] ?? 0;
            const dictKey = `0x${rawId.toString(16).toUpperCase().padStart(2, '0')}`;
            const entry = dictionary[dictKey];
            const isHighlighted = highlightDictId === dictKey;

            return (
              <div 
                key={pkt.id} 
                onClick={() => onSelect(pkt.id)}
                className={`grid grid-cols-[56px_56px_1fr_64px] gap-2 p-2 
                  cursor-pointer text-sm font-mono transition-all duration-150 
                  hover:bg-slate-700/40 
                  ${isSelected ? 'bg-cyan-900/40 border-l-4 border-cyan-400' : isHighlighted ? 'bg-indigo-900/30 border-l-4 border-indigo-400' : 'border-l-4 border-transparent'}`}
              >
                {/* Direction badge */}
                <div className="flex items-center justify-center">
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${isRx ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                    {pkt.direction}
                  </span>
                </div>

                {/* Hex ID */}
                <div className="flex items-center justify-center">
                  <span className="text-[11px] font-mono text-indigo-300">{dictKey}</span>
                </div>

                {/* Name + timestamp */}
                <div className="flex flex-col justify-center min-w-0">
                  <span className={`text-[11px] truncate leading-tight ${entry?.name ? 'text-slate-200 font-semibold' : 'text-slate-500 italic'}`}>
                    {entry?.name || 'Unknown'}
                  </span>
                  <span className="text-[10px] text-slate-500 leading-tight">
                    {format(pkt.timestamp, 'HH:mm:ss.SSS')}
                  </span>
                </div>

                {/* Size */}
                <div className="flex items-center justify-end text-slate-400 text-xs">
                  {pkt.bytes.length}B
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
