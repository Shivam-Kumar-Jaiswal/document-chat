import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { query } from '../db.js';
import { isUuid } from '../utils.js';
import { UPLOAD_ROOT, removeFile, looksLikePdf } from '../storage.js';

const router = Router({ mergeParams: true });

const MAX_BYTES = 10 * 1024 * 1024;

const upload = multer({
  storage: multer.diskStorage({
    destination: async (req, file, cb) => {
      try {
        const dir = path.join(UPLOAD_ROOT, req.params.workspaceId);
        await fs.mkdir(dir, { recursive: true });
        cb(null, dir);
      } catch (err) {
        cb(err);
      }
    },
    filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}.pdf`),
  }),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) => cb(null, file.mimetype === 'application/pdf'),
});

function handleUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ error: 'File too large (max 10 MB)' });
      }
      return res.status(400).json({ error: err.message });
    }
    if (err) return next(err);
    next();
  });
}

router.post('/', handleUpload, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Attach a PDF in the "file" field' });
  }

  const storageKey = `${req.workspace.id}/${req.file.filename}`;

  try {
    if (!(await looksLikePdf(req.file.path))) {
      await removeFile(storageKey);
      return res.status(400).json({ error: 'File is not a valid PDF' });
    }

    const filename = path.basename(req.file.originalname).slice(0, 200);
    const result = await query(
      `INSERT INTO documents (workspace_id, uploaded_by, filename, storage_key)
       VALUES ($1, $2, $3, $4)
       RETURNING id, filename, status, created_at`,
      [req.workspace.id, req.user.id, filename, storageKey]
    );
    res.status(202).json({ document: result.rows[0] });
  } catch (err) {
    await removeFile(storageKey).catch(() => {});
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

router.get('/', async (req, res) => {
  try {
    const result = await query(
      `SELECT id, filename, status, error, page_count, created_at
       FROM documents
       WHERE workspace_id = $1
       ORDER BY created_at DESC`,
      [req.workspace.id]
    );
    res.json({ documents: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

router.delete('/:documentId', async (req, res) => {
  if (!isUuid(req.params.documentId)) {
    return res.status(404).json({ error: 'Document not found' });
  }

  try {
    const result = await query(
      `DELETE FROM documents
       WHERE id = $1 AND workspace_id = $2
       RETURNING storage_key`,
      [req.params.documentId, req.workspace.id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }

    await removeFile(result.rows[0].storage_key).catch((e) =>
      console.error('File cleanup failed', e)
    );
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

export default router;