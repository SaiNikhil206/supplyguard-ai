import { overallSentence } from './health';

describe('overallSentence', () => {
  it('speaks of both when they are in the same state', () => {
    expect(overallSentence('unconfigured', 'unconfigured')).toBe('Neither connection is configured');
    expect(overallSentence('unknown', 'unknown')).toBe('The status of both connections is unknown');
  });

  it('names the connection that needs attention first', () => {
    expect(overallSentence('healthy', 'unconfigured')).toBe('Boomi is not configured and the ERP is healthy');
    expect(overallSentence('unknown', 'healthy')).toBe('The ERP has an unknown status and Boomi is healthy');
    expect(overallSentence('degraded', 'down')).toBe('The ERP is degraded and Boomi is down');
  });
});
