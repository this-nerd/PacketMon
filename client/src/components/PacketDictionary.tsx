"use client";

import React, { useState } from 'react';
import { BookOpen, Tag, Edit2, Check, X, Trash2, Plus } from 'lucide-react';

export interface DictEntry {
  name: string;
  description: string;
  direction: 'RX' | 'TX' | 'BOTH';
  tags: string[];
}

interface PacketDictionaryProps {
  dictionary: Record<string, DictEntry>;
  onUpdate: (id: string, entry: DictEntry) => void;
  onDelete: (id: string) => void;
  highlightId?: string | null; // hex key like "0x30"
  onHighlight?: (id: string | null) => void;
}

const TAG_COLORS: Record<string, string> = {
  handshake: 'bg-violet-500/20 text-violet-300',
  crypto:    'bg-purple-500/20 text-purple-300',
  battle:    'bg-rose-500/20 text-rose-300',
  encounter: 'bg-amber-500/20 text-amber-300',
  auth:      'bg-orange-500/20 text-orange-300',
  login:     'bg-orange-500/20 text-orange-300',
  movement:  'bg-sky-500/20 text-sky-300',
  chat:      'bg-teal-500/20 text-teal-300',
  world:     'bg-emerald-500/20 text-emerald-300',
};

function tagColor(tag: string) {
  return TAG_COLORS[tag.toLowerCase()] ?? 'bg-slate-600/40 text-slate-300';
}

