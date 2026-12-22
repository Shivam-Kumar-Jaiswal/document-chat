import { Router } from 'express';
import { config } from '../config.js';

const router = Router({ mergeParams: true });

router.post('/', async (req, res) => {
  const question = String(req.body?.question ?? '').trim();
  if (!question || question.length > 1000) {
    return res.status(400).json({ error: 'Question is required (max 1000 characters)' });
  }

  try {
    const aiResponse = await fetch(`${config.aiServiceUrl}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Key': config.internalApiKey,
      },
      body: JSON.stringify({ workspace_id: req.workspace.id, question }),
      signal: AbortSignal.timeout(60_000),
    });

    if (!aiResponse.ok) {
      console.error('AI service error', aiResponse.status, await aiResponse.text());
      return res.status(502).json({ error: 'The AI service could not answer right now' });
    }

    res.json(await aiResponse.json());
  } catch (err) {
    console.error(err);
    res.status(502).json({ error: 'The AI service is not reachable' });
  }
});

export default router;