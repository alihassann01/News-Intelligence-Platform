const parseHttpUrl = require('../utils/parseHttpUrl');
const { ValidationError } = require('../utils/errors');

const isoTimestamp = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

function publicationDate(value) {
  if (value instanceof Date) return value;
  const parts = typeof value === 'string' ? isoTimestamp.exec(value) : null;
  if (!parts) return null;

  const [year, month, day] = parts.slice(1, 4).map(Number);
  if (day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) return null;
  return new Date(value);
}

function normalizeArticle(item, { allowEmptyContent = false } = {}) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    throw new ValidationError('Article must be an object');
  }

  const { title, url, content, publishedDate } = item;
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 300) {
    throw new ValidationError('Article title must contain 1 to 300 characters');
  }
  if (!parseHttpUrl(url)) {
    throw new ValidationError('Article URL must use HTTP or HTTPS without credentials');
  }
  if (typeof content !== 'string' || content.length > 50_000 || (!allowEmptyContent && !content.trim())) {
    throw new ValidationError('Article content must be text up to 50,000 characters and cannot be blank for JSON or manual imports');
  }

  const date = publicationDate(publishedDate);
  if (!date || !Number.isFinite(date.getTime()) || date.getTime() > Date.now()) {
    throw new ValidationError('Article publication date must be valid and cannot be in the future');
  }

  return { title: title.trim(), url: url.trim(), content, publishedDate: date };
}

module.exports = normalizeArticle;
