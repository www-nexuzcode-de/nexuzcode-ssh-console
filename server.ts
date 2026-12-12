import express from 'express';
import http from 'http';
import path from 'path';
import dns from 'dns/promises';
import net from 'net';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';
import { Client as SSHClient, type ClientChannel } from 'ssh2';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const HOST_REGEX = /^[a-zA-Z0-9.:-]+$/;
const USERNAME_REGEX = /^[a-zA-Z0-9._-]+$/;

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
]);

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8 private
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  return false;
}

function isBlockedIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('::ffff:')) {
    const mappedV4 = normalized.slice(7);
    if (net.isIPv4(mappedV4)) return isBlockedIpv4(mappedV4);
  }
  if (normalized.startsWith('fe80:')) return true; // link-local
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // unique local
  return false;
}

async function resolveAndValidateHost(host: string): Promise<string> {
  const trimmed = host.trim().toLowerCase();
  if (!trimmed || trimmed.length > 253 || !HOST_REGEX.test(trimmed)) {
    throw new Error('Ungültiger Hostname oder IP-Adresse.');
  }
  if (BLOCKED_HOSTNAMES.has(trimmed)) {
    throw new Error('Lokale oder interne Metadaten-Adressen sind aus Sicherheitsgründen blockiert.');
  }

  const ipType = net.isIP(trimmed);
  if (ipType === 4) {
    if (isBlockedIpv4(trimmed)) {
      throw new Error('Private, Loopback- oder Link-Local-IP-Adressen sind aus Sicherheitsgründen blockiert.');
    }
    return trimmed;
  }
  if (ipType === 6) {
    if (isBlockedIpv6(trimmed)) {
      throw new Error('Private, Loopback- oder Link-Local-IPv6-Adressen sind aus Sicherheitsgründen blockiert.');
    }
    return trimmed;
  }

  const records = await dns.lookup(trimmed, { all: true });
  if (!records.length) {
    throw new Error('Hostname konnte nicht über DNS aufgelöst werden.');
  }
  for (const rec of records) {
    if (rec.family === 4 && isBlockedIpv4(rec.address)) {
      throw new Error('Der aufgelöste Host verweist auf eine blockierte interne/private IP-Adresse.');
    }
    if (rec.family === 6 && isBlockedIpv6(rec.address)) {
      throw new Error('Der aufgelöste Host verweist auf eine blockierte interne/private IPv6-Adresse.');
    }
  }
  return records[0].address;
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function isAllowedOrigin(req: http.IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const forwardedHost = req.headers['x-forwarded-host'];
    const hostHeader = typeof forwardedHost === 'string' ? forwardedHost.split(',')[0].trim() : req.headers.host;
    if (hostHeader && originHost === hostHeader) return true;
    if (process.env.APP_URL) {
      const appHost = new URL(process.env.APP_URL).host;
      if (originHost === appHost) return true;
    }
    return false;
  } catch {
    return false;
  }
}

type ConnectPayload = {
  type: 'connect';
  host: string;
  port: number;
  username: string;
  authType: 'password' | 'privateKey';
  password?: string;
  privateKey?: string;
  passphrase?: string;
  cols?: number;
  rows?: number;
};

type InputPayload = {
  type: 'input';
  data: string;
};

type ResizePayload = {
  type: 'resize';
  cols: number;
  rows: number;
};

type DisconnectPayload = {
  type: 'disconnect';
};

