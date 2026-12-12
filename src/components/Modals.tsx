import React, { useEffect, useState } from 'react';
import { KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import {
  ACCENT_STYLES,
  CATEGORY_LABELS,
  ENVIRONMENT_LABELS,
  VALIDATION,
  type AccentColor,
  type AuthType,
  type EnvironmentType,
  type SavedScript,
  type SavedScriptInput,
  type ScriptCategory,
  type ServerConnection,
  type ServerConnectionInput,
  type VolatileCredentials,
} from '../types';

interface ServerModalProps {
  open: boolean;
  initial?: ServerConnection | null;
  saving: boolean;
  onClose: () => void;
  onSave: (data: ServerConnectionInput) => Promise<void>;
}

export function ServerConnectionModal({
  open,
  initial,
  saving,
  onClose,
  onSave,
}: ServerModalProps) {
  const [name, setName] = useState('');
  const [host, setHost] = useState('');
  const [port, setPort] = useState('22');
  const [username, setUsername] = useState('root');
  const [authType, setAuthType] = useState<AuthType>('password');
  const [environment, setEnvironment] = useState<EnvironmentType>('production');
  const [accentColor, setAccentColor] = useState<AccentColor>('cyan');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName(initial?.name || '');
      setHost(initial?.host || '');
      setPort(String(initial?.port || 22));
      setUsername(initial?.username || 'root');
      setAuthType(initial?.authType || 'password');
      setEnvironment(initial?.environment || 'production');
      setAccentColor(initial?.accentColor || 'cyan');
      setNotes(initial?.notes || '');
      setError(null);
    }
  }, [open, initial]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedHost = host.trim();
    const parsedPort = Number(port);
    const trimmedUser = username.trim();
    const trimmedNotes = notes.trim();

    if (!trimmedName || trimmedName.length > VALIDATION.NAME_MAX) {
      setError(`Servername muss zwischen 1 und ${VALIDATION.NAME_MAX} Zeichen lang sein.`);
      return;
    }
    if (
      !trimmedHost ||
      trimmedHost.length > VALIDATION.HOST_MAX ||
      !VALIDATION.HOST_REGEX.test(trimmedHost)
    ) {
      setError('Bitte einen gültigen Hostnamen oder eine IP-Adresse angeben.');
      return;
    }
    if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      setError('Port muss eine ganze Zahl zwischen 1 und 65535 sein.');
      return;
    }
    if (
      !trimmedUser ||
      trimmedUser.length > VALIDATION.USERNAME_MAX ||
      !VALIDATION.USERNAME_REGEX.test(trimmedUser)
    ) {
      setError('Benutzername darf nur Buchstaben, Ziffern, Punkt, Unterstrich und Bindestrich enthalten.');
      return;
    }
    if (trimmedNotes.length > VALIDATION.NOTES_MAX) {
      setError(`Notizen dürfen maximal ${VALIDATION.NOTES_MAX} Zeichen enthalten.`);
      return;
    }

    try {
      await onSave({
        name: trimmedName,
        host: trimmedHost,
        port: parsedPort,
        username: trimmedUser,
        authType,
        environment,
        accentColor,
        notes: trimmedNotes,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-[#0d1220] border border-cyan-400/35 shadow-[0_0_40px_-8px_rgba(0,240,255,0.3)] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h2 className="font-display font-semibold text-lg text-slate-100">
            {initial ? 'Server-Verbindung bearbeiten' : 'Neue Server-Verbindung'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 rounded-lg bg-pink-500/15 border border-pink-500/40 text-xs text-pink-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Anzeigename
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={VALIDATION.NAME_MAX}
                placeholder="z. B. EU-West App Node 01"
                className="w-full bg-[#060912] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Host / IP-Adresse
              </label>
              <input
                type="text"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                maxLength={VALIDATION.HOST_MAX}
                placeholder="ssh.example.com"
                className="w-full bg-[#060912] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                SSH-Port
              </label>
              <input
                type="number"
                min={1}
                max={65535}
                value={port}
                onChange={(e) => setPort(e.target.value)}
                className="w-full bg-[#060912] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-cyan-400"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Benutzername
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                maxLength={VALIDATION.USERNAME_MAX}
                placeholder="deploy"
                className="w-full bg-[#060912] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Authentifizierung
              </label>
              <select
                value={authType}
                onChange={(e) => setAuthType(e.target.value as AuthType)}
                className="w-full bg-[#060912] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                <option value="password">Passwort</option>
                <option value="privateKey">SSH Private Key</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Umgebung
              </label>
              <select
                value={environment}
                onChange={(e) => setEnvironment(e.target.value as EnvironmentType)}
                className="w-full bg-[#060912] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                {(Object.keys(ENVIRONMENT_LABELS) as EnvironmentType[]).map((env) => (
                  <option key={env} value={env}>
                    {ENVIRONMENT_LABELS[env]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Neon-Farbe
              </label>
              <div className="flex items-center gap-2 h-[42px]">
                {(Object.keys(ACCENT_STYLES) as AccentColor[]).map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setAccentColor(color)}
                    title={ACCENT_STYLES[color].label}
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-transform ${
                      accentColor === color
                        ? 'border-white scale-105 bg-white/10'
                        : 'border-white/15 bg-[#060912] opacity-70 hover:opacity-100'
                    }`}
                  >
                    <span className={`w-3.5 h-3.5 rounded-full ${ACCENT_STYLES[color].bg}`} />
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Notizen (optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={VALIDATION.NOTES_MAX}
                placeholder="z. B. Docker-Host für Produktiv-Cluster"
                className="w-full bg-[#060912] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg bg-cyan-400/5 border border-cyan-400/20 text-xs text-slate-300">
            <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <span>
              Passwörter und Private Keys werden aus Sicherheitsgründen niemals in der Datenbank gespeichert, sondern erst beim Verbindungsaufbau abgefragt.
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-white/10 text-slate-300 hover:bg-white/5 transition-colors"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-50 transition-colors"
            >
              {saving ? 'Speichert…' : 'Speichern'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CredentialsModalProps {
  open: boolean;
  targetServer: ServerConnection | null;
  quickMode: boolean;
  onClose: () => void;
  onConnect: (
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
  ) => void;
}

export function CredentialsPromptModal({
  open,
  targetServer,
  quickMode,
  onClose,
  onConnect,
}: CredentialsModalProps) {
  const [host, setHost] = useState('');
  const [port, setPort] = useState('22');
  const [username, setUsername] = useState('root');
  const [authType, setAuthType] = useState<AuthType>('password');
  const [password, setPassword] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [rememberInMemory, setRememberInMemory] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setHost(targetServer?.host || '');
      setPort(String(targetServer?.port || 22));
      setUsername(targetServer?.username || 'root');
      setAuthType(targetServer?.authType || 'password');
      setPassword('');
      setPrivateKey('');
      setPassphrase('');
      setRememberInMemory(!quickMode);
      setError(null);
    }
  }, [open, targetServer, quickMode]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const finalHost = (targetServer ? targetServer.host : host).trim();
    const finalPort = targetServer ? targetServer.port : Number(port);
    const finalUser = (targetServer ? targetServer.username : username).trim();

    if (!finalHost || !VALIDATION.HOST_REGEX.test(finalHost)) {
      setError('Bitte einen gültigen Hostnamen oder eine IP-Adresse angeben.');
      return;
    }
    if (!Number.isInteger(finalPort) || finalPort < 1 || finalPort > 65535) {
      setError('Port muss zwischen 1 und 65535 liegen.');
      return;
    }
    if (!finalUser || !VALIDATION.USERNAME_REGEX.test(finalUser)) {
      setError('Bitte einen gültigen Benutzernamen angeben.');
      return;
    }

    if (authType === 'password' && !password) {
      setError('Bitte das SSH-Passwort eingeben.');
      return;
    }
    if (authType === 'privateKey' && !privateKey.trim()) {
      setError('Bitte den SSH Private Key (PEM / OpenSSH) einfügen.');
      return;
    }

    onConnect(
      {
        connectionId: targetServer?.id,
        title: targetServer?.name || finalHost,
        host: finalHost,
        port: finalPort,
        username: finalUser,
        accentColor: targetServer?.accentColor || 'cyan',
      },
      authType === 'password'
        ? { authType: 'password', password }
        : {
            authType: 'privateKey',
            privateKey: privateKey.trim(),
            passphrase: passphrase || undefined,
          },
      rememberInMemory && !quickMode
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-[#0d1220] border border-cyan-400/40 shadow-[0_0_40px_-8px_rgba(0,240,255,0.35)] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display font-semibold text-lg text-slate-100">
              {quickMode ? 'Direkte SSH-Verbindung' : `Verbinden: ${targetServer?.name}`}
            </h2>
            {!quickMode && targetServer && (
              <p className="font-mono text-xs text-slate-400 tabular-nums mt-0.5">
                {targetServer.username}@{targetServer.host}:{targetServer.port}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 rounded-lg bg-pink-500/15 border border-pink-500/40 text-xs text-pink-200">
              {error}
            </div>
          )}

          {quickMode && (
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Host / IP
                </label>
                <input
                  type="text"
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  placeholder="ssh.example.com"
                  className="w-full bg-[#060912] border border-white/15 rounded-lg px-3 py-2 text-sm font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Port
                </label>
                <input
                  type="number"
                  min={1}
                  max={65535}
                  value={port}
                  onChange={(e) => setPort(e.target.value)}
                  className="w-full bg-[#060912] border border-white/15 rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-cyan-400"
                  required
                />
              </div>
              <div className="col-span-3">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Benutzername
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="root"
                  className="w-full bg-[#060912] border border-white/15 rounded-lg px-3 py-2 text-sm font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                  required
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 p-1 bg-[#060912] border border-white/10 rounded-lg">
            <button
              type="button"
              onClick={() => setAuthType('password')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors ${
                authType === 'password'
                  ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              Passwort
            </button>
            <button
              type="button"
              onClick={() => setAuthType('privateKey')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors ${
                authType === 'privateKey'
                  ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              Private Key
            </button>
          </div>

          {authType === 'password' ? (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                SSH-Passwort
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
                placeholder="••••••••••••"
                className="w-full bg-[#060912] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Private Key (PEM / OpenSSH)
                </label>
                <textarea
                  value={privateKey}
                  onChange={(e) => setPrivateKey(e.target.value)}
                  rows={5}
                  placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
                  className="w-full bg-[#060912] border border-white/15 rounded-lg px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Key-Passphrase (optional)
                </label>
                <input
                  type="password"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="Falls Key verschlüsselt ist"
                  className="w-full bg-[#060912] border border-white/15 rounded-lg px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>
          )}

          {!quickMode && (
            <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberInMemory}
                onChange={(e) => setRememberInMemory(e.target.checked)}
                className="rounded border-white/20 bg-[#060912] text-cyan-400 focus:ring-cyan-400"
              />
              Für diese Browser-Sitzung im Arbeitsspeicher merken (wird beim Neuladen gelöscht)
            </label>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-white/10 text-slate-300 hover:bg-white/5 transition-colors"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 transition-colors"
            >
              SSH-Sitzung starten
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ScriptModalProps {
  open: boolean;
  initial?: SavedScript | null;
  saving: boolean;
  onClose: () => void;
  onSave: (data: SavedScriptInput) => Promise<void>;
}

export function ScriptEditorModal({
  open,
  initial,
  saving,
  onClose,
  onSave,
}: ScriptModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ScriptCategory>('system');
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTitle(initial?.title || '');
      setDescription(initial?.description || '');
      setCategory(initial?.category || 'system');
      setContent(initial?.content || '');
      setError(null);
    }
  }, [open, initial]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    const trimmedContent = content.trim();

    if (!trimmedTitle || trimmedTitle.length > VALIDATION.SCRIPT_TITLE_MAX) {
      setError(`Titel muss zwischen 1 und ${VALIDATION.SCRIPT_TITLE_MAX} Zeichen lang sein.`);
      return;
    }
    if (trimmedDesc.length > VALIDATION.SCRIPT_DESC_MAX) {
      setError(`Beschreibung darf maximal ${VALIDATION.SCRIPT_DESC_MAX} Zeichen lang sein.`);
      return;
    }
    if (!trimmedContent || trimmedContent.length > VALIDATION.SCRIPT_CONTENT_MAX) {
      setError(`Skript-Code muss zwischen 1 und ${VALIDATION.SCRIPT_CONTENT_MAX} Zeichen lang sein.`);
      return;
    }

    try {
      await onSave({
        title: trimmedTitle,
        description: trimmedDesc,
        category,
        content: trimmedContent,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl bg-[#0d1220] border border-pink-500/40 shadow-[0_0_40px_-8px_rgba(255,42,133,0.3)] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h2 className="font-display font-semibold text-lg text-slate-100">
            {initial ? 'Skript bearbeiten' : 'Neues Skript speichern'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 rounded-lg bg-pink-500/15 border border-pink-500/40 text-xs text-pink-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Skript-Titel
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={VALIDATION.SCRIPT_TITLE_MAX}
                placeholder="z. B. Nginx Logs analysieren"
                className="w-full bg-[#060912] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-pink-400"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Kategorie
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ScriptCategory)}
                className="w-full bg-[#060912] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-pink-400"
              >
                {(Object.keys(CATEGORY_LABELS) as ScriptCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Kurzbeschreibung (optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={VALIDATION.SCRIPT_DESC_MAX}
              placeholder="Was macht dieses Skript?"
              className="w-full bg-[#060912] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-pink-400"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-slate-300">
                Shell-Befehle
              </label>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {content.length} / {VALIDATION.SCRIPT_CONTENT_MAX}
              </span>
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={VALIDATION.SCRIPT_CONTENT_MAX}
              rows={7}
              placeholder={'#!/bin/bash\nuptime\ndf -h'}
              className="w-full bg-[#05070e] border border-white/15 rounded-lg px-3.5 py-2.5 text-xs font-mono leading-relaxed text-cyan-200 focus:outline-none focus:border-pink-400"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-white/10 text-slate-300 hover:bg-white/5 transition-colors"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-pink-500 text-white hover:bg-pink-400 disabled:opacity-50 transition-colors"
            >
              {saving ? 'Speichert…' : 'Speichern'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
