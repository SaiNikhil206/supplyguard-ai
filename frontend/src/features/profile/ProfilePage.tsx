import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Bell, Palette, UserRound } from 'lucide-react';
import { PageHeader } from '@/components/patterns';
import { Button, Card, CardBody, CardDescription, CardHeader, CardTitle, Field, Input, Select, Avatar, AvatarFallback } from '@/components/ui';
import { toast } from '@/components/ui/Toaster';
import { useAuth } from '@/auth/AuthProvider';
import { ApiError } from '@/api/client';
import { updateMe } from '@/api/endpoints';
import type { NotificationPrefs, ProfilePatch } from '@/api/types';
import { useTheme, type Theme } from '@/theme/ThemeProvider';
import { initialsOf } from '@/lib/initials';
import { roleLabel } from '@/layout/roleLabel';

const DEFAULT_PREFS: NotificationPrefs = { critical_risk_email: true, approval_requests: true, weekly_digest: false };

const PREF_LABELS: { key: keyof NotificationPrefs; label: string; hint: string }[] = [
  { key: 'critical_risk_email', label: 'Critical risk alerts', hint: 'Email me when a case reaches High or Critical.' },
  { key: 'approval_requests', label: 'Approval requests', hint: 'Email me when a recommendation needs my approval.' },
  { key: 'weekly_digest', label: 'Weekly digest', hint: 'A Monday summary of risk, approvals and executions.' },
];

/** Own profile: name, email, phone, job title, notification preferences, theme. Saves through `PATCH /me` (mock for now). */
export function ProfilePage() {
  const { me, setMe } = useAuth();
  const { theme, setTheme } = useTheme();
  const user = me?.user;

  const [name, setName] = useState(user?.full_name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [jobTitle, setJobTitle] = useState(user?.job_title ?? '');
  const [prefs, setPrefs] = useState<NotificationPrefs>(user?.notifications ?? DEFAULT_PREFS);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = useMutation({
    mutationFn: (patch: ProfilePatch) => updateMe(patch),
    onSuccess: (updated) => {
      setMe(updated);
      setErrors({});
      toast.success('Profile saved');
    },
    onError: (e) => {
      if (e instanceof ApiError && e.status === 400) {
        const details = (e.details ?? {}) as Record<string, string[] | string>;
        const next: Record<string, string> = {};
        for (const [k, v] of Object.entries(details)) next[k] = Array.isArray(v) ? v[0] : String(v);
        setErrors(next);
      }
      toast.error(e instanceof Error ? e.message : 'Could not save your profile');
    },
  });

  const onSubmit = (ev: FormEvent) => {
    ev.preventDefault();
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    setErrors(next);
    if (Object.keys(next).length) return;
    save.mutate({ name: name.trim(), email: email.trim(), phone: phone.trim(), job_title: jobTitle.trim(), notifications: prefs });
  };

  if (!me || !user) return null;

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <PageHeader eyebrow="Account" title="Profile" description="Your details, notifications and appearance." />

      <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-soft">
        <Avatar className="h-16 w-16 shadow-glow">
          <AvatarFallback aria-hidden="true" className="bg-brand-gradient text-xl font-bold text-white">
            {initialsOf(user.full_name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-lg font-bold tracking-tight">{user.full_name}</p>
          <p className="truncate text-sm text-muted">
            {[me.tenant.name, roleLabel(me.role)].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-6" aria-label="Profile form">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserRound aria-hidden="true" className="h-4 w-4 text-primary" /> Personal details
            </CardTitle>
          </CardHeader>
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <Field label="Display name" error={errors.name}>
              <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </Field>
            <Field label="Email" error={errors.email}>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </Field>
            <Field label="Phone" error={errors.phone}>
              <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="+91 98765 43210" />
            </Field>
            <Field label="Job title" error={errors.job_title}>
              <Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} autoComplete="organization-title" placeholder="Procurement lead" />
            </Field>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell aria-hidden="true" className="h-4 w-4 text-warm" /> Notifications
            </CardTitle>
          </CardHeader>
          <CardBody className="space-y-3">
            {PREF_LABELS.map(({ key, label, hint }) => (
              <label key={key} className="flex cursor-pointer items-start gap-3 rounded-xl p-2 hover:bg-surface-2">
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 rounded border-input accent-[hsl(var(--primary))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <span>
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block text-xs text-muted">{hint}</span>
                </span>
              </label>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette aria-hidden="true" className="h-4 w-4 text-fuchsia-500" /> Appearance
            </CardTitle>
            <CardDescription>Applies immediately and is remembered on this device.</CardDescription>
          </CardHeader>
          <CardBody className="max-w-xs">
            <Field label="Theme">
              <Select value={theme} onChange={(e) => setTheme(e.target.value as Theme)}>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </Select>
            </Field>
          </CardBody>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? 'Saving...' : 'Save changes'}
          </Button>
        </div>
      </form>
    </section>
  );
}
