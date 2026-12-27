import express from 'express';
import cors from 'cors';
import { query } from './db.js';
import { chatLimiter, authLimiter } from './middleware/rateLimit.js';
import { requireAuth } from './middleware/auth.js';
import { requireMembership } from './middleware/membership.js';
import documentRoutes from './routes/documents.js';
import authRoutes from './routes/auth.js';
import workspaceRoutes from './routes/workspaces.js';
import chatRoutes from './routes/chat.js';
const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(express.json());
app.use('/auth', authLimiter, authRoutes);
app.use(
  '/workspaces/:workspaceId/documents',
  requireAuth,
  requireMembership,
  documentRoutes
);
app.use(
  '/workspaces/:workspaceId/chat',
  requireAuth,
  requireMembership,
  chatLimiter,
  chatRoutes
);
app.use('/workspaces', workspaceRoutes);
app.get('/health', async (req, res) => {
  try {
    const result = await query('SELECT now() AS time');
    res.json({ status: 'ok', dbTime: result.rows[0].time });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: 'Database not reachable' });
  }
});

export default app;