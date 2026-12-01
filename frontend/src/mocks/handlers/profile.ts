import { http, HttpResponse, type HttpHandler } from 'msw';
import type { MeResponse, NotificationPrefs, ProfileExtras, ProfilePatch } from '@/api/types';
import { meFor, type MockUser } from '../fixtures';

/**
 * PROVISIONAL profile mock: `PATCH /api/v1/me` does not exist on the backend yet (pending, owner Uday).
 * Edits are kept per user in memory, so the next `GET /me` returns them until `resetProfileMock()` / reload.
 */
type Override = Partial<Pick<MeResponse, 'name' | 'email'>> & ProfileExtras;

const DEFAULT_NOTIFICATIONS: NotificationPrefs = {
  critical_risk_email: true,
  approval_requests: true,
  weekly_digest: false,
};

let overrides = new Map<string, Override>();

/** Reset edits (tests). */
export function resetProfileMock() {
  overrides = new Map();
}

function profileFor(user: MockUser): MeResponse {
  const o = overrides.get(user.id) ?? {};
  const base = meFor(user);
  return {
    ...base,
    ...(o.name !== undefined && { name: o.name }),
    ...(o.email !== undefined && { email: o.email }),
    phone: o.phone ?? '',
    job_title: o.job_title ?? '',
    notifications: o.notifications ?? DEFAULT_NOTIFICATIONS,
  };
}

type Resolver = (ctx: { request: Request; params: Record<string, string | readonly string[] | undefined> }) => Response | Promise<Response>;
interface Deps {
  /** The shared Bearer-token wrapper from handlers.ts (passed in to avoid a circular import). */
  protectedRoute: (fn: (ctx: { request: Request; user: MockUser }) => Response | Promise<Response>) => Resolver;
  errorResponse: (
    status: number,
    code: 'VALIDATION_ERROR',
    message: string,
    request: Request,
    details?: Record<string, unknown>,
  ) => Response;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function createProfileHandlers({ protectedRoute, errorResponse }: Deps): HttpHandler[] {
  return [
    http.get('*/api/v1/me', protectedRoute(({ user }) => HttpResponse.json(profileFor(user)))),
    http.patch(
      '*/api/v1/me',
      protectedRoute(async ({ request, user }) => {
        const body = (await request.json().catch(() => ({}))) as ProfilePatch;
        const details: Record<string, string[]> = {};
        if (body.name !== undefined && !body.name.trim()) details.name = ['This field may not be blank.'];
        if (body.email !== undefined && !EMAIL_RE.test(body.email)) details.email = ['Enter a valid email address.'];
        if (Object.keys(details).length) {
          return errorResponse(400, 'VALIDATION_ERROR', 'Invalid profile.', request, details);
        }
        const prev = overrides.get(user.id) ?? {};
        overrides.set(user.id, {
          ...prev,
          ...(body.name !== undefined && { name: body.name.trim() }),
          ...(body.email !== undefined && { email: body.email.trim() }),
          ...(body.phone !== undefined && { phone: body.phone }),
          ...(body.job_title !== undefined && { job_title: body.job_title }),
          ...(body.notifications !== undefined && { notifications: body.notifications }),
        });
        return HttpResponse.json(profileFor(user));
      }),
    ),
  ];
}
