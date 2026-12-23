import { describe, expect, it } from 'vitest';
import { caseName, eventTypeLabel, plainText } from './caseText';

const c = {
  title: 'Meridian Electronics Pvt Ltd: FACTORY_OUTAGE affects 3 open PO(s)',
  event_type: 'FACTORY_OUTAGE' as const,
  supplier_id: 'SUP-2001',
  supplier_name: 'Meridian Electronics Pvt Ltd',
};

describe('caseText', () => {
  it('names a case by its own title, else by event type and supplier', () => {
    expect(caseName({ ...c, title: 'Line 2 fire halts production' })).toBe('Line 2 fire halts production');
    expect(caseName(c)).toBe('Factory outage at Meridian Electronics Pvt Ltd');
    expect(caseName({ ...c, title: '  ' })).toBe('Factory outage at Meridian Electronics Pvt Ltd');
    expect(caseName({ ...c, title: '', supplier_name: null })).toBe('Factory outage at SUP-2001');
  });

  it('labels event types, also unknown ones', () => {
    expect(eventTypeLabel('QUALITY_HOLD')).toBe('Quality hold');
    expect(eventTypeLabel('PORT_STRIKE')).toBe('Port strike');
  });

  it('turns a backend sentence into words', () => {
    expect(
      plainText(
        'FACTORY_OUTAGE at SUP-2001 affects 1 open PO(s) across 2 PO line(s) and 1 item(s). Exposure INR 1250000.00, estimated delay up to 5 day(s). Risk score 82 (HIGH).',
      ),
    ).toBe(
      'Factory outage at SUP-2001 affects 1 open PO across 2 PO lines and 1 item. Exposure ₹12,50,000, estimated delay up to 5 days. Risk score 82 (high).',
    );
  });

  it('keeps every digit of an amount and leaves ids and field names alone', () => {
    expect(plainText('USD 96500.50 for PO-1001, field po_id in the ERP')).toBe(
      '$96,500.50 for PO-1001, field po_id in the ERP',
    );
  });
});
