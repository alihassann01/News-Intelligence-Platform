const dns = require('node:dns');
const https = require('node:https');
const { EventEmitter } = require('node:events');
const { Readable } = require('node:stream');
const { fetchRemoteFeed } = require('../../src/services/feedTransport');

function response(statusCode, chunks = [], headers = {}) {
  return Object.assign(Readable.from(chunks), { statusCode, headers });
}

function mockRequests(...responses) {
  return jest.spyOn(https, 'get').mockImplementation((url, options, callback) => {
    const request = new EventEmitter();
    options.lookup(url.hostname, {}, (error) => {
      setImmediate(() => {
        if (error) request.emit('error', error);
        else callback(responses.shift());
      });
    });
    return request;
  });
}

afterEach(() => jest.restoreAllMocks());

it('validates the resolved address for the initial host and every redirect', async () => {
  const lookup = jest.spyOn(dns, 'lookup')
    .mockImplementation((hostname, options, callback) => callback(null, [{ address: '8.8.8.8', family: 4 }]));
  const get = mockRequests(
    response(302, [], { location: 'https://feeds.example.test/latest' }),
    response(200, [Buffer.from('feed')])
  );

  await expect(fetchRemoteFeed('https://news.example.test/rss', 'application/rss+xml')).resolves.toBe('feed');
  expect(lookup.mock.calls.map(([hostname]) => hostname)).toEqual(['news.example.test', 'feeds.example.test']);
  expect(get.mock.calls[0][1].signal).toBe(get.mock.calls[1][1].signal);
});

it('rejects a feed with a non-public DNS result before receiving a response', async () => {
  jest.spyOn(dns, 'lookup').mockImplementation((hostname, options, callback) =>
    callback(null, [{ address: '127.0.0.1', family: 4 }]));
  mockRequests();

  await expect(fetchRemoteFeed('https://feed.example.test/rss', 'application/rss+xml')).rejects.toThrow('public addresses');
});

it('rejects responses that exceed the byte limit', async () => {
  jest.spyOn(dns, 'lookup').mockImplementation((hostname, options, callback) =>
    callback(null, [{ address: '8.8.8.8', family: 4 }]));
  mockRequests(response(200, [Buffer.alloc(2 * 1024 * 1024), Buffer.from('x')]));

  await expect(fetchRemoteFeed('https://feed.example.test/rss', 'application/rss+xml')).rejects.toThrow('exceeds 2 MiB');
});
