import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button, Card, CardBody, CardHeader, CardHeading, Field, Input, PageHeader, Select, Avatar, AvatarFallback } from '@/components/ui';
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
    <section className="mx-auto max-w-5xl space-y-5">
      <PageHeader title="Profile" description="Your details, notifications and appearance." />

      <form onSubmit={onSubmit} noValidate className="grid gap-5 lg:grid-cols-2" aria-label="Profile form">
        <Card data-testid="personal-details">
          <div data-testid="profile-identity" className="flex items-center gap-4 border-b border-border px-5 py-3">
            <Avatar className="h-10 w-10">
              <AvatarFallback aria-hidden="true" className="bg-primary text-sm font-semibold text-primary-foreground">
                {initialsOf(user.full_name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="line-clamp-2 break-words text-lg font-semibold">{user.full_name}</p>
              <p className="line-clamp-2 break-words text-muted">{[roleLabel(me.role), me.tenant.name].filter(Boolean).join(', ')}</p>
            </div>
          </div>
          <CardHeader>
            <CardHeading title="Personal details" description="Shown to teammates on approvals and audit entries." />
          </CardHeader>
          <CardBody className="space-y-4">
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

        <div className="flex min-w-0 flex-col gap-5">
          <Card className="flex-1">
            <CardHeader>
              <CardHeading title="Notifications" description="Choose which events send you an alert." />
            </CardHeader>
            <CardBody className="space-y-1">
              {PREF_LABELS.map(({ key, label, hint }) => (
                <label key={key} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md py-2 hover:bg-surface-2/60">
                  <input
                    type="checkbox"
                    checked={prefs[key]}
                    onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                    className="mt-0.5 !h-6 !w-6 shrink-0 rounded border-input accent-[hsl(var(--primary))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <span>
                    <span className="block font-medium">{label}</span>
                    <span className="block text-13 text-muted">{hint}</span>
                  </span>
                </label>
              ))}
            </CardBody>
          </Card>
          <Card>
            <CardHeader>
              <CardHeading title="Appearance" description="Applies immediately and is remembered on this device." />
            </CardHeader>
            <CardBody>
              <Field label="Theme" className="max-w-xs">
                <Select value={theme} onChange={(e) => setTheme(e.target.value as Theme)}>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </Select>
              </Field>
            </CardBody>
          </Card>
        </div>

        <div className="flex justify-end lg:col-span-2">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? 'Saving...' : 'Save changes'}
          </Button>
        </div>
      </form>
    </section>
  );
}
