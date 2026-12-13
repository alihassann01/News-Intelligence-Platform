/**
 * Rule-based conflict detector.
 *
 * Two claims conflict when:
 *   - They share enough keywords (≥ 3) to be about the same subject, AND
 *   - They contain opposing quantitative values or negation patterns.
 *
 * This is intentionally simple — good enough for a demo / MVP.
 */

const STOP_WORDS = new Set([
  'the','and','for','are','but','not','you','all','can','had',
  'her','was','one','our','out','day','get','has','him','his',
  'how','its','may','new','now','old','see','two','who','did',
  'with','that','this','from','they','been','have','will','into',
  'more','what','when','your','said','than','then','them','were',
  'also','after','about','which','there','their','would','could',
  'over','some','just','into','other','than','says','amid','says'
]);

const NEGATION_WORDS = new Set([
  'not','no','never','neither','nor','without','denies','denied',
  'rejects','rejected','refutes','refuted','contradicts','contradicted',
  'false','incorrect','wrong','misleading','unconfirmed'
]);

const tokenise = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));

const sharedKeywords = (a, b) => {
  const ka = new Set(tokenise(a));
  return tokenise(b).filter((w) => ka.has(w)).length;
};

const extractNumbers = (text) =>
  (text.match(/\d+(?:\.\d+)?/g) || []).map(Number);

const hasNegation = (text) =>
  tokenise(text).some((w) => NEGATION_WORDS.has(w));

/**
 * Returns true when two claim texts appear to conflict.
 */
const doConflict = (textA, textB) => {
  if (sharedKeywords(textA, textB) < 3) return false;

  // Opposing numbers: same subject, different quantities
  const numsA = extractNumbers(textA);
  const numsB = extractNumbers(textB);
  if (numsA.length > 0 && numsB.length > 0) {
    const anyDiff = numsA.some((n) => numsB.every((m) => Math.abs(n - m) / (Math.max(n, m) || 1) > 0.1));
    if (anyDiff) return true;
  }

  // One claim negates the other
  if (hasNegation(textA) !== hasNegation(textB)) return true;

  return false;
};

/**
 * Given a new claim text and an array of existing Claim documents for the same story,
 * returns the IDs of existing claims that conflict with it.
 */
const findConflicts = (newClaimText, existingClaims) =>
  existingClaims
    .filter((c) => doConflict(newClaimText, c.text))
    .map((c) => c._id);

module.exports = { doConflict, findConflicts };
