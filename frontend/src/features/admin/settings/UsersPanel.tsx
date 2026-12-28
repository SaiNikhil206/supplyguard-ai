import { useState, type FormEvent } from "react";
import { UserPlus, Users } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { ApiError } from "@/api/client";
import { USER_ROLES, type NewUser } from "@/api/admin/settings";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Select,
  Skeleton,
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  toast,
} from "@/components/ui";
import { cn } from "@/lib/utils";
import { describeError } from "../ui/errors";
import { fieldErrors, useAddUser, useTenantUsers } from "./hooks";

const FORBIDDEN = "Only tenant admins can manage users.";

const label = (r: string) =>
  r
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

const blank: NewUser = {
  username: "",
  name: "",
  email: "",
  role: "VIEWER",
  password: "",
};

export function UsersPanel() {
  const users = useTenantUsers();
  const add = useAddUser();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<NewUser>(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const set =
    (k: keyof NewUser) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  const onOpenChange = (o: boolean) => {
    setOpen(o);
    if (!o) {
      setForm(blank);
      setErrors({});
      setFormError(null);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrors({});
    setFormError(null);
    add.mutate(form, {
      onSuccess: (u) => {
        toast.success(`User ${u.username} added`);
        onOpenChange(false);
      },
      onError: (err) => {
        if (
          err instanceof ApiError &&
          err.code === "VALIDATION_ERROR"
        ) {
          setErrors(fieldErrors(err.details));
          setFormError("Please fix the highlighted fields.");
        } else {
          setFormError(
            err instanceof Error ? err.message : "Could not add user.",
          );
        }
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Users &amp; roles</h2>
          <p className="text-sm text-muted">
            Who can see, approve and administer this tenant.
          </p>
          <p className="text-13 text-muted" data-testid="roles-note">
            Roles are set when a user is created and shown read-only: editing or
            deactivating users is not supported by the API yet.
          </p>
        </div>
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogTrigger asChild>
            <Button>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Add user
            </Button>
          </DialogTrigger>
          <DialogContent>
            <form
              onSubmit={onSubmit}
              noValidate
              aria-label="Add user"
              className="space-y-4"
            >
              <DialogHeader>
                <DialogTitle>New user</DialogTitle>
                <DialogDescription>
                  They can sign in once an administrator shares their
                  credentials.
                </DialogDescription>
              </DialogHeader>
              <Field label="Username" error={errors.username}>
                <Input
                  value={form.username}
                  onChange={set("username")}
                  autoComplete="off"
                />
              </Field>
              <Field label="Full name" error={errors.name}>
                <Input value={form.name} onChange={set("name")} />
              </Field>
              <Field label="Email" error={errors.email}>
                <Input
                  type="email"
                  value={form.email}
                  onChange={set("email")}
                />
              </Field>
              <Field
                label="Password"
                error={errors.password}
                hint="Shared with the user out of band; they sign in with it."
              >
                <Input
                  type="password"
                  value={form.password}
                  onChange={set("password")}
                  autoComplete="new-password"
                />
              </Field>
              <Field label="Role" error={errors.role}>
                <Select value={form.role} onChange={set("role")}>
                  {USER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {label(r)}
                    </option>
                  ))}
                </Select>
              </Field>
              {formError && (
                <p role="alert" className="text-sm font-medium text-danger">
                  {formError}
                </p>
              )}
              <DialogFooter>
                <Button variant="ghost" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={add.isPending}>
                  Create user
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {users.isLoading && (
        <div className="space-y-2" role="status" aria-busy="true">
          <span className="sr-only">Loading users</span>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full rounded-md" />
          ))}
        </div>
      )}
      {users.isError && (
        <ErrorState
          title={describeError(users.error, FORBIDDEN).title}
          message={describeError(users.error, FORBIDDEN).message}
          correlationId={describeError(users.error, FORBIDDEN).correlationId}
          onRetry={
            describeError(users.error, FORBIDDEN).retryable
              ? () => users.refetch()
              : undefined
          }
        />
      )}
      {users.data && users.data.length === 0 && (
        <EmptyState icon={<Users />} title="No users yet" description="Add the first user to start collaborating." action={<Button variant="secondary" size="sm" onClick={() => setOpen(true)}>Add your first user</Button>} />
      )}
      {users.data && users.data.length > 0 && (
        <Card className="overflow-hidden p-0">
          <Table density="compact" aria-label="Users">
            <THead>
              <TR>
                <TH>User</TH>
                <TH className="hidden md:table-cell">Email</TH>
                <TH>Role</TH>
                <TH>Status</TH>
              </TR>
            </THead>
            <TBody>
              {users.data.map((u) => (
                <TR key={u.id} className="h-14">
                  <TD>
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-foreground/5 text-13 font-semibold text-muted ring-1 ring-border"
                      >
                        {initials(u.name || u.username)}
                      </span>
                      <div className="leading-tight">
                        <div className="text-sm font-medium">{u.name || u.username}</div>
                        <div className="text-13 text-muted">{u.username}</div>
                        <div className="break-all text-13 text-muted md:hidden">{u.email}</div>
                      </div>
                    </div>
                  </TD>
                  <TD className="hidden md:table-cell">{u.email}</TD>
                  <TD>
                    {label(u.role)}
                  </TD>
                  <TD>
                    <span className="inline-flex items-center gap-1.5 text-sm">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "h-2 w-2 rounded-full",
                          u.is_active ? "bg-success-fill" : "bg-muted",
                        )}
                      />
                      {u.is_active ? "Active" : "Inactive"}
                    </span>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
