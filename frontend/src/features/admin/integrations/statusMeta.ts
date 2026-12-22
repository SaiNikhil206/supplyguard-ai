import type { BadgeTone } from "@/components/ui";
import type {
  ConnectionKind,
  ConnectionStatus,
} from "@/api/admin/integrations";

export const STATUS_META: Record<
  ConnectionStatus,
  {
    label: string;
    tone: BadgeTone;
    icon: string;
    dot: string;
    pill: string;
    stroke: string;
    bar: string;
  }
> = {
  UP: {
    label: "Up",
    tone: "success",
    icon: "✓",
    dot: "bg-success-fill",
    pill: "bg-success-soft text-success ring-success-line",
    stroke: "hsl(var(--success-fill))",
    bar: "bg-success-fill",
  },
  DEGRADED: {
    label: "Degraded",
    tone: "warning",
    icon: "!",
    dot: "bg-warning-fill",
    pill: "bg-warning-soft text-warning ring-warning-line",
    stroke: "hsl(var(--warning-fill))",
    bar: "bg-warning-fill",
  },
  DOWN: {
    label: "Down",
    tone: "danger",
    icon: "✕",
    dot: "bg-danger-fill",
    pill: "bg-danger-soft text-danger ring-danger-line",
    stroke: "hsl(var(--danger-fill))",
    bar: "bg-danger-fill",
  },
  FALLBACK: {
    label: "Fallback",
    tone: "info",
    icon: "↺",
    dot: "bg-info-fill",
    pill: "bg-info-soft text-info ring-info-line",
    stroke: "hsl(var(--info-fill))",
    bar: "bg-info-fill",
  },
};

/** Two-letter monogram per Boomi service. */
export const KIND_META: Record<
  ConnectionKind,
  { mono: string; sub: string }
> = {
  BOOMI_INTEGRATION: {
    mono: "BI",
    sub: "Integration",
  },
  EVENT_STREAMS: {
    mono: "ES",
    sub: "Event Streams",
  },
  AGENTSTUDIO: {
    mono: "AS",
    sub: "AI agents",
  },
  FLOW: {
    mono: "FL",
    sub: "Approvals",
  },
  API_MANAGEMENT: {
    mono: "AM",
    sub: "API gateway",
  },
  MOCK_ERP: {
    mono: "ER",
    sub: "Mock ERP",
  },
  DATABASE: {
    mono: "DB",
    sub: "PostgreSQL",
  },
};
