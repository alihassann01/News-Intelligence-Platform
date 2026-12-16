const dns = require('node:dns');
const http = require('node:http');
const https = require('node:https');
const ipaddr = require('ipaddr.js');
const parseHttpUrl = require('../utils/parseHttpUrl');

const MAX_FEED_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const FEED_TIMEOUT = 10_000;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const globalIpv6Prefix = ipaddr.parse('2000::');

function isPublicAddress(address) {
  if (!ipaddr.isValid(address)) return false;
  const ip = ipaddr.process(address);
  return ip.range() === 'unicast' && (ip.kind() === 'ipv4' || ip.match(globalIpv6Prefix, 3));
}

function lookupPublicAddress(hostname, options, callback) {
  dns.lookup(hostname, { all: true }, (error, addresses) => {
    if (error) return callback(error);
    if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
      return callback(new Error('Feed host must resolve to public addresses'));
    }

    const { address, family } = addresses.find((entry) => entry.family === 4) ?? addresses[0];
    callback(null, address, family);
  });
}

function requestFeed(url, signal, accept) {
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  // Node skips DNS lookup for IP literals, so validate those before requesting.
  if (ipaddr.isValid(hostname) && !isPublicAddress(hostname)) {
    throw new Error('Feed host must be public');
  }

  const transport = url.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    const request = transport.get(url, {
      agent: false,
      autoSelectFamily: false,
      lookup: lookupPublicAddress,
      signal,
      headers: { Accept: accept }
    }, resolve);
    request.once('error', reject);
  });
}

async function readFeed(response) {
  const chunks = [];
  let size = 0;
  for await (const chunk of response) {
    size += chunk.length;
    if (size > MAX_FEED_BYTES) throw new Error('Feed response exceeds 2 MiB');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function fetchRemoteFeed(input, accept, signal = AbortSignal.timeout(FEED_TIMEOUT), redirects = 0) {
  const url = parseHttpUrl(input);
  if (!url) throw new Error('Feed must use HTTP or HTTPS without credentials');

  const response = await requestFeed(url, signal, accept);
  if (REDIRECT_STATUSES.has(response.statusCode)) {
    response.destroy();
    if (!response.headers.location || redirects >= MAX_REDIRECTS) throw new Error('Invalid feed redirect');
    return fetchRemoteFeed(new URL(response.headers.location, url).href, accept, signal, redirects + 1);
  }
  if (response.statusCode !== 200) {
    response.destroy();
    throw new Error('Feed did not return HTTP 200');
  }

  return readFeed(response);
}

module.exports = { fetchRemoteFeed };
