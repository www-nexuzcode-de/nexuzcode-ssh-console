import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import {
  Eraser,
  Power,
  RefreshCw,
  Send,
  ShieldAlert,
  SquareTerminal,
  Zap,
} from 'lucide-react';
import { ACCENT_STYLES, type SessionStatus, type TerminalSession } from '../types';

export interface SshTerminalHandle {
  sendText: (text: string) => void;
  focus: () => void;
}

interface SshTerminalPaneProps {
  session: TerminalSession;
  isActive: boolean;
  onStatusChange: (sessionId: string, status: SessionStatus, message?: string) => void;
}

export const SshTerminalPane = React.forwardRef<SshTerminalHandle, SshTerminalPaneProps>(
  function SshTerminalPane({ session, isActive, onStatusChange }, ref) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const termRef = useRef<Terminal | null>(null);
    const fitAddonRef = useRef<FitAddon | null>(null);
    const wsRef = useRef<WebSocket | null>(null);
    const [reconnectNonce, setReconnectNonce] = useState(0);
    const [commandInput, setCommandInput] = useState('');
    const [errorBanner, setErrorBanner] = useState<string | null>(null);

    useImperativeHandle(ref, () => ({
      sendText: (text: string) => {
        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'input', data: text }));
          termRef.current?.focus();
        }
      },
      focus: () => {
        termRef.current?.focus();
      },
    }));

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      setErrorBanner(null);

      const term = new Terminal({
        cursorBlink: true,
        cursorStyle: 'bar',
        fontFamily: '"JetBrains Mono", ui-monospace, monospace',
        fontSize: 13.5,
        lineHeight: 1.4,
        scrollback: 5000,
        theme: {
          background: '#05070e',
          foreground: '#e2e8f0',
          cursor: '#00f0ff',
          cursorAccent: '#05070e',
          selectionBackground: 'rgba(0, 240, 255, 0.24)',
          black: '#0f172a',
          red: '#ff2a85',
          green: '#00ff9d',
          yellow: '#ffb800',
          blue: '#38bdf8',
          magenta: '#e879f9',
          cyan: '#00f0ff',
          white: '#f1f5f9',
          brightBlack: '#64748b',
          brightRed: '#ff5ca1',
          brightGreen: '#5effc3',
          brightYellow: '#ffd15c',
          brightBlue: '#7dd3fc',
          brightMagenta: '#f5a8ff',
          brightCyan: '#7df9ff',
          brightWhite: '#ffffff',
        },
      });

      const fitAddon = new FitAddon();
      const webLinksAddon = new WebLinksAddon();
      term.loadAddon(fitAddon);
      term.loadAddon(webLinksAddon);
      term.open(container);

      termRef.current = term;
      fitAddonRef.current = fitAddon;

      try {
        fitAddon.fit();
      } catch {
        // Container may still be mounting
      }

      term.writeln(
        `\x1b[36mNeonShell\x1b[0m · Initialisiere SSH-Tunnel zu \x1b[1m${session.username}@${session.host}:${session.port}\x1b[0m…`
      );
      onStatusChange(session.id, 'connecting', `Verbinde mit ${session.host}:${session.port}…`);

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/ssh`);
      wsRef.current = ws;

      ws.onopen = () => {
        const cols = term.cols || 100;
        const rows = term.rows || 30;
        ws.send(
          JSON.stringify({
            type: 'connect',
            host: session.host,
            port: session.port,
            username: session.username,
            authType: session.credentials.authType,
            password: session.credentials.password,
            privateKey: session.credentials.privateKey,
            passphrase: session.credentials.passphrase,
            cols,
            rows,
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type: string;
            data?: string;
            status?: SessionStatus;
            message?: string;
          };

          if (msg.type === 'data' && typeof msg.data === 'string') {
            term.write(msg.data);
          } else if (msg.type === 'status' && msg.status) {
            onStatusChange(session.id, msg.status, msg.message);
            if (msg.status === 'connected') {
              setErrorBanner(null);
              term.writeln(`\x1b[32m✓ Verbunden mit ${session.host}:${session.port}\x1b[0m\r\n`);
              term.focus();
            } else if (msg.status === 'disconnected') {
              term.writeln(`\r\n\x1b[33m■ ${msg.message || 'Verbindung beendet'}\x1b[0m`);
            }
          } else if (msg.type === 'error') {
            const errText = msg.message || 'Unbekannter Verbindungsfehler';
            setErrorBanner(errText);
            onStatusChange(session.id, 'error', errText);
            term.writeln(`\r\n\x1b[31m✕ Fehler: ${errText}\x1b[0m`);
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        const msg = 'WebSocket-Verbindung zum SSH-Gateway fehlgeschlagen.';
        setErrorBanner(msg);
        onStatusChange(session.id, 'error', msg);
      };

      ws.onclose = () => {
        onStatusChange(session.id, 'disconnected', 'Sitzung geschlossen');
      };

      const dataDisposable = term.onData((data) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'input', data }));
        }
      });

      const resizeObserver = new ResizeObserver(() => {
        try {
          fitAddon.fit();
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'resize',
                cols: term.cols,
                rows: term.rows,
              })
            );
          }
        } catch {
          // ignore resize errors while hidden
        }
      });
      resizeObserver.observe(container);

      return () => {
        resizeObserver.disconnect();
        dataDisposable.dispose();
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          try {
            ws.send(JSON.stringify({ type: 'disconnect' }));
          } catch {
            // ignore
          }
          ws.close();
        }
        term.dispose();
        wsRef.current = null;
        termRef.current = null;
        fitAddonRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [session.id, reconnectNonce]);

    useEffect(() => {
      if (isActive && fitAddonRef.current) {
        const id = requestAnimationFrame(() => {
          try {
            fitAddonRef.current?.fit();
            termRef.current?.focus();
            if (wsRef.current?.readyState === WebSocket.OPEN && termRef.current) {
              wsRef.current.send(
                JSON.stringify({
                  type: 'resize',
                  cols: termRef.current.cols,
                  rows: termRef.current.rows,
                })
              );
            }
          } catch {
            // ignore
          }
        });
        return () => cancelAnimationFrame(id);
      }
    }, [isActive]);

    const handleDisconnect = () => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'disconnect' }));
        wsRef.current.close();
      }
      onStatusChange(session.id, 'disconnected', 'Getrennt');
    };

    const handleSendInterrupt = () => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'input', data: '\x03' }));
        termRef.current?.focus();
      }
    };

    const handleSendCommandLine = (e: React.FormEvent) => {
      e.preventDefault();
      if (!commandInput.trim()) return;
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'input', data: `${commandInput}\n` }));
        setCommandInput('');
        termRef.current?.focus();
      }
    };

    const accent = ACCENT_STYLES[session.accentColor] || ACCENT_STYLES.cyan;

    const statusBadge = (() => {
      if (session.status === 'connected') {
        return {
          dotClass: 'bg-emerald-400 shadow-[0_0_8px_#00ff9d]',
          textClass: 'text-emerald-300',
          label: 'Verbunden',
        };
      }
      if (session.status === 'connecting') {
        return {
          dotClass: 'bg-cyan-400 animate-pulse',
          textClass: 'text-cyan-300',
          label: 'Verbindet…',
        };
      }
      if (session.status === 'error') {
        return {
          dotClass: 'bg-pink-500',
          textClass: 'text-pink-300',
          label: 'Fehler',
        };
      }
      return {
        dotClass: 'bg-slate-500',
        textClass: 'text-slate-400',
        label: 'Getrennt',
      };
    })();

    return (
      <div className={`flex flex-col h-full ${isActive ? 'flex' : 'hidden'}`}>
        {/* Session control strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#0a0f1c] border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <span className={`w-2 h-2 rounded-full shrink-0 ${accent.bg}`} aria-hidden="true" />
            <span className="font-display font-semibold text-sm text-slate-100 truncate">
              {session.title}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-xs text-slate-400 tabular-nums truncate">
              {session.username}@{session.host}:{session.port}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${statusBadge.textClass} whitespace-nowrap shrink-0`}>
              <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dotClass}`} aria-hidden="true" />
              {statusBadge.label}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSendInterrupt}
              disabled={session.status !== 'connected'}
              title="Prozess abbrechen (Ctrl+C)"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-white/10 bg-[#111729] text-slate-200 hover:border-amber-400/50 hover:text-amber-300 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5" />
              Ctrl+C
            </button>
            <button
              type="button"
              onClick={() => {
                termRef.current?.clear();
                termRef.current?.focus();
              }}
              title="Terminalausgabe leeren"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-white/10 bg-[#111729] text-slate-200 hover:border-cyan-400/50 hover:text-cyan-300 transition-colors whitespace-nowrap"
            >
              <Eraser className="w-3.5 h-3.5" />
              Leeren
            </button>
            {session.status === 'connected' || session.status === 'connecting' ? (
              <button
                type="button"
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-pink-500/35 bg-pink-500/10 text-pink-300 hover:bg-pink-500/20 transition-colors whitespace-nowrap"
              >
                <Power className="w-3.5 h-3.5" />
                Trennen
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setReconnectNonce((n) => n + 1)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-cyan-400/45 bg-cyan-400/10 text-cyan-300 hover:bg-cyan-400/20 transition-colors whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Neu verbinden
              </button>
            )}
          </div>
        </div>

        {/* Real error banner if connection fails */}
        {errorBanner && (
          <div className="flex items-center justify-between gap-3 px-4 py-2 bg-pink-500/10 border-b border-pink-500/30 text-xs text-pink-200">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldAlert className="w-4 h-4 text-pink-400 shrink-0" />
              <span className="truncate">{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setReconnectNonce((n) => n + 1)}
              className="text-pink-300 hover:text-white underline shrink-0"
            >
              Erneut versuchen
            </button>
          </div>
        )}

        {/* xterm.js Canvas */}
        <div
          ref={containerRef}
          onClick={() => termRef.current?.focus()}
          className="flex-1 min-h-0 bg-[#05070e] overflow-hidden cursor-text"
        />

        {/* Direct command dispatch bar */}
        <form
          onSubmit={handleSendCommandLine}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#090e1a] border-t border-white/10"
        >
          <SquareTerminal className="w-4 h-4 text-cyan-400 shrink-0" />
          <input
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            disabled={session.status !== 'connected'}
            placeholder={
              session.status === 'connected'
                ? 'Befehl eingeben und mit Enter an die aktive SSH-Shell senden…'
                : 'Terminal nicht verbunden — klicke oben auf „Neu verbinden“'
            }
            className="flex-1 bg-[#05070e] border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60 focus:shadow-[0_0_12px_-3px_rgba(0,240,255,0.35)] disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={session.status !== 'connected' || !commandInput.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            Senden
          </button>
        </form>
      </div>
    );
  }
);
