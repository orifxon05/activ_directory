"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Save,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { DemoModeBanner } from "@/components/common/demo-mode-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { isDemoMode } from "@/data/demo-data";
import {
  createFallbackDemoUser,
  updateFallbackDemoUser,
} from "@/lib/demo-users-fallback";
import type { UserSummary } from "@/lib/user-types";
import {
  DEPARTMENT_OPTIONS,
  generateCompliantPassword,
  validateUserForm,
  type UserFormErrors,
  type UserFormValues,
} from "@/lib/user-validation";
import { createUser, updateUser } from "@/lib/users-api";

interface UserFormProps {
  mode: "create" | "edit";
  initialUser?: UserSummary | null;
}

export function UserForm({ mode, initialUser }: UserFormProps) {
  const router = useRouter();
  const demoActive = isDemoMode();

  const [values, setValues] = React.useState<UserFormValues>({
    first_name: initialUser?.first_name ?? "",
    last_name: initialUser?.last_name ?? "",
    username: initialUser?.username ?? "",
    email: initialUser?.email ?? "",
    department: initialUser?.department ?? DEPARTMENT_OPTIONS[0],
    job_title: initialUser?.job_title ?? "",
    description: initialUser?.description ?? "",
    initial_password: "",
    confirm_password: "",
  });

  const [errors, setErrors] = React.useState<UserFormErrors>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);

  const updateField = <K extends keyof UserFormValues>(
    field: K,
    value: UserFormValues[K]
  ) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setSubmitError(null);
  };

  const handleGeneratePassword = () => {
    const generated = generateCompliantPassword(16);
    setValues((prev) => ({
      ...prev,
      initial_password: generated,
      confirm_password: generated,
    }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.initial_password;
      delete next.confirm_password;
      return next;
    });
    setShowPassword(true);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    const validationErrors = validateUserForm(values, mode);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSubmitError("Please resolve the highlighted validation errors.");
      return;
    }

    setSubmitting(true);

    if (mode === "create") {
      const payload = {
        first_name: values.first_name.trim(),
        last_name: values.last_name.trim(),
        username: values.username.trim(),
        email: values.email.trim().toLowerCase(),
        department: values.department.trim(),
        job_title: values.job_title.trim(),
        description: values.description.trim(),
        initial_password: values.initial_password,
      };

      const res = await createUser(payload);

      // Clear sensitive password fields immediately after submission attempt
      setValues((prev) => ({
        ...prev,
        initial_password: "",
        confirm_password: "",
      }));

      if (res.ok && res.data) {
        setSubmitting(false);
        setSubmitSuccess(res.data.message);
        router.push(`/users/${encodeURIComponent(res.data.user.id)}`);
        return;
      }

      if (res.statusCode === 409) {
        setSubmitting(false);
        setErrors({
          username:
            res.error || "This username already exists in the directory.",
        });
        setSubmitError(res.error || "Duplicate username conflict.");
        return;
      }

      if (res.networkUnavailable && demoActive) {
        const fallback = createFallbackDemoUser(payload);
        setSubmitting(false);
        if (!fallback.ok) {
          setErrors({ username: fallback.error });
          setSubmitError(fallback.error);
          return;
        }
        setSubmitSuccess(fallback.data.message);
        router.push(`/users/${encodeURIComponent(fallback.data.user.id)}`);
        return;
      }

      setSubmitting(false);
      setSubmitError(res.error || "Failed to create user.");
      return;
    }

    // Edit mode
    if (!initialUser) {
      setSubmitting(false);
      setSubmitError("Missing target user record.");
      return;
    }

    const updatePayload = {
      first_name: values.first_name.trim(),
      last_name: values.last_name.trim(),
      email: values.email.trim().toLowerCase(),
      department: values.department.trim(),
      job_title: values.job_title.trim(),
      description: values.description.trim(),
    };

    const res = await updateUser(initialUser.id, updatePayload);
    if (res.ok && res.data) {
      setSubmitting(false);
      setSubmitSuccess(res.data.message);
      router.push(`/users/${encodeURIComponent(res.data.user.id)}`);
      return;
    }

    if (res.networkUnavailable && demoActive) {
      const updated = updateFallbackDemoUser(initialUser.id, updatePayload);
      setSubmitting(false);
      if (!updated) {
        setSubmitError("User not found in offline demo store.");
        return;
      }
      setSubmitSuccess(updated.message);
      router.push(`/users/${encodeURIComponent(updated.user.id)}`);
      return;
    }

    setSubmitting(false);
    setSubmitError(res.error || "Failed to update user.");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link
            href={
              mode === "edit" && initialUser
                ? `/users/${encodeURIComponent(initialUser.id)}`
                : "/users"
            }
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {mode === "edit" ? "Back to User Details" : "Back to Users"}
          </Link>
        </Button>

        <Badge variant="warning">
          {demoActive
            ? "Demo Store Only — Not Written to Active Directory"
            : "Production AD Integration Pending"}
        </Badge>
      </div>

      <DemoModeBanner />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {mode === "create" ? (
              <UserPlus className="h-5 w-5 text-sky-400" />
            ) : (
              <Save className="h-5 w-5 text-sky-400" />
            )}
            {mode === "create"
              ? "Create Corporate User (Demo Mode)"
              : `Edit User Profile: ${initialUser?.full_name ?? ""}`}
          </CardTitle>
          <CardDescription>
            {mode === "create"
              ? "All required attributes and initial password complexity are validated. Records are stored in the local demo store only and are NOT provisioned in Active Directory."
              : "Update user identity attributes in the local demo store. Active Directory synchronization is not yet enabled."}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-6">
            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{submitError}</span>
              </div>
            )}

            {submitSuccess && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-xs text-emerald-200"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{submitSuccess}</span>
              </div>
            )}

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="first_name"
                  className="text-xs font-medium text-foreground"
                >
                  First Name <span className="text-rose-400">*</span>
                </label>
                <Input
                  id="first_name"
                  value={values.first_name}
                  onChange={(e) => updateField("first_name", e.target.value)}
                  placeholder="e.g. Azizbek"
                  aria-invalid={Boolean(errors.first_name)}
                />
                {errors.first_name && (
                  <p className="text-xs text-rose-400">{errors.first_name}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="last_name"
                  className="text-xs font-medium text-foreground"
                >
                  Last Name <span className="text-rose-400">*</span>
                </label>
                <Input
                  id="last_name"
                  value={values.last_name}
                  onChange={(e) => updateField("last_name", e.target.value)}
                  placeholder="e.g. Karimov"
                  aria-invalid={Boolean(errors.last_name)}
                />
                {errors.last_name && (
                  <p className="text-xs text-rose-400">{errors.last_name}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="username"
                  className="text-xs font-medium text-foreground"
                >
                  Username (sAMAccountName){" "}
                  <span className="text-rose-400">*</span>
                </label>
                <Input
                  id="username"
                  value={values.username}
                  disabled={mode === "edit"}
                  onChange={(e) => updateField("username", e.target.value)}
                  placeholder="e.g. a.karimov"
                  className="font-mono"
                  aria-invalid={Boolean(errors.username)}
                />
                {errors.username ? (
                  <p className="text-xs text-rose-400">{errors.username}</p>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    3–32 characters; letters, digits, &lsquo;.&rsquo;,
                    &lsquo;_&rsquo;, or &lsquo;-&rsquo; only.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="email"
                  className="text-xs font-medium text-foreground"
                >
                  Corporate Email <span className="text-rose-400">*</span>
                </label>
                <Input
                  id="email"
                  type="email"
                  value={values.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="e.g. a.karimov@oriftech.demo"
                  aria-invalid={Boolean(errors.email)}
                />
                {errors.email && (
                  <p className="text-xs text-rose-400">{errors.email}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="department"
                  className="text-xs font-medium text-foreground"
                >
                  Department <span className="text-rose-400">*</span>
                </label>
                <Select
                  id="department"
                  value={values.department}
                  onChange={(e) => updateField("department", e.target.value)}
                  className="w-full"
                >
                  {DEPARTMENT_OPTIONS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </Select>
                {errors.department && (
                  <p className="text-xs text-rose-400">{errors.department}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="job_title"
                  className="text-xs font-medium text-foreground"
                >
                  Job Title <span className="text-rose-400">*</span>
                </label>
                <Input
                  id="job_title"
                  value={values.job_title}
                  onChange={(e) => updateField("job_title", e.target.value)}
                  placeholder="e.g. Senior Systems Engineer"
                  aria-invalid={Boolean(errors.job_title)}
                />
                {errors.job_title && (
                  <p className="text-xs text-rose-400">{errors.job_title}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="description"
                className="text-xs font-medium text-foreground"
              >
                Description
              </label>
              <textarea
                id="description"
                rows={3}
                value={values.description}
                onChange={(e) => updateField("description", e.target.value)}
                placeholder="Role responsibilities, OU notes, or onboarding reference..."
                className="flex w-full rounded-md border border-input bg-background/70 px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {errors.description && (
                <p className="text-xs text-rose-400">{errors.description}</p>
              )}
            </div>

            {mode === "create" && (
              <div className="space-y-4 rounded-xl border border-border/80 bg-background/50 p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-sky-400" />
                    <h4 className="text-sm font-medium text-foreground">
                      Initial Password Handling
                    </h4>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleGeneratePassword}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                    Generate Strong Password
                  </Button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="initial_password"
                      className="text-xs font-medium text-foreground"
                    >
                      Initial Password <span className="text-rose-400">*</span>
                    </label>
                    <div className="relative">
                      <Input
                        id="initial_password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={values.initial_password}
                        onChange={(e) =>
                          updateField("initial_password", e.target.value)
                        }
                        placeholder="Minimum 12 characters"
                        className="pr-10 font-mono"
                        aria-invalid={Boolean(errors.initial_password)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        className="absolute right-2.5 top-2 text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {errors.initial_password && (
                      <p className="text-xs text-rose-400">
                        {errors.initial_password}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="confirm_password"
                      className="text-xs font-medium text-foreground"
                    >
                      Confirm Initial Password{" "}
                      <span className="text-rose-400">*</span>
                    </label>
                    <Input
                      id="confirm_password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={values.confirm_password}
                      onChange={(e) =>
                        updateField("confirm_password", e.target.value)
                      }
                      placeholder="Re-enter initial password"
                      className="font-mono"
                      aria-invalid={Boolean(errors.confirm_password)}
                    />
                    {errors.confirm_password && (
                      <p className="text-xs text-rose-400">
                        {errors.confirm_password}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2 text-[11px] text-muted-foreground">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                  <span>
                    Must be at least 12 characters with uppercase, lowercase,
                    digit, and special character. Passwords are never logged or
                    returned in API responses.
                  </span>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border/70 pt-4">
              <Button asChild variant="outline">
                <Link
                  href={
                    mode === "edit" && initialUser
                      ? `/users/${encodeURIComponent(initialUser.id)}`
                      : "/users"
                  }
                >
                  Cancel
                </Link>
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting
                  ? "Saving..."
                  : mode === "create"
                    ? "Create User (Demo Store)"
                    : "Save Changes"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
