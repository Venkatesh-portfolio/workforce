import dotenv from 'dotenv';
import path from 'path';
import { app } from './app';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const PORT = parseInt(process.env.PORT || '5000', 10);

app.listen(PORT, () => {
  console.log(`[WORKFORCE Server] Running on http://localhost:${PORT}`);
  console.log(`[WORKFORCE Server] Health check: http://localhost:${PORT}/api/health`);
});
