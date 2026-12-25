import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    tracesSampleRate: 1.0,
    tracePropagationTargets: [/^\/api\//, "localhost", "127.0.0.1"],
    environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || "development",
    release: process.env.NEXT_PUBLIC_SENTRY_RELEASE || "three-witnesses@dev",
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
