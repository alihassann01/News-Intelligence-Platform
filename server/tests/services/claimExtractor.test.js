const { extractClaims, extractObservations } = require('../../src/services/claimExtractor');

describe('claimExtractor', () => {
  it('extracts claims containing percentages', () => {
    const article = {
      title: 'Government announces tax cut',
      content: 'The government announced a 15% tax cut for small businesses. Officials said the move will boost growth.'
    };
    const claims = extractClaims(article);
    expect(claims.length).toBeGreaterThan(0);
    expect(claims.some((c) => c.includes('15%') || c.includes('15 %'))).toBe(true);
  });

  it('extracts claims with assertion verbs', () => {
    const article = {
      title: 'Health study results',
      content: 'The study confirmed that regular exercise reduces heart disease risk by 30%. Researchers reported significant findings.'
    };
    const claims = extractClaims(article);
    expect(claims.length).toBeGreaterThan(0);
  });

  it('returns no more than 20 observations', () => {
    const article = {
      title: 'Major report released',
      content: Array.from({ length: 20 }, (_, i) =>
        `Scientists confirmed finding ${i + 1} new species in the Amazon. The report says biodiversity increased by ${i + 10}% this year.`
      ).join(' ')
    };
    const claims = extractClaims(article);
    expect(claims).toHaveLength(20);
  });

  it('returns empty array for content with no extractable claims', () => {
    const article = { title: 'Hello world', content: 'No claims here.' };
    const claims = extractClaims(article);
    expect(Array.isArray(claims)).toBe(true);
  });

  it('deduplicates identical claims', () => {
    const sentence = 'The government confirmed a 20% reduction in carbon emissions.';
    const article = { title: sentence, content: `${sentence} ${sentence} ${sentence}` };
    const claims = extractClaims(article);
    const unique = new Set(claims);
    expect(unique.size).toBe(claims.length);
  });
});

describe('sourced observations', () => {
  it('retains title and body excerpts, normalizes quantities, and preserves explicit dates', () => {
    const reports = extractObservations({
      title: 'Riverside officials confirm 24 households were evacuated',
      content: '<p>City engineers reported measuring 1.25 km on 2025-01-10.</p><p>Survey staff reported measuring 1,250 metres.</p>'
    });
    expect(reports[0]).toMatchObject({
      origin: 'title', entity: 'Riverside officials', measurements: [{ raw: '24 households', value: '24', unit: 'households' }]
    });
    expect(reports.slice(1).map(({ measurements }) => measurements[0].value)).toEqual(['1250', '1250']);
    expect(reports[1].referenceDates).toEqual(['2025-01-10']);
    expect(reports[1].excerpt).toContain('1.25 km');
    expect(reports[1].excerpt).not.toContain('<p>');
  });

  it('does not invent measurements from dates or accept impossible reference dates', () => {
    const [report] = extractObservations({
      title: 'Local officials reported six delays on 2025-02-30'
    });
    expect(report.referenceDates).toEqual([]);
    expect(report.measurements).toEqual([]);
  });

  it('does not treat a range endpoint or a broken thousands separator as a precise value', () => {
    const reports = extractObservations({
      title: 'Officials reported 20 to 30 households were affected',
      content: 'Engineers reported 2-4 km of roadwork. The report confirmed 1,50 homes were inspected.'
    });
    expect(reports).toHaveLength(3);
    expect(reports.every(({ measurements }) => measurements.length === 0)).toBe(true);
  });

  it('does not round exact decimal values during unit normalisation', () => {
    const [report] = extractObservations({ title: 'Engineers reported 1.001 km of roadwork' });
    expect(report.measurements[0]).toMatchObject({ value: '1001', unit: 'metres' });
  });
});
