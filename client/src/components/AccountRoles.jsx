import { useState } from 'react';
import { findAccount, updateAccountRole } from '../api/auth';
import { useAuth } from '../context/useAuth';
import { apiMessage } from '../utils/presentation';

export default function AccountRoles() {
  const { user } = useAuth();
  const [email, setEmail] = useState('');
  const [account, setAccount] = useState(null);
  const [role, setRole] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(null);
  const ownAccount = account?.id === user.id;

  async function lookup(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(null);
    setAccount(null);
    try {
      const { data } = await findAccount(email.trim());
      setAccount(data.user);
      setRole(data.user.role);
    } catch (error) {
      setError(apiMessage(error, 'Could not find this account.'));
    } finally {
      setBusy(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    if (!account || ownAccount || role === account.role || busy) return;
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      const { data } = await updateAccountRole(account.id, role);
      setAccount(data.user);
      setRole(data.user.role);
      setSaved('Role saved for ' + data.user.name + '.');
    } catch (error) {
      setError(apiMessage(error, 'Could not change the role.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="account-roles" className="editorial-panel mt-6" aria-labelledby="account-roles-heading">
      <h2 id="account-roles-heading" className="updates-panel-heading">User roles</h2>
      <form onSubmit={lookup} className="flex flex-wrap items-end gap-2">
        <label className="grid flex-1 gap-1 text-sm font-medium">
          Account email
          <input className="editorial-field" type="email" value={email} maxLength={254} required disabled={busy}
            onChange={(event) => { setEmail(event.target.value); setAccount(null); setError(null); setSaved(null); }} />
        </label>
        <button type="submit" className="editorial-outline" disabled={busy}>Find account</button>
      </form>
      {account && (
        <form onSubmit={save} className="mt-4 grid gap-2 border-t pt-3">
          <p className="break-words font-semibold">{account.name} <span className="editorial-muted font-normal">({account.email})</span></p>
          <label className="grid max-w-xs gap-1 text-sm font-medium">Role
            <select className="editorial-field" value={role} onChange={(event) => setRole(event.target.value)} disabled={busy || ownAccount}>
              <option>Reader</option>
              <option>Fact-Checker</option>
              <option>Admin</option>
            </select>
          </label>
          {ownAccount && <p className="editorial-muted text-sm">You can manage other accounts from here.</p>}
          <button type="submit" className="editorial-button justify-self-start" disabled={busy || ownAccount || role === account.role}>Save role</button>
        </form>
      )}
      {error && <p className="mt-2 text-red-700" role="alert">{error}</p>}
      {saved && <p className="mt-2 text-green-800" role="status">{saved}</p>}
    </section>
  );
}
