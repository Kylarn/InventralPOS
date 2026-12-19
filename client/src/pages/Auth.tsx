import { useState, type ComponentProps, type FormEvent } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";

type Mode = "login" | "register" | "reset" | "invite";

const MODES: Array<{ key: Mode; label: string }> = [
  { key: "login", label: "Sign in" },
  { key: "register", label: "Create business" },
  { key: "reset", label: "Reset password" },
  { key: "invite", label: "Accept invite" },
];

function Field({ label, ...props }: { label: string } & ComponentProps<typeof Input>) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      <Input {...props} />
    </label>
  );
}

export default function AuthPage() {
  const [mode, setMode] = useState<Mode>("login");
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [registerForm, setRegisterForm] = useState({
    businessName: "",
    branchName: "Main branch",
    ownerName: "",
    email: "",
    password: "",
  });
  const [resetEmail, setResetEmail] = useState("");
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.search).get("token") ?? "");
  const [resetPassword, setResetPassword] = useState("");
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [inviteForm, setInviteForm] = useState({
    token: new URLSearchParams(window.location.search).get("token") ?? "",
    name: "",
    password: "",
  });

  const finish = async () => {
    await utils.auth.me.invalidate();
    navigate("/", { replace: true });
  };

  const login = trpc.auth.login.useMutation({ onSuccess: finish });
  const register = trpc.auth.registerBusiness.useMutation({ onSuccess: finish });
  const invite = trpc.auth.acceptInvitation.useMutation({ onSuccess: finish });
  const requestReset = trpc.auth.requestPasswordReset.useMutation({
    onSuccess: result => {
      const token = "token" in result ? result.token : undefined;
      setResetNotice(token ? `Reset token: ${token}` : "If the account exists, a reset link has been sent.");
      if (token) setResetToken(token);
    },
  });
  const reset = trpc.auth.resetPassword.useMutation({
    onSuccess: () => {
      setResetPassword("");
      setResetNotice("Password updated. You can sign in now.");
      setMode("login");
    },
  });

  const submit = (event: FormEvent, handler: () => void) => {
    event.preventDefault();
    handler();
  };

  const platformLoginAvailable = Boolean(
    window.__MANUS_CONFIG__?.oauthPortalUrl && window.__MANUS_CONFIG__?.projectId
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-sm">
        <div className="mb-6">
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">InventralPOS</p>
          <h1 className="mt-1 text-2xl font-semibold">Sign in to your workspace</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage sales, inventory, and finances in one place.</p>
        </div>

        <div className="mb-5 flex flex-wrap gap-2">
          {MODES.map(item => (
            <button
              key={item.key}
              type="button"
              onClick={() => { setMode(item.key); setResetNotice(null); }}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === item.key ? "bg-primary text-primary-foreground" : "hover:bg-accent"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {mode === "login" && (
          <form className="flex flex-col gap-4" onSubmit={event => submit(event, () => login.mutate(loginForm))}>
            <Field
              label="Email"
              type="email"
              required
              value={loginForm.email}
              onChange={event => setLoginForm({ ...loginForm, email: event.target.value })}
              autoComplete="email"
            />
            <Field
              label="Password"
              type="password"
              required
              value={loginForm.password}
              onChange={event => setLoginForm({ ...loginForm, password: event.target.value })}
              autoComplete="current-password"
            />
            {login.error && <p className="text-sm text-destructive">{login.error.message}</p>}
            <Button type="submit" disabled={login.isPending}>
              {login.isPending ? "Signing in..." : "Sign in"}
            </Button>
          </form>
        )}

        {mode === "register" && (
          <form className="flex flex-col gap-4" onSubmit={event => submit(event, () => register.mutate(registerForm))}>
            <Field label="Business name" required value={registerForm.businessName} onChange={event => setRegisterForm({ ...registerForm, businessName: event.target.value })} />
            <Field label="Branch name" required value={registerForm.branchName} onChange={event => setRegisterForm({ ...registerForm, branchName: event.target.value })} />
            <Field label="Owner name" required value={registerForm.ownerName} onChange={event => setRegisterForm({ ...registerForm, ownerName: event.target.value })} />
            <Field label="Email" type="email" required value={registerForm.email} onChange={event => setRegisterForm({ ...registerForm, email: event.target.value })} autoComplete="email" />
            <Field label="Password" type="password" required minLength={8} value={registerForm.password} onChange={event => setRegisterForm({ ...registerForm, password: event.target.value })} autoComplete="new-password" />
            {register.error && <p className="text-sm text-destructive">{register.error.message}</p>}
            <Button type="submit" disabled={register.isPending}>
              {register.isPending ? "Creating..." : "Create business"}
            </Button>
          </form>
        )}

        {mode === "reset" && (
          <div className="flex flex-col gap-4">
            <form className="flex flex-col gap-3" onSubmit={event => submit(event, () => requestReset.mutate({ email: resetEmail }))}>
              <Field label="Account email" type="email" required value={resetEmail} onChange={event => setResetEmail(event.target.value)} />
              <Button type="submit" variant="outline" disabled={requestReset.isPending}>
                {requestReset.isPending ? "Requesting..." : "Request reset token"}
              </Button>
            </form>
            <form className="flex flex-col gap-3" onSubmit={event => submit(event, () => reset.mutate({ token: resetToken, password: resetPassword }))}>
              <Field label="Reset token" required value={resetToken} onChange={event => setResetToken(event.target.value)} />
              <Field label="New password" type="password" required minLength={8} value={resetPassword} onChange={event => setResetPassword(event.target.value)} autoComplete="new-password" />
              <Button type="submit" disabled={reset.isPending || !resetToken}>
                {reset.isPending ? "Updating..." : "Set new password"}
              </Button>
            </form>
            {(resetNotice || requestReset.error || reset.error) && (
              <p className="text-sm text-muted-foreground">
                {resetNotice ?? requestReset.error?.message ?? reset.error?.message}
              </p>
            )}
          </div>
        )}

        {mode === "invite" && (
          <form className="flex flex-col gap-4" onSubmit={event => submit(event, () => invite.mutate(inviteForm))}>
            <Field label="Invitation token" required value={inviteForm.token} onChange={event => setInviteForm({ ...inviteForm, token: event.target.value })} />
            <Field label="Your name" required value={inviteForm.name} onChange={event => setInviteForm({ ...inviteForm, name: event.target.value })} />
            <Field label="Password" type="password" required minLength={8} value={inviteForm.password} onChange={event => setInviteForm({ ...inviteForm, password: event.target.value })} autoComplete="new-password" />
            {invite.error && <p className="text-sm text-destructive">{invite.error.message}</p>}
            <Button type="submit" disabled={invite.isPending}>
              {invite.isPending ? "Joining..." : "Accept invitation"}
            </Button>
          </form>
        )}

        {platformLoginAvailable && (
          <div className="mt-6 border-t pt-4">
            <Button type="button" variant="ghost" className="w-full" onClick={startLogin}>
              Continue with platform account
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
