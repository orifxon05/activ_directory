export interface UserFormValues {
  first_name: string;
  last_name: string;
  username: string;
  email: string;
  department: string;
  job_title: string;
  description: string;
  initial_password: string;
  confirm_password: string;
}

export type UserFormErrors = Partial<Record<keyof UserFormValues, string>>;

const USERNAME_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,31}$/;
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export const DEPARTMENT_OPTIONS = [
  "Administration",
  "IT Department",
  "Finance",
  "HR Department",
  "Marketing",
] as const;

export function validateUsernameFormat(username: string): string | null {
  const cleaned = username.trim();
  if (!cleaned) {
    return "Username is required.";
  }
  if (!USERNAME_REGEX.test(cleaned)) {
    return "Must be 3-32 characters, start with a letter or digit, and use only letters, digits, '.', '_', or '-'.";
  }
  return null;
}

export function validateEmailFormat(email: string): string | null {
  const cleaned = email.trim();
  if (!cleaned) {
    return "Email address is required.";
  }
  if (!EMAIL_REGEX.test(cleaned)) {
    return "Enter a valid corporate email address (e.g. j.doe@oriftech.demo).";
  }
  return null;
}

export function validateInitialPassword(password: string): string | null {
  if (!password) {
    return "Initial password is required.";
  }
  if (password.length < 12) {
    return "Initial password must be at least 12 characters long.";
  }
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  if (!hasUpper || !hasLower || !hasDigit || !hasSpecial) {
    return "Include at least one uppercase letter, lowercase letter, number, and special symbol.";
  }
  return null;
}

export function validateUserForm(
  values: UserFormValues,
  mode: "create" | "edit"
): UserFormErrors {
  const errors: UserFormErrors = {};

  if (!values.first_name.trim()) {
    errors.first_name = "First name is required.";
  } else if (values.first_name.trim().length > 64) {
    errors.first_name = "First name cannot exceed 64 characters.";
  }

  if (!values.last_name.trim()) {
    errors.last_name = "Last name is required.";
  } else if (values.last_name.trim().length > 64) {
    errors.last_name = "Last name cannot exceed 64 characters.";
  }

  if (mode === "create") {
    const usernameErr = validateUsernameFormat(values.username);
    if (usernameErr) {
      errors.username = usernameErr;
    }
  }

  const emailErr = validateEmailFormat(values.email);
  if (emailErr) {
    errors.email = emailErr;
  }

  if (!values.department.trim()) {
    errors.department = "Department is required.";
  }

  if (!values.job_title.trim()) {
    errors.job_title = "Job title is required.";
  } else if (values.job_title.trim().length > 100) {
    errors.job_title = "Job title cannot exceed 100 characters.";
  }

  if (values.description.trim().length > 256) {
    errors.description = "Description cannot exceed 256 characters.";
  }

  if (mode === "create") {
    const passwordErr = validateInitialPassword(values.initial_password);
    if (passwordErr) {
      errors.initial_password = passwordErr;
    }
    if (values.confirm_password !== values.initial_password) {
      errors.confirm_password = "Password confirmation does not match.";
    }
  }

  return errors;
}

export function generateCompliantPassword(length = 16): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%^&*-_+=";
  const all = upper + lower + digits + symbols;

  const pick = (pool: string): string => {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      return pool[arr[0] % pool.length];
    }
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) {
    chars.push(pick(all));
  }

  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j =
      typeof crypto !== "undefined" && crypto.getRandomValues
        ? crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1)
        : Math.floor(Math.random() * (i + 1));
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join("");
}
