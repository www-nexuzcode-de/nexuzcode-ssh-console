export type AuthType = 'password' | 'privateKey';
export type EnvironmentType = 'production' | 'staging' | 'development' | 'other';
export type AccentColor = 'cyan' | 'magenta' | 'emerald' | 'amber';
export type ScriptCategory = 'system' | 'docker' | 'network' | 'deploy' | 'custom';
export type SessionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

export const VALIDATION = {
  NAME_MAX: 80,
  HOST_MAX: 253,
  HOST_REGEX: /^[a-zA-Z0-9.:-]+$/,
  USERNAME_MAX: 64,
  USERNAME_REGEX: /^[a-zA-Z0-9._-]+$/,
  NOTES_MAX: 300,
  SCRIPT_TITLE_MAX: 100,
  SCRIPT_DESC_MAX: 240,
  SCRIPT_CONTENT_MAX: 8000,
} as const;

export interface ServerConnection {
  id: string;
  ownerId: string;
  name: string;
  host: string;
  port: number;
  username: string;
  authType: AuthType;
  environment: EnvironmentType;
  accentColor: AccentColor;
  notes: string;
}

export interface ServerConnectionInput {
  name: string;
  host: string;
  port: number;
  username: string;
  authType: AuthType;
  environment: EnvironmentType;
  accentColor: AccentColor;
  notes: string;
}

export interface SavedScript {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: ScriptCategory;
  content: string;
}

export interface SavedScriptInput {
  title: string;
  description: string;
  category: ScriptCategory;
  content: string;
}

export interface VolatileCredentials {
  authType: AuthType;
  password?: string;
  privateKey?: string;
  passphrase?: string;
}

export interface TerminalSession {
  id: string;
  connectionId?: string;
  title: string;
  host: string;
  port: number;
  username: string;
  accentColor: AccentColor;
  credentials: VolatileCredentials;
  status: SessionStatus;
  statusMessage?: string;
}

export const ENVIRONMENT_LABELS: Record<EnvironmentType, string> = {
  production: 'Produktion',
  staging: 'Staging',
  development: 'Entwicklung',
  other: 'Sonstige',
};

export const CATEGORY_LABELS: Record<ScriptCategory, string> = {
  system: 'System',
  docker: 'Docker',
  network: 'Netzwerk',
  deploy: 'Deploy',
  custom: 'Custom',
};

export const ACCENT_STYLES: Record<
  AccentColor,
  { text: string; border: string; bg: string; glow: string; label: string }
> = {
  cyan: {
    text: 'text-cyan-300',
    border: 'border-cyan-400/50',
    bg: 'bg-cyan-400',
    glow: 'shadow-[0_0_14px_-3px_rgba(0,240,255,0.45)]',
    label: 'Neon-Cyan',
  },
  magenta: {
    text: 'text-pink-400',
    border: 'border-pink-500/50',
    bg: 'bg-pink-500',
    glow: 'shadow-[0_0_14px_-3px_rgba(255,42,133,0.45)]',
    label: 'Neon-Magenta',
  },
  emerald: {
    text: 'text-emerald-300',
    border: 'border-emerald-400/50',
    bg: 'bg-emerald-400',
    glow: 'shadow-[0_0_14px_-3px_rgba(0,255,157,0.45)]',
    label: 'Neon-Smaragd',
  },
  amber: {
    text: 'text-amber-300',
    border: 'border-amber-400/50',
    bg: 'bg-amber-400',
    glow: 'shadow-[0_0_14px_-3px_rgba(255,184,0,0.45)]',
    label: 'Neon-Amber',
  },
};

export const STARTER_SCRIPTS: SavedScriptInput[] = [
  {
    title: 'System-Status & RAM',
    description: 'Zeigt Uptime, CPU-Last, Arbeitsspeicher und Festplattenbelegung kompakt an.',
    category: 'system',
    content: 'uptime\nfree -h\ndf -h /',
  },
  {
    title: 'Docker Container Übersicht',
    description: 'Listet alle laufenden Container mit Status, Ports und Ressourcenverbrauch.',
    category: 'docker',
    content: 'docker ps --format "table {{.Names}}\\t{{.Status}}\\t{{.Ports}}"\ndocker stats --no-stream',
  },
  {
    title: 'Offene TCP-Ports prüfen',
    description: 'Zeigt alle aktiven Listening-Sockets inklusive zugehöriger Prozesse.',
    category: 'network',
    content: 'ss -tulpen',
  },
  {
    title: 'Letzte SSH-Anmeldeversuche',
    description: 'Prüft die letzten 20 Zeilen des Authentifizierungs-Logs auf dem Server.',
    category: 'system',
    content: 'sudo tail -n 20 /var/log/auth.log || journalctl -u ssh -n 20 --no-pager',
  },
  {
    title: 'Git-Status & Neustart-Check',
    description: 'Prüft aktuellen Branch, letzte Commits und systemd-Dienststatus.',
    category: 'deploy',
    content: 'git status -sb\ngit log -n 5 --oneline',
  },
];
