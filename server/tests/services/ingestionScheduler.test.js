const readIngestionSchedule = require('../../src/config/ingestionSchedule');
const { startIngestionScheduler } = require('../../src/services/ingestionScheduler');

afterEach(() => jest.useRealTimers());

it('defaults to a 15-minute interval and validates overrides', () => {
  expect(readIngestionSchedule({})).toEqual({ enabled: true, intervalMs: 900000 });
  expect(readIngestionSchedule({ INGESTION_SCHEDULER_ENABLED: 'false', INGESTION_INTERVAL_MS: '1000' }))
    .toEqual({ enabled: false, intervalMs: 1000 });
  expect(() => readIngestionSchedule({ INGESTION_INTERVAL_MS: '500' })).toThrow('INGESTION_INTERVAL_MS');
  expect(() => readIngestionSchedule({ INGESTION_SCHEDULER_ENABLED: 'maybe' })).toThrow('INGESTION_SCHEDULER_ENABLED');
});

it('does not start another cycle while one is pending and waits for shutdown', async () => {
  jest.useFakeTimers();
  let complete;
  const run = jest.fn(() => new Promise((resolve) => { complete = resolve; }));
  const stop = startIngestionScheduler({ enabled: true, intervalMs: 1000 }, run);

  await jest.advanceTimersByTimeAsync(999);
  expect(run).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(5001);
  expect(run).toHaveBeenCalledTimes(1);

  const drained = stop();
  expect(run.mock.calls[0][0].aborted).toBe(true);
  complete();
  await drained;
  await jest.advanceTimersByTimeAsync(5000);
  expect(run).toHaveBeenCalledTimes(1);
});

it('can be disabled and keeps scheduling after a failed cycle', async () => {
  jest.useFakeTimers();
  const run = jest.fn().mockRejectedValueOnce(new Error('temporary failure')).mockResolvedValue(undefined);
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    await startIngestionScheduler({ enabled: false, intervalMs: 1000 }, run)();
    await jest.advanceTimersByTimeAsync(3000);
    expect(run).not.toHaveBeenCalled();

    const stop = startIngestionScheduler({ enabled: true, intervalMs: 1000 }, run);
    await jest.advanceTimersByTimeAsync(2000);
    expect(run).toHaveBeenCalledTimes(2);
    await stop();
  } finally {
    log.mockRestore();
  }
});
