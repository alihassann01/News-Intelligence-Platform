const { researchExplainer } = require('../../src/services/explainerResearch');
const url = 'https://example.test/official-report';
const articles = [{ title: 'Report', excerpt: 'Confirmed record', url }];
const sections = Object.fromEntries(['summary', 'causes', 'timeline', 'impacts'].map((key) =>
  [key, { text: 'Evidence for ' + key, source: 1 }]));
const responseFor = (draft) => ({ candidates: [{
  finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(draft) }] }
}] });

const previous = process.env.GEMINI_API_KEY;
afterEach(() => {
  jest.restoreAllMocks();
  if (previous === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = previous;
});

test('fills all sections with stored report URLs and sends no search tools', async () => {
  process.env.GEMINI_API_KEY = 'fixture-key';
  const fetcher = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: async () => responseFor(sections) });
  const draft = await researchExplainer({ title: 'Incident' }, articles);
  expect(draft).toEqual(Object.fromEntries(Object.entries(sections).map(([key, { text }]) => [key, { text, url }])));
  const [endpoint, request] = fetcher.mock.calls[0];
  expect(endpoint).not.toContain('fixture-key');
  expect(request.headers['x-goog-api-key']).toBe('fixture-key');
  expect(JSON.parse(request.body).tools).toBeUndefined();
});

test('rejects a source number not backed by an ingested report', async () => {
  process.env.GEMINI_API_KEY = 'fixture-key';
  const draft = { ...sections, causes: { text: 'Unknown', source: 2 } };
  jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: async () => responseFor(draft) });
  await expect(researchExplainer({ title: 'Incident' }, articles)).rejects.toThrow('complete draft citing');
});

test('reports missing configuration before any request', async () => {
  delete process.env.GEMINI_API_KEY;
  const fetcher = jest.spyOn(global, 'fetch');
  await expect(researchExplainer({ title: 'Incident' }, articles)).rejects.toThrow('GEMINI_API_KEY');
  expect(fetcher).not.toHaveBeenCalled();
});
