import { useState } from 'react';
import PropTypes from 'prop-types';
import { decideComparison, flagClaim, setVerdict } from '../api/claims';
import { apiMessage, externalArticleUrl, formatDateTime } from '../utils/presentation';

const fieldClass = 'editorial-field';
const buttonClass = 'editorial-button';

function useSubmission(onSaved) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const submit = async (event, save, message) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setBusy(true);
    setFeedback(null);
    try {
      await save(fields);
      form.reset();
      setFeedback({ ok: true, message });
      onSaved();
    } catch (error) {
      setFeedback({ ok: false, message: apiMessage(error, 'Could not save the review.') });
    } finally {
      setBusy(false);
    }
  };
  return { busy, feedback, submit };
}

function Feedback({ feedback }) {
  if (!feedback) return null;
  return <p role={feedback.ok ? 'status' : 'alert'} className={feedback.ok ? 'text-green-800' : 'text-red-700'}>{feedback.message}</p>;
}
Feedback.propTypes = { feedback: PropTypes.shape({ ok: PropTypes.bool, message: PropTypes.string }) };

export function FlagForm({ claimId, onSaved, label = 'Flag this claim' }) {
  const { busy, feedback, submit } = useSubmission(onSaved);
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-sm editorial-link">{label}</summary>
      <form className="mt-2 grid gap-2" onSubmit={(event) => submit(event, ({ reason }) => flagClaim(claimId, reason), 'Flag submitted.')}>
        <label className="block text-sm">Reason<textarea name="reason" placeholder="Explain what should be checked" required maxLength={500} className={fieldClass} /></label>
        <button disabled={busy} className={buttonClass}>{busy ? 'Sending...' : 'Send flag'}</button>
        <Feedback feedback={feedback} />
      </form>
    </details>
  );
}
FlagForm.propTypes = { claimId: PropTypes.string.isRequired, onSaved: PropTypes.func.isRequired, label: PropTypes.string };

export function VerdictForm({ claimId, valueId, version, onSaved }) {
  const { busy, feedback, submit } = useSubmission(onSaved);
  return (
    <form className="mt-3 grid gap-2 border-t pt-3" onSubmit={(event) => submit(event, (fields) =>
      setVerdict(claimId, { ...fields, valueId, expectedVersion: version }), 'Verdict published.')}>
      <label className="block text-sm">Verdict
        <select name="verdict" className={fieldClass} defaultValue="" required>
          <option value="" disabled>Select a verdict</option>
          {['Verified', 'Disputed', 'Debunked'].map((option) => <option key={option}>{option}</option>)}
        </select>
      </label>
      <label className="block text-sm">Evidence URL<input name="evidenceUrl" type="url" required className={fieldClass} /></label>
      <label className="block text-sm">Review note<textarea name="note" required maxLength={1000} className={fieldClass} /></label>
      <button disabled={busy} className={buttonClass}>{busy ? 'Publishing...' : 'Publish verdict'}</button>
      <Feedback feedback={feedback} />
    </form>
  );
}
VerdictForm.propTypes = {
  claimId: PropTypes.string.isRequired, valueId: PropTypes.string.isRequired,
  version: PropTypes.number.isRequired, onSaved: PropTypes.func.isRequired,
};

export function ComparisonForm({ storyId, comparisonId, version, onSaved }) {
  const { busy, feedback, submit } = useSubmission(onSaved);
  return (
    <form className="mt-3 grid gap-2" onSubmit={(event) => submit(event, (fields) =>
      decideComparison(comparisonId, { ...fields, storyId, expectedVersion: version }), 'Comparison decision saved.')}>
      <label className="block text-sm">Comparison decision
        <select name="decision" className={fieldClass} defaultValue="" required>
          <option value="" disabled>Select a decision</option>
          <option>Confirmed</option><option>Rejected</option>
        </select>
      </label>
      <label className="block text-sm">Decision note<textarea name="note" required maxLength={1000} className={fieldClass} /></label>
      <button disabled={busy} className={buttonClass}>{busy ? 'Saving...' : 'Save decision'}</button>
      <Feedback feedback={feedback} />
    </form>
  );
}
ComparisonForm.propTypes = {
  storyId: PropTypes.string.isRequired, comparisonId: PropTypes.string.isRequired,
  version: PropTypes.number.isRequired, onSaved: PropTypes.func.isRequired,
};

export function ReviewHistory({ history }) {
  if (!history?.length) return null;
  return (
    <details className="mt-3">
      <summary className="cursor-pointer text-sm">Review history ({history.length})</summary>
      <ol className="mt-2 space-y-2 text-sm">
        {history.map((entry) => {
          const link = externalArticleUrl(entry.evidenceUrl);
          return (
            <li className="rounded border p-2" key={entry.version}>
              <p className="font-medium">{entry.decision} &middot; {entry.reviewer?.name || 'Reviewer'}</p>
              <p className="text-gray-600">{formatDateTime(entry.reviewedAt)}</p>
              <p className="break-words">{entry.note}</p>
              {link && <a href={link} target="_blank" rel="noreferrer" className="editorial-link">Evidence source</a>}
            </li>
          );
        })}
      </ol>
    </details>
  );
}
ReviewHistory.propTypes = { history: PropTypes.arrayOf(PropTypes.object) };
