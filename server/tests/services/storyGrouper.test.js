const { keywords, overlap } = require('../../src/services/storyGrouper');

describe('storyGrouper helpers', () => {
  describe('keywords()', () => {
    it('lowercases and removes stop words', () => {
      const kw = keywords('The Government Announces New Policy Reform');
      expect(kw).toContain('government');
      expect(kw).toContain('announces');
      expect(kw).toContain('policy');
      expect(kw).toContain('reform');
      expect(kw).not.toContain('the');
      expect(kw).not.toContain('new');
    });

    it('filters words shorter than 4 characters', () => {
      const kw = keywords('Big Oil Tax Cut');
      expect(kw).not.toContain('big');
      expect(kw).not.toContain('oil');
      expect(kw).not.toContain('tax');
      expect(kw).not.toContain('cut');
    });

    it('returns empty array for a stop-word-only title', () => {
      expect(keywords('the and for')).toEqual([]);
    });
  });

  describe('overlap()', () => {
    it('returns the number of shared keywords', () => {
      const a = 'Government announces major policy reform bill';
      const b = 'Major policy reform bill passes government vote';
      expect(overlap(a, b)).toBeGreaterThanOrEqual(3);
    });

    it('returns 0 for completely unrelated titles', () => {
      expect(overlap('Football World Cup Final Result', 'Stock Market Crashes Today')).toBe(0);
    });
  });
});
