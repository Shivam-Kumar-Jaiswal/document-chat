import { useState } from 'react';
import { getToken, setToken } from './api';
import Login from './components/Login';
import Workspaces from './components/Workspaces';
import Workspace from './components/Workspace';

export default function App() {
  const [token, setTokenState] = useState(getToken());
  const [workspace, setWorkspace] = useState(null);

  function handleLogin(newToken) {
    setToken(newToken);
    setTokenState(newToken);
  }

  function logout() {
    setToken(null);
    setTokenState(null);
    setWorkspace(null);
  }

  if (!token) return <Login onLogin={handleLogin} />;

  return (
    <div className="app">
      <header>
        <h1>DocChat</h1>
        <button className="secondary" onClick={logout}>Log out</button>
      </header>
      {workspace ? (
        <Workspace workspace={workspace} onBack={() => setWorkspace(null)} />
      ) : (
        <Workspaces onOpen={setWorkspace} />
      )}
    </div>
  );
}