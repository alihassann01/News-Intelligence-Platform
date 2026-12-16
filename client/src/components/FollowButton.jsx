import { useState } from 'react';
import PropTypes from 'prop-types';
import { follow, getFollows, unfollow } from '../api/notifications';
import { useApiResource } from '../hooks/useApiResource';
import { apiMessage } from '../utils/presentation';

export default function FollowButton({ kind, target }) {
  const { data, loading, error, reload } = useApiResource(getFollows);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const following = Boolean(data?.follows.some((entry) => entry.kind === kind && entry.target === target));

  const toggle = async () => {
    setBusy(true);
    setSaveError(null);
    try {
      await (following ? unfollow : follow)(kind, target);
      reload();
    } catch (error) {
      setSaveError(apiMessage(error, 'Could not update this follow.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3">
      <button type="button" onClick={error ? reload : toggle} disabled={busy || loading}
        className="rounded border border-blue-700 px-3 py-2 text-sm text-blue-700 disabled:opacity-40">
        {error ? 'Retry follow status' : (following ? 'Unfollow ' : 'Follow ') + kind}
      </button>
      {error && <p role="alert" className="text-sm text-red-700">{apiMessage(error, 'Could not load follow status.')}</p>}
      {saveError && <p role="alert" className="text-sm text-red-700">{saveError}</p>}
    </div>
  );
}

FollowButton.propTypes = {
  kind: PropTypes.oneOf(['story', 'topic']).isRequired, target: PropTypes.string.isRequired
};
