import { createFileRoute } from "@tanstack/react-router";

const WEBHOOK_URL =
  "https://n8n-f2ty.srv1670697.hstgr.cloud/webhook/85403b06-d1b6-4dfc-9370-c5c8da81f8c8";

function extractReply(payload: unknown): string {
  if (payload == null) return "";
  if (typeof payload === "string") return payload;
  if (Array.isArray(payload)) {
    for (const item of payload) {
      const found = extractReply(item);
      if (found) return found;
    }
    return "";
  }
  if (typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    for (const key of ["response", "output", "reply", "text", "message", "answer", "content", "result", "data", "json"]) {
      if (key in obj) {
        const found = extractReply(obj[key]);
        if (found) return found;
      }
    }
    return "";
  }
  return String(payload);
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as { message?: string };
          const message = (body.message ?? "").trim();
          if (!message) {
            return Response.json({ error: "Message is required" }, { status: 400 });
          }

          const upstream = await fetch(WEBHOOK_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message }),
          });

          const raw = await upstream.text();
          if (!upstream.ok) {
            return Response.json(
              { error: `Workflow error (${upstream.status}): ${raw.slice(0, 400) || "no details"}` },
              { status: 502 },
            );
          }

          let reply = "";
          try {
            reply = extractReply(JSON.parse(raw));
          } catch {
            reply = raw;
          }

          return Response.json({ reply: reply || "(empty response from workflow)" });
        } catch (error) {
          return Response.json(
            { error: error instanceof Error ? error.message : "Unexpected error" },
            { status: 500 },
          );
        }
      },
    },
  },
});