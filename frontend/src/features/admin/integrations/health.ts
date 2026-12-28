export type Health = 'healthy' | 'degraded' | 'down' | 'unconfigured' | 'unknown';

const PHRASE: Record<Health, string> = {
  healthy: 'is healthy',
  degraded: 'is degraded',
  down: 'is down',
  unconfigured: 'is not configured',
  unknown: 'has an unknown status',
};

/** Said when the ERP and Boomi are in the same state. */
const BOTH: Record<Health, string> = {
  healthy: 'Both connections are healthy',
  degraded: 'Both connections are degraded',
  down: 'Both connections are down',
  unconfigured: 'Neither connection is configured',
  unknown: 'The status of both connections is unknown',
};

/** The one sentence at the top of the page. The connection that needs attention is named first. */
export function overallSentence(erp: Health, boomi: Health): string {
  if (erp === boomi) return BOTH[erp];
  const parts = [
    ['the ERP', erp],
    ['Boomi', boomi],
  ] as const;
  const [first, second] = erp === 'healthy' ? [parts[1], parts[0]] : parts;
  const text = `${first[0]} ${PHRASE[first[1]]} and ${second[0]} ${PHRASE[second[1]]}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}
