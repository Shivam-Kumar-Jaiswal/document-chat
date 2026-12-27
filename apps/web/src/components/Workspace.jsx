import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import Chat from './Chat';

const MAX_MB = 10;

export default function Workspace({ workspace, onBack }) {
  const [docs, setDocs] = useState([]);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api.documents(workspace.id);
      setDocs(d.documents);
    } catch (err) {
      setError(err.message);
    }
  }, [workspace.id]);

  useEffect(() => {
    load();
  }, [load]);

  const hasActive = docs.some(
    (d) => d.status === 'pending' || d.status === 'processing'
  );

  useEffect(() => {
    if (!hasActive) return;
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [hasActive, load]);

  async function onFileChosen(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.type !== 'application/pdf') return setError('Please choose a PDF file.');
    if (file.size > MAX_MB * 1024 * 1024) return setError(`File is larger than ${MAX_MB} MB.`);

    setError('');
    setUploading(true);
    try {
      await api.upload(workspace.id, file);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function remove(doc) {
    if (!window.confirm(`Delete "${doc.filename}"?`)) return;
    try {
      await api.deleteDocument(workspace.id, doc.id);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const readyCount = docs.filter((d) => d.status === 'ready').length;

  return (
    <main>
      <button className="link" onClick={onBack}>← All workspaces</button>
      <h2>{workspace.name}</h2>
      {error && <p className="error">{error}</p>}

      <div className="split">
        <section className="card">
          <h3>Documents</h3>
          <input
            type="file"
            accept="application/pdf"
            onChange={onFileChosen}
            disabled={uploading}
          />
          {uploading && <p className="muted">Uploading…</p>}
          {docs.length === 0 ? (
            <p className="muted">No documents yet.</p>
          ) : (
            <ul className="list">
              {docs.map((d) => (
                <li key={d.id}>
                  <div>
                    <div>{d.filename}</div>
                    <span className={`badge ${d.status}`}>{d.status}</span>
                    {d.status === 'ready' && d.page_count && (
                      <span className="muted"> {d.page_count} pages</span>
                    )}
                    {d.status === 'failed' && d.error && (
                      <div className="error">{d.error}</div>
                    )}
                  </div>
                  <button className="secondary" onClick={() => remove(d)}>Delete</button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <Chat workspaceId={workspace.id} canAsk={readyCount > 0} />
      </div>
    </main>
  );
}