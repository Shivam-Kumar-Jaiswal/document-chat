import { useEffect, useState } from 'react';
import { api } from '../api';

export default function Workspaces({ onOpen }) {
  const [items, setItems] = useState(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .workspaces()
      .then((d) => setItems(d.workspaces))
      .catch((e) => {
        setError(e.message);
        setItems([]);
      });
  }, []);

  async function create(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setError('');
    try {
      const d = await api.createWorkspace(trimmed);
      setItems((prev) => [...(prev ?? []), { ...d.workspace, role: 'owner' }]);
      setName('');
    } catch (err) {
      setError(err.message);
    }
  }
    async function remove(w) {
    if (!window.confirm(`Delete "${w.name}" and everything inside it? This cannot be undone.`)) return;
    setError('');
    try {
      await api.deleteWorkspace(w.id);
      setItems((prev) => prev.filter((x) => x.id !== w.id));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main>
      <h2>Your workspaces</h2>
      {error && <p className="error">{error}</p>}
      {items === null ? (
        <p className="muted">Loading…</p>
      ) : items.length === 0 ? (
        <p className="muted">No workspaces yet. Create one below.</p>
      ) : (
        <ul className="list card">
          {items.map((w) => (
            <li key={w.id}>
              <button className="link" onClick={() => onOpen(w)}>{w.name}</button>
              <span className="muted">{w.role}</span>
              {w.role === 'owner' && (
                <button className="secondary" onClick={() => remove(w)}>Delete</button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={create} className="row">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New workspace name"
          maxLength={100}
        />
        <button type="submit">Create</button>
      </form>
    </main>
  );
}