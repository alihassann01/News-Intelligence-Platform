const { keywords, storyTerms, jaccard, classifyTopic } = require('../../src/services/storyGrouper');

describe('story clustering terms', () => {
  it('normalizes keywords, removes stop words and counts repeated words once', () => {
    expect(keywords('The Government Announces NEW Policy Reform reform')).toEqual([
      'government', 'announces', 'policy', 'reform'
    ]);
    expect(keywords('the and for')).toEqual([]);
  });

  it('retains normalized named phrases and Unicode terms', () => {
    const terms = storyTerms('Riverside District update from Montr\u00e9al');
    expect(terms.has('riverside district')).toBe(true);
    expect(terms.has('montr\u00e9al')).toBe(true);
    expect(storyTerms('Riverside, District').has('riverside district')).toBe(false);
  });

  it('uses intersection over union and gives empty sets a zero score', () => {
    expect(jaccard(storyTerms('alpha bravo charlie delta'), storyTerms('alpha bravo echo'))).toBe(0.4);
    expect(jaccard(storyTerms('climate climate reform'), storyTerms('climate budget'))).toBeCloseTo(1 / 3);
    expect(jaccard(storyTerms('the'), storyTerms('and'))).toBe(0);
  });

  it('assigns deterministic topics and defaults to general', () => {
    expect(classifyTopic('Riverside storm evacuation and rescue')).toBe('public-safety');
    expect(classifyTopic('Budget update')).toBe('general');
  });
});
