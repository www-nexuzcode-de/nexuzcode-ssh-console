import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  LogIn,
  LogOut,
  PanelLeft,
  PanelRight,
  Plus,
  Terminal as TerminalIcon,
  X,
  Zap,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { ConnectionManager } from './components/ConnectionManager';
import { ScriptsPanel } from './components/ScriptsPanel';
import {
  CredentialsPromptModal,
  ScriptEditorModal,
  ServerConnectionModal,
} from './components/Modals';
import {
  SshTerminalPane,
  type SshTerminalHandle,
} from './components/SshTerminalPane';
import {
  ACCENT_STYLES,
  STARTER_SCRIPTS,
  type AccentColor,
  type SavedScript,
  type SavedScriptInput,
  type ServerConnection,
  type ServerConnectionInput,
  type SessionStatus,
  type TerminalSession,
  type VolatileCredentials,
} from './types';

type MobilePane = 'terminal' | 'connections' | 'scripts';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [connections, setConnections] = useState<ServerConnection[]>([]);
  const [connectionsLoading, setConnectionsLoading] = useState(false);
  const [scripts, setScripts] = useState<SavedScript[]>([]);
  const [scriptsLoading, setScriptsLoading] = useState(false);

  // Desktop sidebars + mobile pane navigation
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [mobilePane, setMobilePane] = useState<MobilePane>('terminal');

  // Active SSH terminal sessions
  const [sessions, setSessions] = useState<TerminalSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const terminalRefs = useRef<Map<string, SshTerminalHandle>>(new Map());
  const volatileCredentialsRef = useRef<Map<string, VolatileCredentials>>(new Map());

  // Modals
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [editingServer, setEditingServer] = useState<ServerConnection | null>(null);
  const [savingServer, setSavingServer] = useState(false);

  const [scriptModalOpen, setScriptModalOpen] = useState(false);
  const [editingScript, setEditingScript] = useState<SavedScript | null>(null);
  const [savingScript, setSavingScript] = useState(false);
  const [templatesLoading, setTemplatesLoading] = useState(false);

  const [credentialsModalOpen, setCredentialsModalOpen] = useState(false);
  const [connectTarget, setConnectTarget] = useState<ServerConnection | null>(null);
  const [quickConnectMode, setQuickConnectMode] = useState(false);

  // Sync Firebase auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser && nextUser.email && nextUser.emailVerified) {
        const userRef = doc(db, 'users', nextUser.uid);
        try {
          const snap = await getDoc(userRef);
          const displayName = (nextUser.displayName || nextUser.email.split('@')[0] || 'User').slice(0, 100);
          const email = nextUser.email.slice(0, 200);
          if (!snap.exists()) {
            await setDoc(userRef, {
              uid: nextUser.uid,
              displayName,
              email,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await updateDoc(userRef, {
              displayName,
              email,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.error('User profile sync error:', err);
        }
      }
    });
    return unsubscribe;
  }, []);

  // Load saved server connections when authenticated
  const uid = user?.uid ?? null;
  const isVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (!authReady || !uid || !isVerified) {
      setConnections([]);
      setConnectionsLoading(false);
      return;
    }

    setConnectionsLoading(true);
    const path = 'serverConnections';
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: ServerConnection[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId || ''),
            name: String(data.name || ''),
            host: String(data.host || ''),
            port: Number(data.port || 22),
            username: String(data.username || ''),
            authType: data.authType === 'privateKey' ? 'privateKey' : 'password',
            environment: data.environment || 'production',
            accentColor: data.accentColor || 'cyan',
            notes: String(data.notes || ''),
          };
        });
        items.sort((a, b) => a.name.localeCompare(b.name, 'de'));
        setConnections(items);
        setConnectionsLoading(false);
      },
      (err) => {
        setConnectionsLoading(false);
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid, isVerified]);

  // Load saved scripts when authenticated
  useEffect(() => {
    if (!authReady || !uid || !isVerified) {
      setScripts([]);
      setScriptsLoading(false);
      return;
    }

    setScriptsLoading(true);
    const path = 'savedScripts';
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: SavedScript[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId || ''),
            title: String(data.title || ''),
            description: String(data.description || ''),
            category: data.category || 'custom',
            content: String(data.content || ''),
          };
        });
        items.sort((a, b) => a.title.localeCompare(b.title, 'de'));
        setScripts(items);
        setScriptsLoading(false);
      },
      (err) => {
        setScriptsLoading(false);
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid, isVerified]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen.';
      setAuthError(message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    volatileCredentialsRef.current.clear();
    await signOut(auth);
  };

  // Server CRUD
  const handleSaveServer = async (data: ServerConnectionInput) => {
    if (!user) return;
    setSavingServer(true);
    try {
      if (editingServer) {
        const ref = doc(db, 'serverConnections', editingServer.id);
        await updateDoc(ref, {
          ...data,
          updatedAt: serverTimestamp(),
        });
      } else {
        await addDoc(collection(db, 'serverConnections'), {
          ownerId: user.uid,
          ...data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setServerModalOpen(false);
      setEditingServer(null);
    } catch (err) {
      handleFirestoreError(
        err,
        editingServer ? OperationType.UPDATE : OperationType.CREATE,
        editingServer ? `serverConnections/${editingServer.id}` : 'serverConnections'
      );
    } finally {
      setSavingServer(false);
    }
  };

  const handleDeleteServer = async (conn: ServerConnection) => {
    volatileCredentialsRef.current.delete(conn.id);
    const path = `serverConnections/${conn.id}`;
    try {
      await deleteDoc(doc(db, 'serverConnections', conn.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Script CRUD
  const handleSaveScript = async (data: SavedScriptInput) => {
    if (!user) return;
    setSavingScript(true);
    try {
      if (editingScript) {
        const ref = doc(db, 'savedScripts', editingScript.id);
        await updateDoc(ref, {
          ...data,
          updatedAt: serverTimestamp(),
        });
      } else {
        await addDoc(collection(db, 'savedScripts'), {
          ownerId: user.uid,
          ...data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setScriptModalOpen(false);
      setEditingScript(null);
    } catch (err) {
      handleFirestoreError(
        err,
        editingScript ? OperationType.UPDATE : OperationType.CREATE,
        editingScript ? `savedScripts/${editingScript.id}` : 'savedScripts'
      );
    } finally {
      setSavingScript(false);
    }
  };

  const handleDeleteScript = async (script: SavedScript) => {
    const path = `savedScripts/${script.id}`;
    try {
      await deleteDoc(doc(db, 'savedScripts', script.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleLoadStarterTemplates = async () => {
    if (!user) return;
    setTemplatesLoading(true);
    try {
      const batch = writeBatch(db);
      for (const tpl of STARTER_SCRIPTS) {
        const docRef = doc(collection(db, 'savedScripts'));
        batch.set(docRef, {
          ownerId: user.uid,
          ...tpl,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'savedScripts');
    } finally {
      setTemplatesLoading(false);
    }
  };

  // Terminal session creation
  const openSession = useCallback(
    (
      target: {
        connectionId?: string;
        title: string;
        host: string;
        port: number;
        username: string;
        accentColor: AccentColor;
      },
      credentials: VolatileCredentials
    ) => {
      const sessionId = `ssh-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const newSession: TerminalSession = {
        id: sessionId,
        connectionId: target.connectionId,
        title: target.title,
        host: target.host,
        port: target.port,
        username: target.username,
        accentColor: target.accentColor,
        credentials,
        status: 'connecting',
      };
      setSessions((prev) => [...prev, newSession]);
      setActiveSessionId(sessionId);
      setMobilePane('terminal');
    },
    []
  );

  const handleConnectServerClick = (conn: ServerConnection) => {
    const cached = volatileCredentialsRef.current.get(conn.id);
    if (cached && cached.authType === conn.authType) {
      openSession(
        {
          connectionId: conn.id,
          title: conn.name,
          host: conn.host,
          port: conn.port,
          username: conn.username,
          accentColor: conn.accentColor,
        },
        cached
      );
      return;
    }
    setConnectTarget(conn);
    setQuickConnectMode(false);
    setCredentialsModalOpen(true);
  };

  const handleQuickConnectClick = () => {
    setConnectTarget(null);
    setQuickConnectMode(true);
    setCredentialsModalOpen(true);
  };

  const handleCredentialsSubmit = (
    target: {
      connectionId?: string;
      title: string;
      host: string;
      port: number;
      username: string;
      accentColor: AccentColor;
    },
    credentials: VolatileCredentials,
    rememberInMemory: boolean
  ) => {
    if (rememberInMemory && target.connectionId) {
      volatileCredentialsRef.current.set(target.connectionId, credentials);
    }
    setCredentialsModalOpen(false);
    openSession(target, credentials);
  };

  const handleCloseSession = (sessionId: string) => {
    terminalRefs.current.delete(sessionId);
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== sessionId);
      if (activeSessionId === sessionId) {
        setActiveSessionId(next.length ? next[next.length - 1].id : null);
      }
      return next;
    });
  };

  const handleStatusChange = useCallback(
    (sessionId: string, status: SessionStatus, message?: string) => {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId ? { ...s, status, statusMessage: message } : s
        )
      );
    },
    []
  );

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || null,
    [sessions, activeSessionId]
  );

  const hasConnectedActiveSession = activeSession?.status === 'connected';

  const activeConnectionIds = useMemo(
    () =>
      sessions
        .filter((s) => s.status === 'connected' && s.connectionId)
        .map((s) => s.connectionId as string),
    [sessions]
  );

  const handleRunScript = (script: SavedScript) => {
    if (!activeSessionId || !hasConnectedActiveSession) return;
    const handle = terminalRefs.current.get(activeSessionId);
    if (!handle) return;
    const normalized = script.content.replace(/\r\n/g, '\n').trimEnd();
    handle.sendText(`${normalized}\n`);
    setMobilePane('terminal');
  };

  const handleInsertScript = (script: SavedScript) => {
    if (!activeSessionId || !hasConnectedActiveSession) return;
    const handle = terminalRefs.current.get(activeSessionId);
    if (!handle) return;
    const normalized = script.content.replace(/\r\n/g, '\n').trimEnd();
    handle.sendText(normalized);
    setMobilePane('terminal');
  };

  return (
    <div className="h-screen flex flex-col bg-[#06080f] text-slate-100 overflow-hidden neon-grid-bg">
      {/* Top Bar (Strict 3-Zone Contract) */}
      <header className="h-14 shrink-0 flex items-center justify-between gap-8 px-5 bg-[#080c17]/95 border-b border-white/10">
        {/* Zone 1: Single-element Brand Wordmark */}
        <span className="font-display text-lg font-bold tracking-tight bg-gradient-to-r from-cyan-300 via-sky-200 to-pink-400 bg-clip-text text-transparent whitespace-nowrap shrink-0">
          NeonShell
        </span>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
          <button
            type="button"
            onClick={() => {
              setMobilePane('terminal');
            }}
            className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
          >
            Terminal
          </button>
          <button
            type="button"
            onClick={() => setShowLeftPanel((v) => !v)}
            className={`hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 ${
              showLeftPanel ? 'text-cyan-300' : 'text-slate-400'
            }`}
          >
            Verbindungen
          </button>
          <button
            type="button"
            onClick={() => setShowRightPanel((v) => !v)}
            className={`hover:text-pink-300 transition-colors whitespace-nowrap shrink-0 ${
              showRightPanel ? 'text-pink-300' : 'text-slate-400'
            }`}
          >
            Skripte
          </button>
          <button
            type="button"
            onClick={handleQuickConnectClick}
            className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
          >
            Schnellverbindung
          </button>
        </nav>

        {/* Zone 3: Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setEditingServer(null);
                  setServerModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 shadow-[0_0_18px_-4px_rgba(0,240,255,0.65)] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Neuer Server
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                title={`Angemeldet als ${user.email || 'Benutzer'} · Abmelden`}
                className="p-2 rounded-lg border border-white/10 text-slate-300 hover:text-pink-300 hover:border-pink-500/40 transition-colors shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={authBusy}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 shadow-[0_0_18px_-4px_rgba(0,240,255,0.65)] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              {authBusy ? 'Anmeldung…' : 'Anmelden'}
            </button>
          )}
        </div>
      </header>

      {/* Mobile View Switcher (< md) */}
      <div className="md:hidden flex items-center justify-around px-3 py-2 bg-[#090d19] border-b border-white/10">
        <button
          type="button"
          onClick={() => setMobilePane('connections')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md ${
            mobilePane === 'connections'
              ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40'
              : 'text-slate-400'
          }`}
        >
          Server
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('terminal')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md ${
            mobilePane === 'terminal'
              ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40'
              : 'text-slate-400'
          }`}
        >
          Terminal ({sessions.length})
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('scripts')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md ${
            mobilePane === 'scripts'
              ? 'bg-pink-500/20 text-pink-200 border border-pink-500/40'
              : 'text-slate-400'
          }`}
        >
          Skripte
        </button>
      </div>

      {authError && (
        <div className="px-5 py-2 bg-pink-500/15 border-b border-pink-500/35 text-xs text-pink-200 flex items-center justify-between">
          <span>Anmeldefehler: {authError}</span>
          <button
            type="button"
            onClick={() => setAuthError(null)}
            className="text-pink-300 hover:text-white"
          >
            Schließen
          </button>
        </div>
      )}

      {/* Main 3-Pane Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Sidebar: Verbindungsmanager */}
        {showLeftPanel && (
          <div
            className={`${
              mobilePane === 'connections' ? 'flex w-full' : 'hidden'
            } md:flex md:w-[280px] shrink-0 h-full flex-col`}
          >
            <ConnectionManager
              connections={connections}
              loading={connectionsLoading}
              isSignedIn={Boolean(user)}
              activeConnectionIds={activeConnectionIds}
              onSignIn={handleSignIn}
              onCreateConnection={() => {
                setEditingServer(null);
                setServerModalOpen(true);
              }}
              onEditConnection={(conn) => {
                setEditingServer(conn);
                setServerModalOpen(true);
              }}
              onDeleteConnection={handleDeleteServer}
              onConnectServer={handleConnectServerClick}
              onQuickConnect={handleQuickConnectClick}
            />
          </div>
        )}

        {/* Center Stage: Interactive SSH Terminal */}
        <main
          className={`${
            mobilePane === 'terminal' ? 'flex' : 'hidden'
          } md:flex flex-1 min-w-0 flex-col h-full bg-[#05070e]`}
        >
          {/* Terminal Tabs Bar */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#080c17] border-b border-white/10">
            <div className="flex items-center gap-1.5 overflow-x-auto min-w-0">
              <button
                type="button"
                onClick={() => setShowLeftPanel((v) => !v)}
                title="Verbindungsmanager ein-/ausblenden"
                className="hidden md:inline-flex p-1.5 rounded-md text-slate-400 hover:text-cyan-300 hover:bg-white/5 transition-colors shrink-0"
              >
                <PanelLeft className="w-4 h-4" />
              </button>

              {sessions.map((session) => {
                const isActive = session.id === activeSessionId;
                const accent = ACCENT_STYLES[session.accentColor] || ACCENT_STYLES.cyan;
                return (
                  <div
                    key={session.id}
                    className={`inline-flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-lg border text-xs transition-colors shrink-0 ${
                      isActive
                        ? 'bg-[#0e1526] border-cyan-400/50 text-slate-100 shadow-[0_0_12px_-4px_rgba(0,240,255,0.4)]'
                        : 'bg-[#0a0f1c] border-white/10 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveSessionId(session.id)}
                      className="inline-flex items-center gap-2 max-w-[160px]"
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          session.status === 'connected'
                            ? 'bg-emerald-400'
                            : session.status === 'error'
                            ? 'bg-pink-500'
                            : accent.bg
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium">{session.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCloseSession(session.id)}
                      title="Tab schließen"
                      className="p-0.5 rounded hover:bg-white/10 text-slate-500 hover:text-pink-300 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={handleQuickConnectClick}
                title="Neue SSH-Sitzung öffnen"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/10 text-xs font-medium text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Neue Sitzung
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowRightPanel((v) => !v)}
              title="Gespeicherte Skripte ein-/ausblenden"
              className="hidden md:inline-flex p-1.5 rounded-md text-slate-400 hover:text-pink-300 hover:bg-white/5 transition-colors shrink-0"
            >
              <PanelRight className="w-4 h-4" />
            </button>
          </div>

          {/* Terminal Viewport or Empty State */}
          <div className="flex-1 min-h-0 relative">
            {sessions.length === 0 ? (
              <div className="h-full flex items-center justify-center p-8 neon-grid-bg">
                <div className="max-w-lg w-full rounded-2xl bg-[#0b101d]/95 border border-cyan-400/25 p-8 text-center shadow-[0_0_50px_-15px_rgba(0,240,255,0.22)]">
                  <div className="w-12 h-12 rounded-xl bg-cyan-400/10 border border-cyan-400/35 flex items-center justify-center mx-auto mb-5">
                    <TerminalIcon className="w-6 h-6 text-cyan-300" />
                  </div>
                  <h1 className="font-display text-2xl font-bold text-slate-100 mb-2.5 [text-wrap:balance]">
                    Bereit für deine SSH-Sitzung
                  </h1>
                  <p className="text-sm text-slate-300 leading-relaxed mb-6">
                    Wähle links einen gespeicherten Server aus dem Verbindungsmanager oder starte direkt eine neue SSH-Verbindung per Hostname, Port und Passwort oder Private Key.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleQuickConnectClick}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 shadow-[0_0_20px_-4px_rgba(0,240,255,0.6)] transition-colors whitespace-nowrap"
                    >
                      <Zap className="w-4 h-4" />
                      Direkt verbinden
                    </button>
                    {user ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingServer(null);
                          setServerModalOpen(true);
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg border border-white/15 bg-[#12192b] text-slate-100 hover:border-cyan-400/45 transition-colors whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4 text-cyan-300" />
                        Server speichern
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSignIn}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg border border-pink-500/40 bg-pink-500/10 text-pink-200 hover:bg-pink-500/20 transition-colors whitespace-nowrap"
                      >
                        <LogIn className="w-4 h-4" />
                        Mit Google anmelden
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              sessions.map((session) => (
                <SshTerminalPane
                  key={session.id}
                  ref={(handle) => {
                    if (handle) {
                      terminalRefs.current.set(session.id, handle);
                    } else {
                      terminalRefs.current.delete(session.id);
                    }
                  }}
                  session={session}
                  isActive={session.id === activeSessionId}
                  onStatusChange={handleStatusChange}
                />
              ))
            )}
          </div>
        </main>

        {/* Right Sidebar: Gespeicherte Skripte */}
        {showRightPanel && (
          <div
            className={`${
              mobilePane === 'scripts' ? 'flex w-full' : 'hidden'
            } md:flex md:w-[336px] shrink-0 h-full flex-col`}
          >
            <ScriptsPanel
              scripts={scripts}
              loading={scriptsLoading}
              isSignedIn={Boolean(user)}
              hasActiveSession={hasConnectedActiveSession}
              onSignIn={handleSignIn}
              onCreateScript={() => {
                setEditingScript(null);
                setScriptModalOpen(true);
              }}
              onEditScript={(script) => {
                setEditingScript(script);
                setScriptModalOpen(true);
              }}
              onDeleteScript={handleDeleteScript}
              onRunScript={handleRunScript}
              onInsertScript={handleInsertScript}
              onLoadStarterTemplates={handleLoadStarterTemplates}
              templatesLoading={templatesLoading}
            />
          </div>
        )}
      </div>

      {/* Modals */}
      <ServerConnectionModal
        open={serverModalOpen}
        initial={editingServer}
        saving={savingServer}
        onClose={() => {
          setServerModalOpen(false);
          setEditingServer(null);
        }}
        onSave={handleSaveServer}
      />

      <CredentialsPromptModal
        open={credentialsModalOpen}
        targetServer={connectTarget}
        quickMode={quickConnectMode}
        onClose={() => setCredentialsModalOpen(false)}
        onConnect={handleCredentialsSubmit}
      />

      <ScriptEditorModal
        open={scriptModalOpen}
        initial={editingScript}
        saving={savingScript}
        onClose={() => {
          setScriptModalOpen(false);
          setEditingScript(null);
        }}
        onSave={handleSaveScript}
      />
    </div>
  );
}
