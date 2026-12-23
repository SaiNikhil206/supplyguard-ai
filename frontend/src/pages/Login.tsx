import { BRAND_NAME, EasyStepInLogo } from '@/components/Logo';
import { useState, type FormEvent, type ReactElement, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Activity, AlertCircle, Eye, EyeOff, Lock, ShieldCheck, Sparkles, User, UserCheck } from 'lucide-react';
import { Button, Card, CardBody, Input, Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui';
import { ApiError } from '@/api/client';
import { config } from '@/config';
import { useAuth } from '@/auth/AuthProvider';

const DEMO_USERS = [
  { username: 'admin', role: 'ADMIN' },
  { username: 'manager', role: 'PROCUREMENT_MANAGER' },
  { username: 'viewer', role: 'VIEWER' },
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

/** Labelled input with a leading icon (label stays visible; icon is decorative). */
function IconField({
  label,
  icon: Icon,
  error,
  children,
  trailing,
}: {
  label: string;
  icon: typeof User;
  error?: boolean;
  children: ReactElement<{ id: string }>;
  trailing?: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={children.props.id} className="block text-sm font-medium leading-none text-foreground">
        {label}
      </label>
      <div className="relative">
        <Icon
          aria-hidden="true"
          className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${error ? 'text-danger' : 'text-muted'}`}
        />
        {children}
        {trailing}
      </div>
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
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="min-h-screen bg-background text-foreground">
      <div className="grid min-h-screen lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        {/* Mobile / tablet: the brand panel collapses to a compact header */}
        <header className="flex items-center gap-3 bg-gradient-to-br from-[hsl(219,75%,13%)] to-[hsl(217,85%,28%)] px-5 py-4 text-white lg:hidden">
          <EasyStepInLogo className="[&>img]:h-7" />
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span aria-hidden="true" className="h-4 w-1 rounded-full bg-lime" />
            {BRAND_NAME}
          </div>
        </header>

        <aside
          aria-label="About SupplyGuard AI"
          className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[hsl(219,75%,13%)] via-[hsl(217,85%,24%)] to-[hsl(217,85%,33%)] px-12 py-12 text-white lg:flex xl:px-20"
        >
          {/* Subtle grid pattern and soft glow (decorative) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_30%_20%,black,transparent_75%)]"
          />
          <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-28 h-96 w-96 rounded-full bg-blue-400/25 blur-3xl" />

          <div className="relative mx-auto w-full max-w-xl">
            <EasyStepInLogo />
            <div className="mt-4 flex items-center gap-2.5 text-lg font-semibold">
              <span aria-hidden="true" className="h-5 w-1 rounded-full bg-lime" />
              {BRAND_NAME}
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-xl space-y-9">
            <p className="text-4xl font-semibold leading-[1.15] tracking-tight xl:text-[2.6rem]">
              Spot supplier disruptions before they stop your line.
            </p>
            <ul className="space-y-5">
              {VALUE_POINTS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-4">
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/20">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="text-base font-semibold">{title}</div>
                    <div className="max-w-md text-sm leading-relaxed text-blue-100">{text}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mx-auto w-full max-w-xl">
            <ul aria-label="Trust and compliance" className="flex flex-wrap gap-2">
              {TRUST.map((t, i) => (
                <li
                  key={t}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white ring-1 ring-white/20"
                >
                  {i === 0 && <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-lime" />}
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <main className="flex flex-col p-6 sm:p-10">
          <div className="flex flex-1 items-center justify-center">
            <Card className="w-full max-w-md shadow-lift">
              <CardBody className="space-y-6 p-7 sm:p-9">
                <div className="space-y-1.5">
                  <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
                  <p className="text-sm text-muted">Sign in to your SupplyGuard AI workspace</p>
                </div>
                <form onSubmit={onSubmit} className="space-y-4" noValidate aria-busy={submitting}>
                  <IconField label="Username" icon={User} error={!!error}>
                    <Input
                      id="login-username"
                      autoComplete="username"
                      name="username"
                      spellCheck={false}
                      autoCapitalize="none"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      invalid={!!error}
                      className="pl-9"
                      required
                      autoFocus={!remembered}
                    />
                  </IconField>
                  <IconField
                    label="Password"
                    icon={Lock}
                    error={!!error}
                    trailing={
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                        className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {showPassword ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
                      </button>
                    }
                  >
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      name="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      invalid={!!error}
                      className="pl-9 pr-11"
                      required
                    />
                  </IconField>

                  <div className="flex items-center justify-between gap-3">
                    <label className="flex min-h-6 cursor-pointer items-center gap-2 text-sm text-foreground">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                        className="h-4 w-4 rounded border-input accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      />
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
                    <p
                      role="alert"
                      className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm font-medium text-danger"
                    >
                      <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                      {error}
                    </p>
                  )}
                  <Button type="submit" size="lg" className="w-full" loading={submitting}>
                    {submitting ? 'Signing in…' : 'Sign in'}
                  </Button>
                </form>
                {config.demoHint && (
                  <div data-testid="demo-hint" className="rounded-md border border-border bg-surface-2 p-3 text-xs text-muted">
                    <p className="font-medium text-foreground">Demo users (password demo123)</p>
                    <ul className="mt-1 space-y-0.5">
                      {DEMO_USERS.map((u) => (
                        <li key={u.username}>
                          <code>{u.username}</code> - {u.role}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardBody>
            </Card>
          </div>
          <footer className="mt-8 text-center text-xs text-muted">
            © {new Date().getFullYear()} EasyStepIn · Built by EasyStepIn · v{config.version}
          </footer>
        </main>
      </div>
    </div>
  );
}
