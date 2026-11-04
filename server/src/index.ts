import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

import http from 'http';
import { app } from './app';
import { assertProductionConfig } from './config/env';
import { initRealtime } from './realtime/socket';
import { DispatchService } from './services/DispatchService';

const warnings = assertProductionConfig(); // throws on insecure production config
warnings.forEach((w) => console.warn(`[WORKFORCE Config] ${w}`));

const PORT = parseInt(process.env.PORT || '5000', 10);
const server = http.createServer(app);
initRealtime(server);

if (process.env.DISABLE_BACKGROUND_WORKERS !== 'true') {
  DispatchService.startSweeper(parseInt(process.env.DISPATCH_SWEEP_MS || '15000', 10));
}

server.listen(PORT, () => {
  console.log(`[WORKFORCE Server] Listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
});

const shutdown = () => {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
