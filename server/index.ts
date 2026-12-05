import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import type { ClientEvents, ServerEvents } from '../shared/protocol/SocketEvents.js';
import { RoomManager } from './RoomManager.js';

const app = express();
app.disable('x-powered-by');
app.get('/healthz', (_request, response) => response.json({ ok: true }));
const http = createServer(app);
const io = new Server<ClientEvents, ServerEvents>(http, {
  maxHttpBufferSize: 4096,
  cors: { origin: 'https://localhost', methods: ['GET', 'POST'] },
});
const rooms = new RoomManager(io);
const root = fileURLToPath(new URL(process.env.POOL_DEV === '1' ? '../client/' : '../../../client/dist/', import.meta.url));
if (process.env.POOL_DEV === '1') {
  const { createServer: vite } = await import('vite');
  const dev = await vite({ root, server: { middlewareMode: true } });
  app.use(dev.middlewares);
} else if (existsSync(root)) {
  app.use(express.static(root));
  app.get('/', (_request, response) => response.sendFile('index.html', { root }));
}

const port = Number(process.env.PORT ?? 3000);
http.listen(port, '0.0.0.0', () => console.log(`Pool service listening on ${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    rooms.close();
    io.close(() => process.exit(0));
  });
}
