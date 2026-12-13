/**
 * Rule-based claim extractor.
 *
 * Extracts candidate claims from an article's title and content using
 * patterns that signal factual assertions: numbers, percentages,
 * named entities with verbs like "says", "confirms", "announces", etc.
 *
 * Returns an array of claim text strings (deduplicated, max 5 per article).
 */

const CLAIM_PATTERNS = [
  // Sentences containing a percentage or number with a unit
  /[A-Z][^.!?]*\d+\s*(?:%|percent|million|billion|thousand|km|kg|mph|mph|°)[^.!?]*[.!?]/g,
  // Sentences with assertion verbs following a subject
  /[A-Z][^.!?]*\b(?:says?|said|confirms?|confirmed|announces?|announced|reports?|reported|claims?|claimed|found|shows?|showed|reveals?|revealed)\b[^.!?]*[.!?]/g,
  // Sentences beginning with a named entity (two capitalised words)
  /(?:[A-Z][a-z]+ ){1,3}[A-Z][a-z]+[^.!?]*[.!?]/g
];

const MAX_CLAIMS = 5;
const MAX_CLAIM_LENGTH = 300;

const extractClaims = (article) => {
  const text = [article.title, article.content || ''].join('. ');
  const seen = new Set();
  const claims = [];

  for (const pattern of CLAIM_PATTERNS) {
    const matches = text.match(pattern) || [];
    for (const match of matches) {
      const clean = match.trim();
      if (
        clean.length >= 20 &&
        clean.length <= MAX_CLAIM_LENGTH &&
        !seen.has(clean)
      ) {
        seen.add(clean);
        claims.push(clean);
        if (claims.length >= MAX_CLAIMS) break;
      }
    }
    if (claims.length >= MAX_CLAIMS) break;
  }

  return claims;
};

module.exports = { extractClaims };
