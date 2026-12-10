import { query } from '../db.js';
import { isUuid } from '../utils.js';

export async function requireMembership(req, res, next) {
  const { workspaceId } = req.params;

  if (!isUuid(workspaceId)) {
    return res.status(404).json({ error: 'Workspace not found' });
  }

  try {
    const result = await query(
      'SELECT role FROM memberships WHERE user_id = $1 AND workspace_id = $2',
      [req.user.id, workspaceId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Workspace not found' });
    }

    req.workspace = { id: workspaceId, role: result.rows[0].role };
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
}