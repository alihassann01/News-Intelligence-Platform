import { useState } from 'react';
import PropTypes from 'prop-types';
import { assessStoryImpact, clearStoryImpact } from '../api/stories';
import { apiMessage } from '../utils/presentation';

const consequenceOptions = [
  ['limited', 'Limited disruption or harm'],
  ['substantial', 'Substantial harm, disruption, or rights impact'],
  ['severe', 'Severe harm or threat to safety, rights, or essential services']
];
const reachOptions = [
  ['limited', 'Limited to a site or community'],
  ['regional', 'Affects a city, region, or multiple communities'],
  ['widespread', 'National, international, or multi-region']
];
const urgencyOptions = [
  ['ongoing', 'Ongoing, no immediate action indicated'],
  ['developing', 'Developing situation worth monitoring'],
  ['immediate', 'Immediate safety, rights, or public action implications']
];

export default function ImpactAssessment({ storyId, impact, suggestion, onChange }) {
  const fields = impact ?? suggestion;
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [error, setError] = useState(null);

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    setError(null);
    try {
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      const { data } = await assessStoryImpact(storyId, fields);
      setFeedback(data.impact.qualifies ? 'Assessment approved. Fact-Check can now review and publish the story.' :
        'Assessment saved. This story is below the Hall of Fame threshold.');
      onChange();
    } catch (error) {
      setError(apiMessage(error, 'Could not save the impact assessment.'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setFeedback(null);
    setError(null);
    try {
      await clearStoryImpact(storyId);
      setFeedback(impact ? 'Impact assessment removed.' : 'Suggestion dismissed.');
      onChange();
    } catch (error) {
      setError(apiMessage(error, 'Could not remove the impact assessment.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <details id="impact" open={Boolean(suggestion) || undefined} className="editorial-panel mt-5">
      <summary className="cursor-pointer font-semibold">Assess story impact</summary>
      <p className="editorial-muted my-2 text-sm">
        Hall of Fame includes severe stories with at least regional reach or immediate urgency,
        and substantial stories with both widespread reach and immediate urgency.
      </p>
      {suggestion && <p className="my-2 font-semibold">Gemini shortlist suggestion. Review the evidence before approving.</p>}
      {suggestion && <a href={suggestion.evidenceUrl} target="_blank" rel="noreferrer"
        className="editorial-link mb-3 inline-block">Open suggested evidence</a>}
      <form className="grid gap-3" onSubmit={save} key={fields?.assessedAt ?? 'unassessed'}>
        {[
          ['consequence', 'Consequences', consequenceOptions],
          ['reach', 'Reach', reachOptions],
          ['urgency', 'Urgency', urgencyOptions]
        ].map(([name, label, options]) => (
          <label key={name} className="grid gap-1 text-sm font-medium">
            {label}
            <select name={name} defaultValue={fields?.[name] ?? ''} required className="editorial-field">
              <option value="" disabled>Choose an assessment</option>
              {options.map(([value, detail]) => <option key={value} value={value}>{detail}</option>)}
            </select>
          </label>
        ))}
        <label className="grid gap-1 text-sm font-medium">
          Why this matters
          <textarea name="reason" defaultValue={fields?.reason ?? ''} required maxLength={500} className="editorial-field"
            placeholder="Describe who is affected and what is at stake." />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Evidence URL
          <input name="evidenceUrl" type="url" defaultValue={fields?.evidenceUrl ?? ''} required maxLength={2048} className="editorial-field" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className="editorial-button" disabled={busy}>Save and approve if eligible</button>
          {(impact || suggestion) && <button className="editorial-outline" type="button" onClick={remove} disabled={busy}>
            {impact ? 'Remove assessment' : 'Dismiss suggestion'}
          </button>}
        </div>
      </form>
      {feedback && <p role="status" className="mt-2 text-sm">{feedback}</p>}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </details>
  );
}
ImpactAssessment.propTypes = {
  storyId: PropTypes.string.isRequired,
  impact: PropTypes.shape({
    consequence: PropTypes.string, reach: PropTypes.string, urgency: PropTypes.string,
    reason: PropTypes.string, evidenceUrl: PropTypes.string, assessedAt: PropTypes.string
  }),
  suggestion: PropTypes.object,
  onChange: PropTypes.func.isRequired
};
