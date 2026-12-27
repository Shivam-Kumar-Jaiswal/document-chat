import { Router } from 'express';
import { query, withTransaction } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireMembership } from '../middleware/membership.js';
const router = Router();

router.use(requireAuth);

router.post('/', async (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  if (!name || name.length > 100) {
    return res.status(400).json({ error: 'Name is required (max 100 characters)' });
  }

  try {
    const workspace = await withTransaction(async (client) => {
      const ws = await client.query(
        'INSERT INTO workspaces (name) VALUES ($1) RETURNING id, name, created_at',
        [name]
      );
      await client.query(
        "INSERT INTO memberships (user_id, workspace_id, role) VALUES ($1, $2, 'owner')",
        [req.user.id, ws.rows[0].id]
      );
      return ws.rows[0];
    });
    res.status(201).json({ workspace });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

router.get('/', async (req, res) => {
  try {
    const result = await query(
      `SELECT w.id, w.name, m.role
       FROM workspaces w
       JOIN memberships m ON m.workspace_id = w.id
       WHERE m.user_id = $1
       ORDER BY w.created_at`,
      [req.user.id]
    );
    res.json({ workspaces: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});
router.delete('/:workspaceId', requireMembership, async (req, res) => {
  if (req.workspace.role !== 'owner') {
    return res.status(403).json({ error: 'Only the owner can delete a workspace' });
  }

  try {
    await query('DELETE FROM workspaces WHERE id = $1', [req.workspace.id]);
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

export default router;