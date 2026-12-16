function readIngestionSchedule(env = process.env) {
  const enabled = env.INGESTION_SCHEDULER_ENABLED ?? 'true';
  const interval = env.INGESTION_INTERVAL_MS ?? '900000';
  if (!['true', 'false'].includes(enabled)) {
    throw new Error('INGESTION_SCHEDULER_ENABLED must be true or false');
  }
  if (!/^[0-9]+$/.test(interval) || Number(interval) < 1000 || Number(interval) > 2_147_483_647) {
    throw new Error('INGESTION_INTERVAL_MS must be an integer from 1000 to 2147483647');
  }
  return { enabled: enabled === 'true', intervalMs: Number(interval) };
}

module.exports = readIngestionSchedule;
