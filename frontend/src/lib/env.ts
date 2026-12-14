export type PublicAppEnvironment = "demo" | "production";

export interface PublicRuntimeEnv {
  appName: string;
  appEnv: PublicAppEnvironment;
  apiBaseUrl: string;
}

export function getPublicEnv(): PublicRuntimeEnv {
  const rawEnv = process.env.NEXT_PUBLIC_APP_ENV;
  const appEnv: PublicAppEnvironment =
    rawEnv === "production" ? "production" : "demo";

  return {
    appName: process.env.NEXT_PUBLIC_APP_NAME || "ORIFTECH AD Manager",
    appEnv,
    apiBaseUrl: (
      process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
    ).replace(/\/+$/, ""),
  };
}