export function PacketDictionary({ dictionary, onUpdate, onDelete, highlightId, onHighlight }: PacketDictionaryProps) {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<DictEntry | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [newId, setNewId] = useState('');

  const entries = Object.entries(dictionary)
    .filter(([id, e]) => {
      const q = search.toLowerCase();
      return (
        id.toLowerCase().includes(q) ||
        e.name.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.tags.some(t => t.toLowerCase().includes(q))
      );
    })
    .sort(([a], [b]) => parseInt(a, 16) - parseInt(b, 16));

  function startEdit(id: string, entry: DictEntry) {
    setEditingId(id);
    setEditDraft({ ...entry });
  }

  function cancelEdit() {
    setEditingId(null);
    setEditDraft(null);
  }

  function commitEdit(id: string) {
    if (editDraft) onUpdate(id, editDraft);
    setEditingId(null);
    setEditDraft(null);
  }

  function handleAddNew() {
    const key = newId.startsWith('0x') ? newId.toUpperCase() : `0x${parseInt(newId, 16).toString(16).toUpperCase().padStart(2, '0')}`;
    onUpdate(key, { name: '', description: '', direction: 'BOTH', tags: [] });
    setAddingNew(false);
    setNewId('');
    setEditingId(key);
    setEditDraft({ name: '', description: '', direction: 'BOTH', tags: [] });
  }

  return (
    <div className="w-full h-full flex flex-col bg-[#0f172a]/90 backdrop-blur-xl border border-slate-700/50 rounded-xl shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3 bg-slate-800/80 border-b border-slate-700 shrink-0">
        <BookOpen className="w-4 h-4 text-indigo-400" />
        <span className="text-xs font-bold tracking-wider uppercase text-slate-300">Packet Dictionary</span>
        <span className="ml-auto text-xs text-slate-500 font-mono">{Object.keys(dictionary).length} entries</span>
        <button
          onClick={() => setAddingNew(true)}
          className="ml-2 p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-400/10 transition-all"
          title="Add new entry"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Search */}
      <div className="px-3 py-2 border-b border-slate-800 shrink-0">
        <input
          className="w-full bg-slate-900/70 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500/60"
          placeholder="Search ID, name, tag…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Add new banner */}
      {addingNew && (
        <div className="flex items-center gap-2 px-3 py-2 bg-emerald-900/20 border-b border-emerald-700/40 shrink-0">
          <span className="text-xs text-slate-400">Packet ID:</span>
          <input
            autoFocus
            className="w-24 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-slate-200 font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500"
            placeholder="0x30"
            value={newId}
            onChange={e => setNewId(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAddNew()}
          />
          <button onClick={handleAddNew} className="p-1 rounded text-emerald-400 hover:bg-emerald-400/20"><Check className="w-3.5 h-3.5" /></button>
          <button onClick={() => { setAddingNew(false); setNewId(''); }} className="p-1 rounded text-slate-400 hover:bg-slate-400/20"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Entry list */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
        {entries.length === 0 ? (
          <div className="flex items-center justify-center h-24 text-slate-500 text-xs italic">No entries match.</div>
        ) : (
          entries.map(([id, entry]) => {
            const isEditing = editingId === id;
            const isHighlighted = highlightId === id;
            return (
              <div
                key={id}
                className={`px-3 py-2 transition-all cursor-pointer ${isHighlighted ? 'bg-indigo-900/30 border-l-2 border-indigo-400' : 'hover:bg-slate-800/30 border-l-2 border-transparent'}`}
                onClick={() => onHighlight?.(isHighlighted ? null : id)}
              >
                {isEditing && editDraft ? (
                  <div className="space-y-1.5" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-indigo-300 w-14 shrink-0">{id}</span>
                      <input
                        autoFocus
                        className="flex-1 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        placeholder="Packet name"
                        value={editDraft.name}
                        onChange={e => setEditDraft({ ...editDraft, name: e.target.value })}
                      />
                      <select
                        className="bg-slate-900 border border-slate-600 rounded px-1 py-1 text-xs text-slate-300 focus:outline-none"
                        value={editDraft.direction}
                        onChange={e => setEditDraft({ ...editDraft, direction: e.target.value as any })}
                      >
                        <option>RX</option>
                        <option>TX</option>
                        <option>BOTH</option>
                      </select>
                    </div>
                    <textarea
                      className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
                      rows={2}
                      placeholder="Description…"
                      value={editDraft.description}
                      onChange={e => setEditDraft({ ...editDraft, description: e.target.value })}
                    />
                    <input
                      className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      placeholder="Tags (comma-separated): battle, encounter, auth…"
                      value={editDraft.tags.join(', ')}
                      onChange={e => setEditDraft({ ...editDraft, tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean) })}
                    />
                    <div className="flex justify-end gap-1 pt-0.5">
                      <button onClick={() => commitEdit(id)} className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-indigo-600/40 text-indigo-300 hover:bg-indigo-600/60"><Check className="w-3 h-3" />Save</button>
                      <button onClick={cancelEdit}               className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-slate-700/40 text-slate-400 hover:bg-slate-700/60"><X className="w-3 h-3" />Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2">
                    <span className="font-mono text-[11px] text-indigo-300 w-14 shrink-0 pt-0.5">{id}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-xs font-semibold ${entry.name ? 'text-slate-200' : 'text-slate-600 italic'}`}>
                          {entry.name || 'Unknown'}
                        </span>
                        {entry.direction !== 'BOTH' && (
                          <span className={`text-[10px] px-1.5 rounded-full font-bold ${entry.direction === 'RX' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                            {entry.direction}
                          </span>
                        )}
                        {entry.tags.map(t => (
                          <span key={t} className={`text-[10px] px-1.5 rounded-full flex items-center gap-0.5 ${tagColor(t)}`}>
                            <Tag className="w-2.5 h-2.5" />{t}
                          </span>
                        ))}
                      </div>
                      {entry.description && (
                        <p className="text-[11px] text-slate-500 mt-0.5 leading-snug truncate">{entry.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 hover:opacity-100 [div:hover_>_&]:opacity-100 self-start">
                      <button onClick={e => { e.stopPropagation(); startEdit(id, entry); }} className="p-1 rounded text-slate-500 hover:text-indigo-400 hover:bg-indigo-400/10 transition-all" title="Edit">
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button onClick={e => { e.stopPropagation(); onDelete(id); }} className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-400/10 transition-all" title="Delete">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
