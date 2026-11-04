import { Server as HttpServer } from 'http';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { getCorsOrigins, getJwtSecret, isProduction } from '../config/env';

let io: Server | null = null;

export function initRealtime(httpServer: HttpServer) {
  const origins = getCorsOrigins();
  io = new Server(httpServer, {
    path: '/api/socket.io',
    cors: { origin: !isProduction() && origins.length === 0 ? true : origins, credentials: true },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    try {
      const decoded = jwt.verify(String(token), getJwtSecret(), { algorithms: ['HS256'] }) as any;
      socket.data.user = { id: decoded.id, role: decoded.role };
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const { id, role } = socket.data.user;
    socket.join(`user:${id}`);
    if (role === 'ADMIN' || role === 'SUPER_ADMIN') socket.join('admins');
  });
}

export function emitToUser(userId: string, event: string, payload: any) {
  io?.to(`user:${userId}`).emit(event, payload);
}

export function emitToAdmins(event: string, payload: any) {
  io?.to('admins').emit(event, payload);
}

export function realtimeStatus() {
  return { enabled: !!io, connections: io ? io.engine.clientsCount : 0 };
}
