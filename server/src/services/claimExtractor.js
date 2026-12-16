const { readMeasurements, readReferenceDates } = require('./claimMeasurements');

const MAX_CLAIMS = 20;
const MAX_CLAIM_LENGTH = 300;
const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
const assertion = /\b(?:says?|said|confirms?|confirmed|announces?|announced|reports?|reported|claims?|claimed|found|shows?|showed|reveals?|revealed)\b/i;
const leadingName = /^(\p{Lu}[\p{L}'-]+(?:\s+\p{Lu}[\p{L}'-]+){1,3})/u;
const commonEntities = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };

function plainText(value) {
  return (value ?? '')
    .replace(/<\/(?:p|div|li)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:amp|lt|gt|quot|nbsp|#39);/g, (entity) => commonEntities[entity]);
}

function canonicalExcerpt(text) {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');
}

function extractObservations(article) {
  const observations = [];
  const seen = new Set();

  for (const [origin, value] of [['title', article.title], ['body', article.content]]) {
    for (const paragraph of plainText(value).split(/\n+/)) {
      for (const { segment } of segmenter.segment(paragraph)) {
        const excerpt = segment.replace(/\s+/g, ' ').trim();
        if (excerpt.length < 20 || excerpt.length > MAX_CLAIM_LENGTH) continue;
        const key = canonicalExcerpt(excerpt);
        if (seen.has(key)) continue;

        const measurements = readMeasurements(excerpt);
        const verb = assertion.exec(excerpt);
        const name = leadingName.exec(excerpt);
        if (!measurements.length && !verb && !name) continue;

        const reportedSubject = verb ? excerpt.slice(0, verb.index).trim() : name?.[1];
        const entity = reportedSubject && reportedSubject.length <= 80 ? reportedSubject : null;
        observations.push({ excerpt, origin, entity, measurements, referenceDates: readReferenceDates(excerpt) });
        seen.add(key);
        if (observations.length === MAX_CLAIMS) return observations;
      }
    }
  }
  return observations;
}

const extractClaims = (article) => extractObservations(article).map(({ excerpt }) => excerpt);

module.exports = { extractClaims, extractObservations, canonicalExcerpt };
