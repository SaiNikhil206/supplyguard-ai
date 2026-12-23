import { useCallback, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { ImpactChain, ImpactNodeStatus } from '@/api/types';
import { formatMoney } from '@/components/ui/Money';
import { cn } from '@/lib/utils';
import { formatDate } from './format';
import { LEVEL_LABEL, allNodes, buildTree, type TreeNode } from './impactChainModel';

const STATUS_LABEL: Record<ImpactNodeStatus, string> = { SHORTAGE: 'Shortage', AT_RISK: 'At risk', OK: 'OK', UNKNOWN: 'Unknown' };
/** Colour only where it means something: shortage = danger, at risk = warning. OK / unknown stay neutral (no badge). */
const STATUS_CLASS: Partial<Record<ImpactNodeStatus, string>> = {
  SHORTAGE: 'border-danger-line bg-danger-soft text-danger',
  AT_RISK: 'border-warning-line bg-warning-soft text-text',
};

interface Row {
  key: string;
  parentKey: string | null;
  level: number;
  tn: TreeNode | null; // null = pseudo row for a level with no source data
  label: string;
  note?: string;
}

export function ImpactTree({ chain, describedBy }: { chain: ImpactChain; describedBy: string }) {
  const forest = useMemo(() => buildTree(allNodes(chain)), [chain]);
  const rootKey = forest[0]?.key;
  // Unavailable levels (customer orders) are leaf rows under the root, so "Not in ERP data" lives in the tree itself.
  const pseudo = useMemo(
    () =>
      chain.levels
        .filter((l) => !l.available)
        .map((l) => ({ key: `${rootKey}/#${l.level}`, level: l.level, reason: l.unavailable_reason })),
    [chain.levels, rootKey],
  );
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    // Open the first two levels so the chain reads without interaction.
    const s = new Set<string>();
    const walk = (t: TreeNode, d: number) => {
      if (d < 2 && t.children.length) s.add(t.key);
      t.children.forEach((c) => walk(c, d + 1));
    };
    forest.forEach((t) => walk(t, 0));
    return s;
  });
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const treeRef = useRef<HTMLUListElement>(null);
  const uid = useId();

  const visible = useMemo(() => {
    const out: Row[] = [];
    const walk = (t: TreeNode, parentKey: string | null, level: number) => {
      out.push({ key: t.key, parentKey, level, tn: t, label: t.node.label });
      if (expanded.has(t.key)) {
        t.children.forEach((c) => walk(c, t.key, level + 1));
        if (parentKey === null) {
          pseudo.forEach((p) =>
            out.push({ key: p.key, parentKey: t.key, level: level + 1, tn: null, label: LEVEL_LABEL[p.level], note: p.reason ?? '' }),
          );
        }
      }
    };
    forest.forEach((t) => walk(t, null, 1));
    return out;
  }, [forest, expanded, pseudo]);

  const activeKey = focusKey && visible.some((r) => r.key === focusKey) ? focusKey : (visible[0]?.key ?? null);

  const focusRow = useCallback((key: string) => {
    setFocusKey(key);
    requestAnimationFrame(() => treeRef.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.focus());
  }, []);

  const toggle = (key: string, open: boolean) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (open) next.add(key);
      else next.delete(key);
      return next;
    });

  const onKeyDown = (e: KeyboardEvent<HTMLElement>, row: Row) => {
    if (e.target !== e.currentTarget) return; // keys inside the supplier link belong to the link
    const idx = visible.findIndex((r) => r.key === row.key);
    const hasKids = !!row.tn && row.tn.children.length > 0;
    const isOpen = expanded.has(row.key);
    let handled = true;
    switch (e.key) {
      case 'ArrowDown':
        if (visible[idx + 1]) focusRow(visible[idx + 1].key);
        break;
      case 'ArrowUp':
        if (visible[idx - 1]) focusRow(visible[idx - 1].key);
        break;
      case 'ArrowRight':
        if (hasKids && !isOpen) toggle(row.key, true);
        else if (hasKids && isOpen) focusRow(row.tn!.children[0].key);
        break;
      case 'ArrowLeft':
        if (hasKids && isOpen) toggle(row.key, false);
        else if (row.parentKey) focusRow(row.parentKey);
        break;
      case 'Home':
        focusRow(visible[0].key);
        break;
      case 'End':
        focusRow(visible[visible.length - 1].key);
        break;
      case 'Enter': {
        const link = e.currentTarget.querySelector<HTMLAnchorElement>(':scope > .row a');
        if (link) {
          link.click();
          break;
        }
        if (hasKids) toggle(row.key, !isOpen);
        break;
      }
      case ' ':
        if (hasKids) toggle(row.key, !isOpen);
        break;
      default:
        handled = false;
    }
    if (handled) e.preventDefault();
  };

  const renderRow = (row: Row) => {
    const { tn } = row;
    const n = tn?.node;
    const hasKids = !!tn && tn.children.length > 0;
    const isOpen = expanded.has(row.key);
    const active = row.key === activeKey;
    const labelId = `${uid}-${row.key.replace(/[^\w-]/g, '_')}`;
    const sibs = visible.filter((r) => r.parentKey === row.parentKey && r.level === row.level);
    const childRows = isOpen ? visible.filter((r) => r.parentKey === row.key) : [];
    return (
      <li
        key={row.key}
        role="treeitem"
        data-key={row.key}
        aria-level={row.level}
        aria-labelledby={labelId}
        aria-setsize={sibs.length}
        aria-posinset={sibs.findIndex((r) => r.key === row.key) + 1}
        aria-expanded={hasKids ? isOpen : undefined}
        tabIndex={active ? 0 : -1}
        onFocus={(e) => {
          if (e.target === e.currentTarget) setFocusKey(row.key);
        }}
        onKeyDown={(e) => onKeyDown(e, row)}
        className="scroll-mt-20 outline-none [&:focus-visible>.row]:ring-2 [&:focus-visible>.row]:ring-ring"
      >
        <div
          id={labelId}
          className="row flex min-h-[44px] flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-1 py-1.5 sm:px-2 hover:bg-surface-2"
          onClick={() => hasKids && toggle(row.key, !isOpen)}
        >
          <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center text-muted', !hasKids && 'invisible')} aria-hidden="true">
            <ChevronRight className={cn('h-4 w-4 transition-transform', isOpen && 'rotate-90')} />
          </span>
          <span className="min-w-0 flex-1 basis-32">
            <span className="block text-xs text-muted">{n ? LEVEL_LABEL[n.level] : row.label}</span>
            <span className="block break-words text-sm font-medium text-text">
              {n ? (
                n.level === 'SUPPLIER' ? (
                  <Link
                    to={`/suppliers/${n.link_id ?? n.id}`}
                    tabIndex={-1} // single tab stop: Enter on the treeitem follows this link
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex min-h-6 items-center rounded-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {n.label}
                  </Link>
                ) : n.level === 'PURCHASE_ORDER' ? (
                  <span className="font-mono text-xs">{n.label}</span>
                ) : (
                  n.label
                )
              ) : (
                <span className="text-muted">Not in ERP data</span>
              )}
            </span>
            {n && !n.exposure && n.missing.length > 0 && <span className="block text-xs text-muted">{n.missing.join('; ')}</span>}
            {!n && row.note && <span className="block text-xs text-muted">{row.note}</span>}
            {n?.meta.due_date != null && (
              <span className="block text-xs text-muted">
                Due {formatDate(String(n.meta.due_date))}
                {Number(n.meta.estimated_delay_days) > 0
                  ? `, ${Number(n.meta.estimated_delay_days)} day${Number(n.meta.estimated_delay_days) === 1 ? '' : 's'} late`
                  : ''}
              </span>
            )}
          </span>
          {n && (
            <span className="flex shrink-0 flex-wrap items-center gap-2 max-sm:w-full max-sm:pl-9">
              {STATUS_CLASS[n.status] && (
                <span className={cn('rounded-full border px-2 py-0.5 text-xs font-medium', STATUS_CLASS[n.status])}>{STATUS_LABEL[n.status]}</span>
              )}
              <span className="text-sm tabular-nums text-text">
                {n.exposure ? formatMoney(n.exposure) : <span className="text-muted">Exposure unknown</span>}
              </span>
            </span>
          )}
        </div>
        {childRows.length > 0 && (
          <ul role="group" className="ml-3 border-l border-border pl-1 sm:ml-5 sm:pl-2">
            {childRows.map(renderRow)}
          </ul>
        )}
      </li>
    );
  };

  return (
    <ul ref={treeRef} role="tree" aria-label="Impact chain" aria-describedby={describedBy} className="space-y-0.5">
      {visible.filter((r) => r.parentKey === null).map(renderRow)}
    </ul>
  );
}
