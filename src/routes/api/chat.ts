import {
  GatewayError,
  PaymentRequiredError,
  RateLimitError,
  streamResponse,
} from "@lovable.dev/ai-gateway";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { ASSISTANT_INSTRUCTIONS, authenticate, financeSummary } from "@/lib/assistant.server";

const body = z.object({
  message: z.string().trim().min(1).max(2000),
  today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

/** How many earlier messages the assistant sees with each question. */
const HISTORY_LIMIT = 20;

function explain(error: unknown): string {
  if (error instanceof GatewayError) {
    console.error("assistant failed", error.code, error.httpStatus, error.ids);
    if (error.remote?.code === "content_filter") return "I can't help with that request.";
    if (error instanceof PaymentRequiredError)
      return "The assistant has run out of AI credits. Please try again later.";
    if (error instanceof RateLimitError)
      return "The assistant is busy right now. Please try again in a moment.";
  } else {
    console.error("assistant failed", error);
  }
  return "The assistant could not answer. Please try again.";
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const caller = await authenticate(request);
        if (!caller) return Response.json({ error: "Please sign in again." }, { status: 401 });
        const parsed = body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) {
          return Response.json({ error: "Write a question of up to 2000 characters." }, { status: 400 });
        }
        const { supabase } = caller;
        const { message, today } = parsed.data;

        let events: Awaited<ReturnType<typeof start>>;
        try {
          events = await start();
        } catch (error) {
          return Response.json({ error: explain(error) }, { status: 502 });
        }

        async function start() {
          const [history, summary] = await Promise.all([
            supabase
              .from("chat_messages")
              .select("role, content")
              .order("created_at", { ascending: false })
              .order("id", { ascending: false })
              .limit(HISTORY_LIMIT),
            financeSummary(supabase, today),
          ]);
          if (history.error) throw new Error(history.error.message);
          const saved = await supabase.from("chat_messages").insert({ role: "user", content: message });
          if (saved.error) throw new Error(saved.error.message);

          return streamResponse({
            model: "openai/gpt-6-astra",
            instructions: `${ASSISTANT_INSTRUCTIONS}\n\nThe user's figures:\n${summary}`,
            input: [
              ...history.data.toReversed().map((row) => ({
                role: row.role === "user" ? ("user" as const) : ("assistant" as const),
                content: row.content,
              })),
              { role: "user" as const, content: message },
            ],
          });
        }

        const encoder = new TextEncoder();
        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            // One JSON object per line: {d: text} as the answer arrives, then {done} or {error}.
            const send = (line: Record<string, unknown>) => {
              try {
                controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
              } catch {
                // The reader left; the answer is still read to its end and saved.
              }
            };
            let answer = "";
            let completed = false;
            try {
              for await (const event of events) {
                if (event.type === "response.output_text.delta") {
                  answer += event.delta;
                  send({ d: event.delta });
                } else if (event.type === "response.completed") {
                  completed = true;
                }
              }
              if (!completed || !answer) throw new Error("The answer did not complete");
              const saved = await supabase
                .from("chat_messages")
                .insert({ role: "assistant", content: answer.slice(0, 20000) });
              if (saved.error) throw new Error(saved.error.message);
              send({ done: true });
            } catch (error) {
              send({ error: explain(error) });
            }
            try {
              controller.close();
            } catch {
              // Already closed by the reader.
            }
          },
        });
        return new Response(stream, {
          headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
        });
      },
    },
  },
});
