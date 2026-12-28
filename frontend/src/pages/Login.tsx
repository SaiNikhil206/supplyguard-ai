import { BRAND_NAME, EasyStepInLogo } from '@/components/Logo';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Activity, AlertCircle, Check, Eye, EyeOff, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { Alert, AlertDescription, Button, Card, Field, Input, Tooltip, TooltipContent, TooltipTrigger, type InputProps } from '@/components/ui';
import { CASE_STAGES } from '@/lib/caseStage';
import { ApiError } from '@/api/client';
import { config } from '@/config';
import { useAuth } from '@/auth/AuthProvider';

const DEMO_USERS = [
  { username: 'admin', role: 'Admin' },
  { username: 'manager', role: 'Procurement manager' },
  { username: 'viewer', role: 'Viewer' },
];

const TRUST = ['Boomi Platinum Partner', 'Multi-tenant', 'Audit trail', 'WCAG 2.2 AA'];
const REMEMBER_KEY = 'sg.login.username';

const VALUE_POINTS = [
  { icon: Activity, title: 'Detect disruptions early', text: 'Live supplier signals mapped to the purchase orders they put at risk.' },
  { icon: Sparkles, title: 'Evidence-backed AI', text: 'Every recommendation shows its facts, estimates and what data is missing.' },
  { icon: UserCheck, title: 'Human-approved recovery', text: 'No ERP change happens without a recorded approval and a full audit trail.' },
];

function messageFor(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === 'UNAUTHENTICATED') return 'Invalid username or password';
    return e.message;
  }
  return 'Sign in failed. Please try again.';
}

interface FromState {
  from?: { pathname?: string; search?: string; hash?: string };
}

function readRemembered(): string {
  try {
    return localStorage.getItem(REMEMBER_KEY) ?? '';
  } catch {
    return '';
  }
}

/** The password input with its show/hide button; `Field` hands its label wiring to the input. */
function PasswordInput(props: InputProps) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className="relative">
      <Input {...props} type={shown ? 'text' : 'password'} className="h-11 pr-12" />
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        aria-label={shown ? 'Hide password' : 'Show password'}
        aria-pressed={shown}
        className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  );
}

/** A still picture of how a case moves: two stages done, a person deciding, two to come. */
function StageDrawing() {
  return (
    <div aria-hidden="true" className="grid grid-cols-5">
      {CASE_STAGES.map((name, i) => (
        <div key={name} className="relative">
          {i < CASE_STAGES.length - 1 && (
            <span className={`absolute left-4 right-0 top-[7px] h-0.5 ${i < 2 ? 'bg-lime' : 'bg-hero-foreground/20'}`} />
          )}
          <span
            className={`relative block h-4 w-4 rounded-full ${
              i < 2 ? 'bg-lime' : i === 2 ? 'border-2 border-lime ring-4 ring-lime/20' : 'border-2 border-hero-foreground/30'
            }`}
          />
          <span className={`mt-2.5 block text-13 ${i <= 2 ? 'text-hero-foreground' : 'text-hero-muted'}`}>{name}</span>
        </div>
      ))}
    </div>
  );
}

