const { compareObservations } = require('../../src/services/claimComparison');

function observation(id, value, originGroup, credibilityScore = 0.8, overrides = {}) {
  return {
    id, source: { id, originGroup, credibilityScore }, articleId: id, versionNumber: 1,
    recordedAt: '2025-01-10T10:00:00Z', publishedAt: '2025-01-10T09:00:00Z',
    entity: 'Riverside officials',
    excerpt: 'Riverside officials confirmed ' + value + ' households evacuated on 2025-01-10.',
    measurements: [{ raw: value + ' households', unit: 'households', value: String(value) }],
    referenceDates: ['2025-01-10'], ...overrides
  };
}

it('keeps stable value and comparison IDs in either arrival order and scores independent origins', () => {
  const rows = [
    observation('a', 24, 'Public Wire', 0.8),
    observation('b', 24, 'Local Desk', 0.6),
    observation('c', 31, 'Harbor Desk'),
    observation('0', 24, 'public wire', 1),
    observation('d', 24, null, 1),
  ];
  const forward = compareObservations('story', rows);
  const reverse = compareObservations('story', [...rows].reverse());
  expect(forward.comparisons).toHaveLength(1);
  expect(reverse.comparisons[0].id).toBe(forward.comparisons[0].id);
  expect(forward.groups[0].values.find(({ value }) => value === '24').score)
    .toEqual({ automatic: 68, meanReliability: 70, independentOrigins: 2, corroboration: expect.closeTo(66.67, 2) });
});

it('records a later source revision as a correction and excludes superseded support', () => {
  const original = observation('a', 24, 'Desk');
  const correction = observation('b', 31, 'Desk', 0.8, {
    articleId: original.articleId, versionNumber: 2, recordedAt: '2025-01-10T11:00:00Z'
  });
  const result = compareObservations('story', [correction, original]);
  expect(result.comparisons).toEqual([]);
  expect(result.corrections).toEqual([expect.objectContaining({
    previous: expect.objectContaining({ id: 'a' }), current: expect.objectContaining({ id: 'b' })
  })]);
  expect(result.groups[0].values.find(({ value }) => value === '24').score.automatic).toBeNull();
});

it('keeps uncertain evidence pending and separates different reference periods', () => {
  const result = compareObservations('story', [
    observation('a', 24, 'Desk'),
    observation('b', 31, 'Other', 0.6, {
      excerpt: 'Riverside officials confirmed 31 households evacuated on 2025-01-09.',
      referenceDates: ['2025-01-09']
    }),
    observation('c', 31, 'Other', 0.6, { referenceDates: [] })
  ]);
  expect(result.groups).toHaveLength(2);
  expect(result.comparisons).toEqual([]);
  expect(result.pending).toEqual(['c']);
});
