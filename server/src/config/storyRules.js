const MATCH_WINDOW_MS = 72 * 60 * 60 * 1000;
const MATCH_THRESHOLD = 0.4;
const DEFAULT_TOPIC = 'general';

const topics = [
  { id: 'public-safety', label: 'Public safety', terms: ['flood', 'flooding', 'evacuation', 'evacuations', 'wildfire', 'earthquake', 'storm', 'rescue', 'police'] },
  { id: 'politics', label: 'Politics', terms: ['election', 'parliament', 'government', 'senate', 'legislation', 'minister', 'vote', 'council'] },
  { id: 'business', label: 'Business', terms: ['market', 'stocks', 'economy', 'inflation', 'earnings', 'trade', 'business'] },
  { id: 'technology', label: 'Technology', terms: ['technology', 'software', 'robotics', 'semiconductor', 'internet', 'satellite'] },
  { id: 'health', label: 'Health', terms: ['health', 'hospital', 'vaccine', 'vaccination', 'disease', 'medical', 'outbreak'] },
  { id: 'environment', label: 'Environment', terms: ['climate', 'emissions', 'conservation', 'pollution', 'environment', 'renewable'] },
  { id: 'sports', label: 'Sports', terms: ['football', 'cricket', 'basketball', 'championship', 'tournament', 'olympics'] },
  { id: DEFAULT_TOPIC, label: 'General', terms: [] }
];

module.exports = { MATCH_WINDOW_MS, MATCH_THRESHOLD, DEFAULT_TOPIC, topics };