export default function Login() {
  const { status, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const remembered = readRemembered();
  const [username, setUsername] = useState(remembered);
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(!!remembered);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as FromState | null)?.from;
  const target = from?.pathname ? `${from.pathname}${from.search ?? ''}${from.hash ?? ''}` : '/';

  if (status === 'authenticated' && !submitting) return <Navigate to="/" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn(username, password);
      try {
        if (remember) localStorage.setItem(REMEMBER_KEY, username);
        else localStorage.removeItem(REMEMBER_KEY);
      } catch {
        /* storage unavailable */
      }
      navigate(target, { replace: true });
    } catch (err) {
      setError(messageFor(err));
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-background text-foreground lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] max-lg:grid-rows-[auto_1fr]">
      {/* Below 1024 px the panel shrinks to the logo and the headline. */}
      <aside aria-label="About SupplyGuard AI" className="hero-surface flex flex-col gap-4 px-5 py-6 sm:px-10 lg:gap-8 lg:px-12 lg:py-10 xl:px-20">
        <div className="mx-auto flex w-full max-w-xl flex-wrap items-center gap-x-4 gap-y-2 2xl:max-w-2xl">
          <EasyStepInLogo className="[&>img]:h-8 lg:[&>img]:h-10" />
          <span className="font-semibold">{BRAND_NAME}</span>
        </div>

        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-10 2xl:max-w-2xl">
          <p className="text-2xl font-semibold leading-tight tracking-[-0.02em] lg:text-4xl lg:leading-[1.15] 2xl:text-5xl 2xl:leading-[1.1]">
            Spot supplier disruptions before they stop your line.
          </p>
          <ul className="hidden space-y-5 lg:block">
            {VALUE_POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-lime" />
                <div>
                  <p className="text-base font-semibold">{title}</p>
                  <p className="text-sm text-hero-muted">{text}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden border-t border-hero-foreground/15 pt-8 lg:block">
            <StageDrawing />
          </div>
        </div>

        <ul aria-label="Trust and compliance" className="mx-auto hidden w-full max-w-xl flex-wrap gap-x-6 gap-y-2 text-13 text-hero-muted lg:flex 2xl:max-w-2xl">
          {TRUST.map((t, i) => (
            <li key={t} className="inline-flex items-center gap-1.5">
              {i === 0 && <ShieldCheck aria-hidden="true" className="h-4 w-4 text-lime" />}
              {t}
            </li>
          ))}
        </ul>
      </aside>

      <main className="flex flex-col px-4 py-6 sm:p-10">
        <div className="flex flex-1 items-start justify-center sm:items-center">
          <Card className="w-full max-w-[26rem] space-y-6 p-6 shadow-raised sm:p-8">
            <div className="space-y-1">
              <h1 className="text-2xl font-semibold tracking-[-0.02em]">Welcome back</h1>
              <p className="text-sm text-muted">Sign in to your SupplyGuard AI workspace</p>
            </div>
            <form onSubmit={onSubmit} className="space-y-4" noValidate aria-busy={submitting}>
              <Field label="Username">
                <Input
                  id="login-username"
                  autoComplete="username"
                  name="username"
                  spellCheck={false}
                  autoCapitalize="none"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  invalid={!!error}
                  className="h-11"
                  required
                  autoFocus={!remembered}
                />
              </Field>
              <Field label="Password">
                <PasswordInput
                  id="login-password"
                  autoComplete="current-password"
                  name="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  invalid={!!error}
                  required
                />
              </Field>

              <div className="flex items-center justify-between gap-3">
                <label className="flex min-h-6 cursor-pointer items-center gap-1 text-sm text-foreground">
                  {/* A 24 px target around a 16 px box. */}
                  <span className="relative -ml-1 flex h-6 w-6 items-center justify-center">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="peer absolute inset-0 m-0 !h-6 !w-6 cursor-pointer appearance-none rounded-sm focus-visible:outline-none"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none h-4 w-4 rounded border border-input bg-card peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2"
                    />
                    <Check aria-hidden="true" strokeWidth={3} className="pointer-events-none absolute hidden h-3 w-3 text-primary-foreground peer-checked:block" />
                  </span>
                  Remember me
                </label>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-disabled="true"
                      onClick={(e) => e.preventDefault()}
                      className="min-h-6 cursor-not-allowed rounded-sm text-sm text-muted underline decoration-dotted underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Forgot password?
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>Contact your admin to reset your password</TooltipContent>
                </Tooltip>
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertCircle aria-hidden="true" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <Button type="submit" size="lg" className="h-11 w-full" loading={submitting}>
                {submitting ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>
            {config.demoHint && (
              <div data-testid="demo-hint" className="border-t border-border pt-4 text-13">
                <p className="font-medium">Demo users (password demo123)</p>
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                  {DEMO_USERS.map((u) => (
                    <div key={u.username} className="contents">
                      <dt className="font-medium">{u.username}</dt>
                      <dd className="text-muted">{u.role}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </Card>
        </div>
        <footer className="mt-6 flex flex-wrap justify-center gap-x-4 text-xs text-muted">
          <span>{`Built by EasyStepIn, v${config.version}`}</span>
          <span>© {new Date().getFullYear()} EasyStepIn</span>
        </footer>
      </main>
    </div>
  );
}
