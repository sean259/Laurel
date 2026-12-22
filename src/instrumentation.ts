import type { Instrumentation } from "next";

/** Server errors (pages, API routes, server actions) become alerts; see lib/alerts.ts. */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const { sendAlert } = await import("./lib/alerts");
  const error = err instanceof Error ? err : new Error(String(err));
  const digest = typeof err === "object" && err !== null && "digest" in err ? String((err as { digest: unknown }).digest) : undefined;
  await sendAlert({
    title: `Server error (${context.routeType}): ${error.message.slice(0, 200)}`,
    path: `${request.method} ${request.path.split("?")[0]}`,
    detail: [digest && `digest ${digest}`, error.stack?.split("\n").slice(0, 6).join("\n")].filter(Boolean).join("\n"),
  });
};
