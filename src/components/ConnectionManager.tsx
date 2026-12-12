import React, { useMemo, useState } from 'react';
import {
  KeyRound,
  Lock,
  Pencil,
  PlugZap,
  Plus,
  Search,
  Server,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  ACCENT_STYLES,
  ENVIRONMENT_LABELS,
  type EnvironmentType,
  type ServerConnection,
} from '../types';

interface ConnectionManagerProps {
  connections: ServerConnection[];
  loading: boolean;
  isSignedIn: boolean;
  activeConnectionIds: string[];
  onSignIn: () => void;
  onCreateConnection: () => void;
  onEditConnection: (conn: ServerConnection) => void;
  onDeleteConnection: (conn: ServerConnection) => void;
  onConnectServer: (conn: ServerConnection) => void;
  onQuickConnect: () => void;
}

export function ConnectionManager({
  connections,
  loading,
  isSignedIn,
  activeConnectionIds,
  onSignIn,
  onCreateConnection,
  onEditConnection,
  onDeleteConnection,
  onConnectServer,
  onQuickConnect,
}: ConnectionManagerProps) {
  const [search, setSearch] = useState('');
  const [envFilter, setEnvFilter] = useState<'all' | EnvironmentType>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return connections.filter((c) => {
      if (envFilter !== 'all' && c.environment !== envFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.host.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q)
      );
    });
  }, [connections, search, envFilter]);

  return (
    <aside className="flex flex-col h-full bg-[#0a0f1c]/95 border-r border-white/10">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 border-b border-white/10">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="font-display font-semibold text-base text-slate-100">
            Verbindungsmanager
          </h2>
          <button
            type="button"
            onClick={onCreateConnection}
            disabled={!isSignedIn}
            title={isSignedIn ? 'Neuen Server speichern' : 'Zum Speichern bitte anmelden'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-cyan-400/15 border border-cyan-400/40 text-cyan-300 hover:bg-cyan-400/25 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Server
          </button>
        </div>

        {/* Search */}
        <div className="relative mb-2.5">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Server oder Host suchen…"
            className="w-full bg-[#060912] border border-white/10 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
          />
        </div>

        {/* Environment filter segmented control */}
        <div className="grid grid-cols-4 gap-1 p-1 bg-[#060912] border border-white/10 rounded-lg">
          {(
            [
              { id: 'all', label: 'Alle' },
              { id: 'production', label: 'Prod' },
              { id: 'staging', label: 'Stage' },
              { id: 'development', label: 'Dev' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setEnvFilter(tab.id)}
              className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                envFilter === tab.id
                  ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Server List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {!isSignedIn ? (
          <div className="p-4 rounded-xl bg-[#0f1628] border border-white/10 text-center space-y-3">
            <Server className="w-7 h-7 text-cyan-400 mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-100">
                Server-Profile synchronisieren
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Melde dich mit Google an, um Server-Verbindungen sicher in deinem Konto zu speichern, oder nutze direkt die Schnellverbindung.
              </p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="w-full px-3 py-2 text-xs font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 transition-colors"
            >
              Mit Google anmelden
            </button>
          </div>
        ) : loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-[82px] rounded-xl bg-[#101628] border border-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0f1628] border border-white/10 text-center space-y-2.5">
            <Server className="w-6 h-6 text-slate-500 mx-auto" />
            <p className="text-xs text-slate-400 leading-relaxed">
              {connections.length === 0
                ? 'Noch keine Server hinterlegt. Lege deinen ersten SSH-Server an.'
                : 'Keine Server entsprechen deiner aktuellen Suche.'}
            </p>
            {connections.length === 0 && (
              <button
                type="button"
                onClick={onCreateConnection}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Ersten Server anlegen
              </button>
            )}
          </div>
        ) : (
          filtered.map((conn) => {
            const accent = ACCENT_STYLES[conn.accentColor] || ACCENT_STYLES.cyan;
            const isConnected = activeConnectionIds.includes(conn.id);

            return (
              <div
                key={conn.id}
                className={`group rounded-xl p-3 bg-[#0e1424] border transition-colors ${
                  isConnected
                    ? `${accent.border} ${accent.glow}`
                    : 'border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${accent.bg}`}
                      aria-hidden="true"
                    />
                    <span className="font-display font-semibold text-sm text-slate-100 truncate">
                      {conn.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 opacity-75 group-hover:opacity-100 transition-opacity shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditConnection(conn)}
                      title="Server bearbeiten"
                      className="p-1.5 rounded-md text-slate-400 hover:text-cyan-300 hover:bg-white/5 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteConnection(conn)}
                      title="Server löschen"
                      className="p-1.5 rounded-md text-slate-400 hover:text-pink-400 hover:bg-white/5 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="font-mono text-xs text-slate-400 tabular-nums truncate mb-2">
                  {conn.username}@{conn.host}:{conn.port}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
                    {conn.authType === 'privateKey' ? (
                      <KeyRound className="w-3 h-3 text-slate-500 shrink-0" />
                    ) : (
                      <Lock className="w-3 h-3 text-slate-500 shrink-0" />
                    )}
                    <span>{ENVIRONMENT_LABELS[conn.environment]}</span>
                    {isConnected && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-300 font-medium">Aktiv</span>
                      </>
                    )}
                  </span>

                  <button
                    type="button"
                    onClick={() => onConnectServer(conn)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md bg-cyan-400/15 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-400 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
                  >
                    <PlugZap className="w-3.5 h-3.5" />
                    Verbinden
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Quick Connect */}
      <div className="p-3 border-t border-white/10 bg-[#080c17]">
        <button
          type="button"
          onClick={onQuickConnect}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border border-pink-500/40 bg-pink-500/10 text-pink-200 hover:bg-pink-500/20 transition-colors whitespace-nowrap"
        >
          <Zap className="w-3.5 h-3.5 text-pink-400" />
          Direkt verbinden (Ad-hoc)
        </button>
      </div>
    </aside>
  );
}
