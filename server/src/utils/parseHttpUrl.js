const parseHttpUrl = (value) => {
  if (typeof value !== 'string' || value.length > 2048 || !URL.canParse(value)) return null;

  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;

  return url;
};

module.exports = parseHttpUrl;
