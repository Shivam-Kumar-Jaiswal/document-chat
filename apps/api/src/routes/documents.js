import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import { query } from '../db.js';
import { config } from '../config.js';
import { isUuid } from '../utils.js';

const router = Router({ mergeParams: true });

const MAX_BYTES = 10 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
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
  if (req.file.buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
    return res.status(400).json({ error: 'File is not a valid PDF' });
  }

  const filename = path.basename(req.file.originalname).slice(0, 200);
  let doc;

  try {
    const result = await query(
      `INSERT INTO documents (workspace_id, uploaded_by, filename, storage_key)
       VALUES ($1, $2, $3, '')
       RETURNING id, filename, status, created_at`,
      [req.workspace.id, req.user.id, filename]
    );
    doc = result.rows[0];

    const form = new FormData();
    form.append('document_id', doc.id);
    form.append('workspace_id', req.workspace.id);
    form.append(
      'file',
      new Blob([req.file.buffer], { type: 'application/pdf' }),
      'document.pdf'
    );

    const aiRes = await fetch(`${config.aiServiceUrl}/ingest`, {
      method: 'POST',
      headers: { 'X-Internal-Key': config.internalApiKey },
      body: form,
      signal: AbortSignal.timeout(90_000),
    });
    if (!aiRes.ok) throw new Error(`AI service answered ${aiRes.status}`);

    res.status(202).json({ document: doc });
  } catch (err) {
    console.error(err);
    if (doc) {
      await query('DELETE FROM documents WHERE id = $1', [doc.id]).catch(() => {});
    }
    res.status(502).json({ error: 'Could not start processing the file. Please try again.' });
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
      'DELETE FROM documents WHERE id = $1 AND workspace_id = $2',
      [req.params.documentId, req.workspace.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

export default router;