import type { ImpactChain, ImpactChainNode, ImpactLevel, Money } from '@/api/types';

export interface TreeNode {
  /** Unique per position in the tree (a node with two parents appears under both). */
  key: string;
  node: ImpactChainNode;
  children: TreeNode[];
}

export const LEVEL_LABEL: Record<ImpactLevel, string> = {
  EVENT: 'Event',
  SUPPLIER: 'Supplier',
  PURCHASE_ORDER: 'Purchase order',
  ITEM: 'Item',
  LOCATION: 'Location',
  CUSTOMER_ORDER: 'Customer orders',
};

/** Flatten levels[].nodes (wire shape) into one list. */
export const allNodes = (chain: ImpactChain): ImpactChainNode[] => chain.levels.flatMap((l) => l.nodes);

/** Build a forest from flat nodes via parent_ids. Roots = nodes with no parents. */
export function buildTree(nodes: ImpactChainNode[]): TreeNode[] {
  const byParent = new Map<string, ImpactChainNode[]>();
  const roots: ImpactChainNode[] = [];
  for (const n of nodes) {
    if (n.parent_ids.length === 0) roots.push(n);
    for (const p of n.parent_ids) byParent.set(p, [...(byParent.get(p) ?? []), n]);
  }
  const make = (n: ImpactChainNode, prefix: string, seen: Set<string>): TreeNode => {
    const key = `${prefix}/${n.id}`;
    const next = new Set(seen).add(n.id);
    return {
      key,
      node: n,
      children: (byParent.get(n.id) ?? []).filter((c) => !next.has(c.id)).map((c) => make(c, key, next)),
    };
  };
  return roots.map((r) => make(r, '', new Set()));
}

export interface ExposureCheck {
  poSum: number;
  total: number;
  gap: number;
  currency: string;
  hasGap: boolean;
}

/** Uses the server's exposure_check (node_sum = PO-level sum, gap = total - node_sum). */
export function checkExposure(chain: ImpactChain): ExposureCheck {
  const c = chain.exposure_check;
  const poSum = Number(c.node_sum.amount);
  const total = Number(chain.total_exposure.amount);
  return { poSum, total, gap: Number(c.gap.amount), currency: chain.total_exposure.currency, hasGap: !c.matches };
}

export const asMoney = (n: number, currency: string): Money => ({ amount: n.toFixed(2), currency });

/** Plain-text alternative for the tree (screen readers). */
export function summaryText(chain: ImpactChain, fmt: (m: Money | null) => string): string {
  const count = (l: ImpactLevel) => allNodes(chain).filter((n) => n.level === l).length;
  const event = allNodes(chain).find((n) => n.level === 'EVENT');
  const supplier = allNodes(chain).find((n) => n.level === 'SUPPLIER');
  const parts = [
    `Impact chain for ${chain.case_id}. Total exposure ${fmt(chain.total_exposure)}.`,
    event ? `Event: ${event.label}.` : '',
    supplier ? `Supplier: ${supplier.label}.` : '',
    `${count('PURCHASE_ORDER')} purchase orders, ${count('ITEM')} items, ${count('LOCATION')} locations.`,
  ];
  for (const l of chain.levels.filter((x) => !x.available)) {
    parts.push(`${LEVEL_LABEL[l.level]}: not in ERP data${l.unavailable_reason ? ` (${l.unavailable_reason})` : ''}.`);
  }
  const check = checkExposure(chain);
  if (check.hasGap) {
    parts.push(
      `Purchase orders sum to ${fmt(asMoney(check.poSum, check.currency))}, ${fmt(asMoney(Math.abs(check.gap), check.currency))} ${check.gap > 0 ? 'less' : 'more'} than the case exposure.`,
    );
  }
  return parts.filter(Boolean).join(' ');
}
