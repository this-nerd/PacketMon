import express from 'express';
import { createServer } from 'http';
import * as net from 'net';
import * as fs from 'fs';
import { Server } from 'socket.io';
import cors from 'cors';
import { ProxyClient } from './proxy';

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// ── Packet Dictionary ──────────────────────────────────────────────────────
const DICT_PATH = './packet_dict.json';

interface DictEntry {
  name: string;
  description: string;
  direction: 'RX' | 'TX' | 'BOTH';
  tags: string[];
}

function loadDict(): Record<string, DictEntry> {
  try {
    return JSON.parse(fs.readFileSync(DICT_PATH, 'utf-8'));
  } catch {
    return {};
  }
}

function saveDict(dict: Record<string, DictEntry>) {
  fs.writeFileSync(DICT_PATH, JSON.stringify(dict, null, 2));
}

// Auto-register missing packet IDs seen in the wild
const seenIds = new Set<string>();
function autoRegisterPacket(id: number, direction: 'RX' | 'TX') {
  const key = `0x${id.toString(16).toUpperCase().padStart(2, '0')}`;
  if (seenIds.has(key)) return;
  seenIds.add(key);
  const dict = loadDict();
  if (!dict[key]) {
    dict[key] = { name: '', description: '', direction, tags: [] };
    saveDict(dict);
    io.emit('dict_updated', dict);
  }
}

// GET full dictionary
app.get('/api/dict', (req, res) => {
  res.json(loadDict());
});

// PUT a single entry (create or update)
app.put('/api/dict/:id', (req, res) => {
  const key = req.params.id; // e.g. "0x30"
  const { name, description, direction, tags } = req.body as DictEntry;
  const dict = loadDict();
  dict[key] = { name, description, direction: direction || 'BOTH', tags: tags || [] };
  saveDict(dict);
  io.emit('dict_updated', dict);
  res.json({ ok: true, entry: dict[key] });
});

// DELETE an entry
app.delete('/api/dict/:id', (req, res) => {
  const key = req.params.id;
  const dict = loadDict();
  delete dict[key];
  saveDict(dict);
  io.emit('dict_updated', dict);
  res.json({ ok: true });
});

// ── Active Proxy Clients ───────────────────────────────────────────────────
const activeClients: Map<number, ProxyClient> = new Map(); // port → proxy client
const POKEMMO_HOST = '185.180.13.145';

io.on('connection', (socket) => {
  console.log('[Dashboard] Client connected:', socket.id);

  // Send current dictionary immediately on connect
  socket.emit('dict_updated', loadDict());

  socket.on('disconnect', () => {
    console.log('[Dashboard] Client disconnected:', socket.id);
  });

  socket.on('inject_packet', (data) => {
    try {
      const { direction, bytes, port } = data;
      const buffer = Buffer.from(bytes);
      const id = buffer[0];
      const payload = buffer.subarray(1);

      // Route to the specific port's proxy client, default to game server (7777)
      const targetPort = port || 7777;
      const client = activeClients.get(targetPort);

      console.log(`[Dashboard] Injecting ${direction} Packet: 0x${id.toString(16)} length: ${payload.length} → port ${targetPort} (${client ? 'connected' : 'NOT CONNECTED'})`);

      if (client) {
        client.sendPacket(direction, id, payload);
      } else {
        console.warn(`[Dashboard] No active proxy client on port ${targetPort}. Active ports: ${[...activeClients.keys()].join(', ')}`);
      }
    } catch(e) {
      console.error("[Dashboard] Packet injection failed: ", e);
    }
  });
});

async function startProxies() {
  try {
    const ports = [2106, 7777, 7778];
    for (const port of ports) {
      const tcpServer = net.createServer((socket) => {
        console.log(`[PacketMon] Native TCP Connection Received on Port ${port}!`);
        
        const proxyClient = new ProxyClient(socket, POKEMMO_HOST, port);
        activeClients.set(port, proxyClient);
        // Notify dashboard which ports are live
        io.emit('active_ports', [...activeClients.keys()]);

        proxyClient.onPacketDecrypted = (direction: 'RX' | 'TX', id: number, payload: Buffer) => {
          autoRegisterPacket(id, direction);
          const arr = [id, ...Array.from(payload)];
          const packetId = Math.random().toString(36).substring(7);
          
          io.emit('packet', {
            id: packetId,
            direction,
            timestamp: Date.now(),
            bytes: arr,
            length: arr.length
          });
        };
        
        socket.on('close', () => {
          activeClients.delete(port);
          io.emit('active_ports', [...activeClients.keys()]);
        });
      });

      tcpServer.listen(port, '127.0.0.1', () => {
        console.log(`[PacketMon] TCP Route Proxy listening locally on 127.0.0.1:${port}`);
      });
    }
  } catch (e) {
    console.error(`[PacketMon] Failed to start local proxies: `, e);
  }
}

httpServer.listen(3001, () => {
  console.log('Server running on port 3001');
  startProxies();
});
