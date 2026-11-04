import { io, Socket } from 'socket.io-client';
import { getAuthToken } from '../api';

let socket: Socket | null = null;

/** Authenticated realtime connection (Socket.IO at /api/socket.io). */
export function getSocket(): Socket | null {
  const token = getAuthToken();
  if (!token) return null;
  if (socket && socket.connected) return socket;
  if (socket) socket.disconnect();
  socket = io({ path: '/api/socket.io', auth: { token }, transports: ['websocket', 'polling'] });
  return socket;
}

export function closeSocket() {
  socket?.disconnect();
  socket = null;
}
