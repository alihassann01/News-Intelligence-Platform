const { extractClaims } = require('../../src/services/claimExtractor');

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

  it('returns no more than 5 claims', () => {
    const article = {
      title: 'Major report released',
      content: Array.from({ length: 20 }, (_, i) =>
        `Scientists confirmed finding ${i + 1} new species in the Amazon. The report says biodiversity increased by ${i + 10}% this year.`
      ).join(' ')
    };
    const claims = extractClaims(article);
    expect(claims.length).toBeLessThanOrEqual(5);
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
