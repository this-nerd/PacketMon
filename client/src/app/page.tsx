"use client";

import React, { useEffect, useState, useRef } from 'react';
import io from 'socket.io-client';
import { Packet, PacketList } from '@/components/PacketList';
import { HexViewer } from '@/components/HexViewer';
import { PacketDictionary, DictEntry } from '@/components/PacketDictionary';
import { Activity, Trash2, Power, WifiOff, BookOpen } from 'lucide-react';

export default function Home() {
  const [packets, setPackets] = useState<Packet[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [isCapturing, setIsCapturing] = useState(true);
  const [dictionary, setDictionary] = useState<Record<string, DictEntry>>({});
  const [showDict, setShowDict] = useState(true);
  const [highlightDictId, setHighlightDictId] = useState<string | null>(null);
  const [activePorts, setActivePorts] = useState<number[]>([]);

  const socketRef = useRef<any>(null);

  useEffect(() => {
    const socket = io('http://localhost:3001');
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('packet', (data: Packet) => {
      if (!isCapturing) return;
      setPackets((prev) => {
        const updated = [data, ...prev];
        if (updated.length > 2000) updated.pop();
        return updated;
      });
    });

    socket.on('dict_updated', (dict: Record<string, DictEntry>) => {
      setDictionary(dict);
    });

    socket.on('active_ports', (ports: number[]) => {
      setActivePorts(ports);
    });

    return () => { socket.disconnect(); };
  }, [isCapturing]);

  const selectedPacket = packets.find(p => p.id === selectedId);

  // ── Dictionary CRUD ────────────────────────────────────────────────────────
  async function handleUpdateEntry(id: string, entry: DictEntry) {
    await fetch(`http://localhost:3001/api/dict/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
  }

  async function handleDeleteEntry(id: string) {
    await fetch(`http://localhost:3001/api/dict/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  // selected packet's dict key
  const selectedDictKey = selectedPacket
    ? `0x${selectedPacket.bytes[0].toString(16).toUpperCase().padStart(2, '0')}`
    : null;

  return (
    <main className="flex h-screen bg-gradient-to-br from-[#020617] to-[#0f172a] text-slate-200 overflow-hidden font-sans">
      
      {/* Sidebar */}
      <aside className="w-16 h-full flex flex-col items-center py-6 bg-[#0B0F19]/80 border-r border-slate-800 backdrop-blur-2xl shadow-2xl z-20">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.5)] mb-8">
          <Activity className="text-white w-6 h-6" />
        </div>

        <div className="flex flex-col gap-6 mt-4">
          <button 
            className={`p-3 rounded-xl transition-all duration-300 ${connected ? 'text-emerald-400 bg-emerald-400/10 shadow-[0_0_15px_rgba(52,211,153,0.2)]' : 'text-slate-500 hover:text-slate-300'}`}
            title={connected ? "Backend Connected" : "Backend Disconnected"}
          >
            {connected ? <Power className="w-6 h-6" /> : <WifiOff className="w-6 h-6" />}
          </button>

          <button
            onClick={() => setShowDict(v => !v)}
            className={`p-3 rounded-xl transition-all duration-300 ${showDict ? 'text-indigo-400 bg-indigo-400/10' : 'text-slate-500 hover:text-slate-300'}`}
            title="Toggle Packet Dictionary"
          >
            <BookOpen className="w-6 h-6" />
          </button>
          
          <button 
            onClick={() => setPackets([])}
            className="p-3 text-slate-400 hover:text-rose-400 hover:bg-rose-400/10 rounded-xl transition-all duration-300"
            title="Clear captured packets"
          >
            <Trash2 className="w-6 h-6" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col h-full bg-[#030712] relative min-w-0">
        <div className="absolute top-0 left-0 w-full h-96 bg-cyan-900/10 blur-[150px] -z-10 rounded-full" />
        
        {/* Header */}
        <header className="h-16 flex items-center px-6 border-b border-slate-800/60 bg-[#0B0F19]/50 backdrop-blur-md justify-between shrink-0">
          <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-indigo-400 tracking-wide">
            PacketMon <span className="text-xs text-slate-500 ml-2 font-normal">v1.0.0</span>
          </h1>
          <div className="flex items-center gap-4 text-sm">
            <button
              onClick={() => setIsCapturing(v => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${isCapturing ? 'bg-rose-500/20 text-rose-400 hover:bg-rose-500/30' : 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'}`}
            >
              {isCapturing ? '⏸ Pause' : '▶ Resume'}
            </button>
            <div className="font-medium text-slate-400">
              <span className="text-cyan-400 text-lg mr-1 font-mono">{packets.length}</span> packets
            </div>
          </div>
        </header>

        {/* Workspace — 3 columns */}
        <div className="flex-1 flex overflow-hidden p-4 gap-4 min-h-0">
          {/* Packet List */}
          <div className={`h-full flex flex-col relative z-10 transition-all ${showDict ? 'w-[30%]' : 'w-[40%]'}`}>
            <div className="absolute -inset-1 bg-gradient-to-br from-indigo-500/20 to-purple-500/20 rounded-xl blur-lg -z-10" />
            <PacketList 
              packets={packets} 
              selectedId={selectedId} 
              onSelect={setSelectedId}
              dictionary={dictionary}
              highlightDictId={highlightDictId}
            />
          </div>

          {/* Hex Viewer */}
          <div className={`h-full flex flex-col relative z-10 transition-all ${showDict ? 'w-[35%]' : 'w-[60%]'}`}>
            <div className="absolute -inset-1 bg-gradient-to-br from-cyan-500/20 to-emerald-500/20 rounded-xl blur-lg -z-10" />
            <div className="flex-1 rounded-xl overflow-hidden shadow-2xl ring-1 ring-slate-800">
              <HexViewer 
                bytes={selectedPacket?.bytes || []} 
                direction={selectedPacket?.direction}
                activePorts={activePorts}
                onInject={(bytes, direction, port) => {
                  socketRef.current?.emit('inject_packet', { bytes, direction, port });
                }}
              />
            </div>
          </div>

          {/* Packet Dictionary */}
          {showDict && (
            <div className="w-[35%] h-full flex flex-col relative z-10">
              <div className="absolute -inset-1 bg-gradient-to-br from-violet-500/20 to-indigo-500/20 rounded-xl blur-lg -z-10" />
              <PacketDictionary
                dictionary={dictionary}
                onUpdate={handleUpdateEntry}
                onDelete={handleDeleteEntry}
                highlightId={highlightDictId ?? selectedDictKey}
                onHighlight={setHighlightDictId}
              />
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
