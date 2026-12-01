import express from 'express';
import cors from 'cors';
import { query } from './db.js';

const app = express();

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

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