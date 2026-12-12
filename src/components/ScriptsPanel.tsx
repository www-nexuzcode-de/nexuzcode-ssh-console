import React, { useMemo, useState } from 'react';
import {
  ClipboardPaste,
  FileCode2,
  Pencil,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  type SavedScript,
  type ScriptCategory,
} from '../types';

interface ScriptsPanelProps {
  scripts: SavedScript[];
  loading: boolean;
  isSignedIn: boolean;
  hasActiveSession: boolean;
  onSignIn: () => void;
  onCreateScript: () => void;
  onEditScript: (script: SavedScript) => void;
  onDeleteScript: (script: SavedScript) => void;
  onRunScript: (script: SavedScript) => void;
  onInsertScript: (script: SavedScript) => void;
  onLoadStarterTemplates: () => void;
  templatesLoading: boolean;
}

export function ScriptsPanel({
  scripts,
  loading,
  isSignedIn,
  hasActiveSession,
  onSignIn,
  onCreateScript,
  onEditScript,
  onDeleteScript,
  onRunScript,
  onInsertScript,
  onLoadStarterTemplates,
  templatesLoading,
}: ScriptsPanelProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ScriptCategory>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scripts.filter((s) => {
      if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.content.toLowerCase().includes(q)
      );
    });
  }, [scripts, search, categoryFilter]);

  return (
    <aside className="flex flex-col h-full bg-[#0a0f1c]/95 border-l border-white/10">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 border-b border-white/10">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="font-display font-semibold text-base text-slate-100">
            Gespeicherte Skripte
          </h2>
          <button
            type="button"
            onClick={onCreateScript}
            disabled={!isSignedIn}
            title={isSignedIn ? 'Neues Skript erstellen' : 'Zum Speichern bitte anmelden'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-pink-500/15 border border-pink-500/40 text-pink-200 hover:bg-pink-500/25 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Skript
          </button>
        </div>

        {/* Search */}
        <div className="relative mb-2.5">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Skripte durchsuchen…"
            className="w-full bg-[#060912] border border-white/10 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-pink-400/60"
          />
        </div>

        {/* Category Filter */}
        <div className="flex items-center gap-1 p-1 bg-[#060912] border border-white/10 rounded-lg overflow-x-auto">
          {(
            [
              { id: 'all', label: 'Alle' },
              { id: 'system', label: 'System' },
              { id: 'docker', label: 'Docker' },
              { id: 'network', label: 'Netz' },
              { id: 'deploy', label: 'Deploy' },
            ] as const
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat.id
                  ? 'bg-pink-500/20 text-pink-200 border border-pink-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Script List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {!isSignedIn ? (
          <div className="p-4 rounded-xl bg-[#0f1628] border border-white/10 text-center space-y-3">
            <FileCode2 className="w-7 h-7 text-pink-400 mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-100">
                Skript-Bibliothek freischalten
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Speichere häufig genutzte Shell-Befehle und Wartungsskripte und führe sie mit einem Klick im aktiven SSH-Terminal aus.
              </p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="w-full px-3 py-2 text-xs font-semibold rounded-lg bg-pink-500 text-white hover:bg-pink-400 transition-colors"
            >
              Mit Google anmelden
            </button>
          </div>
        ) : loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-28 rounded-xl bg-[#101628] border border-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0f1628] border border-white/10 text-center space-y-3">
            <FileCode2 className="w-6 h-6 text-slate-500 mx-auto" />
            <p className="text-xs text-slate-400 leading-relaxed">
              {scripts.length === 0
                ? 'Deine Skript-Bibliothek ist noch leer. Erstelle ein eigenes Skript oder lade 5 bewährte SysAdmin-Vorlagen.'
                : 'Keine Skripte für diesen Filter gefunden.'}
            </p>
            {scripts.length === 0 && (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={onLoadStarterTemplates}
                  disabled={templatesLoading}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-cyan-400/15 border border-cyan-400/45 text-cyan-200 hover:bg-cyan-400/25 disabled:opacity-50 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {templatesLoading ? 'Lade Vorlagen…' : '5 Standard-Vorlagen laden'}
                </button>
                <button
                  type="button"
                  onClick={onCreateScript}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-pink-500 text-white hover:bg-pink-400 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Eigenes Skript erstellen
                </button>
              </div>
            )}
          </div>
        ) : (
          filtered.map((script) => {
            const lineCount = script.content.split('\n').length;
            return (
              <div
                key={script.id}
                className="group rounded-xl p-3 bg-[#0e1424] border border-white/10 hover:border-pink-500/40 transition-colors"
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <div className="min-w-0">
                    <h3 className="font-display font-semibold text-sm text-slate-100 truncate">
                      {script.title}
                    </h3>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                      <span>{CATEGORY_LABELS[script.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {lineCount} {lineCount === 1 ? 'Zeile' : 'Zeilen'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 opacity-75 group-hover:opacity-100 transition-opacity shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditScript(script)}
                      title="Skript bearbeiten"
                      className="p-1.5 rounded-md text-slate-400 hover:text-cyan-300 hover:bg-white/5 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteScript(script)}
                      title="Skript löschen"
                      className="p-1.5 rounded-md text-slate-400 hover:text-pink-400 hover:bg-white/5 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {script.description && (
                  <p className="text-xs text-slate-400 line-clamp-2 mb-2">
                    {script.description}
                  </p>
                )}

                <pre className="font-mono text-[11px] leading-relaxed text-cyan-200/90 bg-[#050811] border border-white/10 rounded-lg px-2.5 py-2 overflow-hidden max-h-16 mb-2.5 whitespace-pre-wrap break-all">
                  {script.content}
                </pre>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onRunScript(script)}
                    disabled={!hasActiveSession}
                    title={
                      hasActiveSession
                        ? 'Skript direkt im aktiven Terminal ausführen'
                        : 'Zuerst eine aktive SSH-Sitzung verbinden'
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-emerald-400/15 border border-emerald-400/45 text-emerald-200 hover:bg-emerald-400 hover:text-slate-950 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Ausführen
                  </button>
                  <button
                    type="button"
                    onClick={() => onInsertScript(script)}
                    disabled={!hasActiveSession}
                    title={
                      hasActiveSession
                        ? 'Befehl ohne Enter ins Terminal einfügen'
                        : 'Zuerst eine aktive SSH-Sitzung verbinden'
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-white/10 bg-[#131a2e] text-slate-200 hover:border-cyan-400/45 hover:text-cyan-200 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    Einfügen
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