type ClientMessage = ConnectPayload | InputPayload | ResizePayload | DisconnectPayload;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'neonshell-ssh-gateway' });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 128 * 1024 });

  server.on('upgrade', (req, socket, head) => {
    const reqUrl = req.url ? req.url.split('?')[0] : '';
    if (reqUrl !== '/ws/ssh') {
      return;
    }
    if (!isAllowedOrigin(req)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws) => {
    let sshClient: SSHClient | null = null;
    let shellStream: ClientChannel | null = null;
    let closed = false;

    const cleanup = () => {
      if (closed) return;
      closed = true;
      try {
        shellStream?.close();
      } catch {
        // ignore
      }
      try {
        sshClient?.end();
      } catch {
        // ignore
      }
      shellStream = null;
      sshClient = null;
    };

    ws.on('close', cleanup);
    ws.on('error', cleanup);

    ws.on('message', async (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(raw.toString('utf8')) as ClientMessage;
      } catch {
        sendJson(ws, { type: 'error', message: 'Ungültiges Nachrichtenformat.' });
        return;
      }

      if (!msg || typeof msg.type !== 'string') {
        return;
      }

      if (msg.type === 'connect') {
        if (sshClient) {
          sendJson(ws, { type: 'error', message: 'Sitzung bereits aktiv.' });
          return;
        }

        const port = Number(msg.port);
        const username = typeof msg.username === 'string' ? msg.username.trim() : '';
        const authType = msg.authType === 'privateKey' ? 'privateKey' : 'password';
        const cols = Math.min(400, Math.max(20, Math.floor(Number(msg.cols) || 100)));
        const rows = Math.min(150, Math.max(5, Math.floor(Number(msg.rows) || 30)));

        if (!Number.isInteger(port) || port < 1 || port > 65535) {
          sendJson(ws, { type: 'error', message: 'Port muss zwischen 1 und 65535 liegen.' });
          return;
        }
        if (!username || username.length > 64 || !USERNAME_REGEX.test(username)) {
          sendJson(ws, { type: 'error', message: 'Ungültiger SSH-Benutzername.' });
          return;
        }
        if (authType === 'password' && (typeof msg.password !== 'string' || msg.password.length === 0 || msg.password.length > 1024)) {
          sendJson(ws, { type: 'error', message: 'Bitte ein gültiges Passwort eingeben.' });
          return;
        }
        if (authType === 'privateKey' && (typeof msg.privateKey !== 'string' || msg.privateKey.trim().length === 0 || msg.privateKey.length > 16384)) {
          sendJson(ws, { type: 'error', message: 'Bitte einen gültigen Private Key im PEM/OpenSSH-Format eingeben.' });
          return;
        }

        let resolvedIp: string;
        try {
          resolvedIp = await resolveAndValidateHost(msg.host);
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Host-Validierung fehlgeschlagen.';
          sendJson(ws, { type: 'error', message });
          return;
        }

        sendJson(ws, { type: 'status', status: 'connecting', message: `Verbinde mit ${msg.host}:${port}…` });

        const client = new SSHClient();
        sshClient = client;

        client.on('ready', () => {
          if (closed) {
            client.end();
            return;
          }
          client.shell({ term: 'xterm-256color', cols, rows }, (err, stream) => {
            if (err) {
              sendJson(ws, { type: 'error', message: `Shell konnte nicht gestartet werden: ${err.message}` });
              cleanup();
              return;
            }
            shellStream = stream;
            sendJson(ws, { type: 'status', status: 'connected', message: 'SSH-Sitzung aktiv' });

            stream.on('data', (chunk: Buffer) => {
              sendJson(ws, { type: 'data', data: chunk.toString('utf8') });
            });

            stream.stderr.on('data', (chunk: Buffer) => {
              sendJson(ws, { type: 'data', data: chunk.toString('utf8') });
            });

            stream.on('close', () => {
              sendJson(ws, { type: 'status', status: 'disconnected', message: 'Remote-Shell geschlossen' });
              cleanup();
            });
          });
        });

        client.on('error', (err) => {
          sendJson(ws, { type: 'error', message: `SSH-Verbindungsfehler: ${err.message}` });
          cleanup();
        });

        client.on('close', () => {
          if (!closed) {
            sendJson(ws, { type: 'status', status: 'disconnected', message: 'Verbindung getrennt' });
            cleanup();
          }
        });

        try {
          client.connect({
            host: resolvedIp,
            port,
            username,
            readyTimeout: 15000,
            keepaliveInterval: 15000,
            keepaliveCountMax: 3,
            ...(authType === 'password'
              ? { password: msg.password }
              : {
                  privateKey: msg.privateKey,
                  passphrase: typeof msg.passphrase === 'string' && msg.passphrase.length > 0 ? msg.passphrase : undefined,
                }),
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : 'SSH-Verbindungsaufbau fehlgeschlagen.';
          sendJson(ws, { type: 'error', message });
          cleanup();
        }
      } else if (msg.type === 'input') {
        if (shellStream && typeof msg.data === 'string') {
          shellStream.write(msg.data);
        }
      } else if (msg.type === 'resize') {
        if (shellStream) {
          const cols = Math.min(400, Math.max(20, Math.floor(Number(msg.cols) || 100)));
          const rows = Math.min(150, Math.max(5, Math.floor(Number(msg.rows) || 30)));
          shellStream.setWindow(rows, cols, 0, 0);
        }
      } else if (msg.type === 'disconnect') {
        sendJson(ws, { type: 'status', status: 'disconnected', message: 'Sitzung vom Benutzer beendet' });
        cleanup();
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`NeonShell server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NeonShell server:', err);
  process.exit(1);
});
