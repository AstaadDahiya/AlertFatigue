import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { analyzeRouter } from './routes/analyze.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  methods: ['GET', 'POST'],
}));

app.use(express.json({ limit: '2mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', mode: process.env.SPLUNK_HOST ? 'live' : 'demo' });
});

// Analysis routes
app.use('/api', analyzeRouter);

app.listen(PORT, () => {
  const mode = process.env.SPLUNK_HOST ? 'LIVE (Splunk connected)' : 'DEMO (mock data)';
  console.log(`\n  ⚡ AlertFatigue server running on http://localhost:${PORT}`);
  console.log(`  📡 Mode: ${mode}\n`);
});
