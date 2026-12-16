const unitGroups = [
  { unit: 'percent', scale: 0, aliases: ['%', 'percent'] },
  { unit: 'households', scale: 0, aliases: ['households?'] },
  { unit: 'homes', scale: 0, aliases: ['homes?'] },
  { unit: 'people', scale: 0, aliases: ['people', 'persons?', 'residents?'] },
  { unit: 'metres', scale: 3, aliases: ['km', 'kilomet(?:er|re)s?'] },
  { unit: 'metres', scale: 0, aliases: ['m', 'met(?:er|re)s?'] },
  { unit: 'kilograms', scale: 3, aliases: ['tonnes?'] },
  { unit: 'kilograms', scale: 0, aliases: ['kg', 'kilograms?'] }
];

const unitMatch = unitGroups.map(({ aliases }) => aliases.join('|')).join('|');
const measurementPattern = new RegExp(
  '(?<![\\p{L}\\p{N}.,+-])([+-]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?)\\s*(' +
  unitMatch + ')(?![\\p{L}\\p{N}])', 'giu'
);
const datePattern = /\b\d{4}-\d{2}-\d{2}\b/g;

function normalizeDecimal(input, scale) {
  const parts = input.replace(/^[+-]|,/g, '').split('.');
  const [whole, fraction = ''] = parts;
  const point = whole.length + scale;
  const digits = (whole + fraction).padEnd(point, '0');
  const integer = digits.slice(0, point).replace(/^0+(?=\d)/, '');
  const decimals = digits.slice(point).replace(/0+$/, '');
  const negative = input.startsWith('-') && (integer !== '0' || decimals);
  return (negative ? '-' : '') + integer + (decimals ? '.' + decimals : '');
}

function readMeasurements(text) {
  const valueText = text.replace(datePattern, ' ');
  const matches = [...valueText.matchAll(measurementPattern)];
  return matches.filter(({ index }) => !/\d\s*(?:[-\u2013\u2014]|\bto)\s*$/i.test(valueText.slice(0, index)))
    .map(([raw, number, writtenUnit]) => {
      const { unit, scale } = unitGroups.find(({ aliases }) =>
        new RegExp('^(?:' + aliases.join('|') + ')$', 'i').test(writtenUnit)
      );
      return { raw, value: normalizeDecimal(number, scale), unit };
    });
}

function readReferenceDates(text) {
  return [...new Set(text.match(datePattern) ?? [])].filter((date) => {
    const parsed = new Date(date + 'T00:00:00Z');
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(date + 'T');
  });
}

module.exports = { readMeasurements, readReferenceDates };
