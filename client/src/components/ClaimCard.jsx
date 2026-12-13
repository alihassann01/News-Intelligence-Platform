import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { flagClaim, setVerdict } from '../api/claims';
import { useAuth } from '../context/AuthContext';

const VERDICT_STYLES = {
  True: 'bg-green-100 text-green-700',
  False: 'bg-red-100 text-red-700',
  Misleading: 'bg-orange-100 text-orange-700',
  Unverified: 'bg-gray-100 text-gray-600',
};

const VERDICTS = ['True', 'False', 'Misleading', 'Unverified'];

export default function ClaimCard({ claim, showVerdictControls = false }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [flagCount, setFlagCount] = useState(claim.flagCount);
  const [flagging, setFlagging] = useState(false);
  const [flagError, setFlagError] = useState('');

  const [verdict, setCurrentVerdict] = useState(claim.verdict || 'Unverified');
  const [selectedVerdict, setSelectedVerdict] = useState(claim.verdict || 'Unverified');
  const [submitting, setSubmitting] = useState(false);
  const [verdictError, setVerdictError] = useState('');
  const [verdictSuccess, setVerdictSuccess] = useState('');

  const handleFlag = async () => {
    if (!user) { navigate('/login'); return; }
    setFlagging(true);
    setFlagError('');
    try {
      const res = await flagClaim(claim.id, 'Disputed content');
      setFlagCount(res.data.flagCount);
    } catch (err) {
      if (err.response?.status === 429) {
        setFlagError("You've reached your daily flag limit (5 per day).");
      } else if (err.response?.status === 401) {
        navigate('/login');
      } else {
        setFlagError('Could not flag claim. Please try again.');
      }
    } finally {
      setFlagging(false);
    }
  };

  const handleVerdict = async () => {
    setSubmitting(true);
    setVerdictError('');
    setVerdictSuccess('');
    try {
      await setVerdict(claim.id, selectedVerdict);
      setCurrentVerdict(selectedVerdict);
      setVerdictSuccess('Verdict submitted.');
    } catch (err) {
      if (err.response?.status === 403) {
        setVerdictError("You don't have permission to submit verdicts.");
      } else {
        setVerdictError('Could not submit verdict. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="border rounded-lg p-4 bg-white">
      {/* Claim text */}
      <p className="text-gray-800 mb-3">{claim.text}</p>

      {/* Meta row */}
      <div className="flex flex-wrap items-center gap-3 mb-3">
        {/* Verdict badge */}
        <span className={`px-2 py-1 rounded text-sm font-medium ${VERDICT_STYLES[verdict] || VERDICT_STYLES.Unverified}`}>
          {verdict}
        </span>

        {/* Credibility bar */}
        {claim.credibilityScore !== undefined && claim.credibilityScore !== null && (
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <span>Credibility</span>
            <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 rounded-full"
                style={{ width: `${Math.round(claim.credibilityScore * 100)}%` }}
              />
            </div>
            <span>{Math.round(claim.credibilityScore * 100)}%</span>
          </div>
        )}

        {/* Flag count */}
        <span className="text-sm text-gray-500">🚩 {flagCount} flag{flagCount !== 1 ? 's' : ''}</span>

        {/* Conflicts */}
        {claim.conflicts?.length > 0 && (
          <span className="text-sm text-orange-600">⚠️ {claim.conflicts.length} conflict{claim.conflicts.length !== 1 ? 's' : ''}</span>
        )}
      </div>

      {/* Verdict by */}
      {claim.verdictBy && (
        <p className="text-xs text-gray-500 mb-3">Verified by {claim.verdictBy.name}</p>
      )}

      {/* Flag button — shown to logged-in users */}
      {user && (
        <div className="mb-3">
          <button
            onClick={handleFlag}
            disabled={flagging}
            className="text-sm px-3 py-1 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50"
          >
            {flagging ? 'Flagging…' : '🚩 Flag this claim'}
          </button>
          {flagError && <p className="text-xs text-red-600 mt-1">{flagError}</p>}
        </div>
      )}

      {/* Verdict controls — shown to Fact-Checkers and Admins */}
      {showVerdictControls && user && (user.role === 'Fact-Checker' || user.role === 'Admin') && (
        <div className="border-t pt-3 mt-2">
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={selectedVerdict}
              onChange={(e) => setSelectedVerdict(e.target.value)}
              className="border rounded px-2 py-1 text-sm bg-white"
            >
              {VERDICTS.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
            <button
              onClick={handleVerdict}
              disabled={submitting}
              className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Submitting…' : 'Submit Verdict'}
            </button>
          </div>
          {verdictError && <p className="text-xs text-red-600 mt-1">{verdictError}</p>}
          {verdictSuccess && <p className="text-xs text-green-600 mt-1">{verdictSuccess}</p>}
        </div>
      )}
    </div>
  );
}
