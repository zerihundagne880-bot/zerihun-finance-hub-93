import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";

export const ASSISTANT_FAILED = "The assistant could not answer. Please try again.";

const errorBody = z.object({ error: z.string() });
const streamLine = z.object({
  d: z.string().optional(),
  done: z.boolean().optional(),
  error: z.string().optional(),
});

/**
 * Sends one question to the assistant and reports its answer piece by piece.
 * Throws an error whose message can be shown to the person as it is.
 */
export async function askAssistant(
  message: string,
  today: string,
  onText: (text: string) => void,
): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Please sign in again.");

  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ message, today }),
  });
  if (!response.ok || !response.body) {
    const raw: unknown = await response.json().catch(() => null);
    const parsed = errorBody.safeParse(raw);
    throw new Error(parsed.success ? parsed.data.error : ASSISTANT_FAILED);
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let finished = false;
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    buffer += chunk.value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const raw: unknown = JSON.parse(line);
      const event = streamLine.safeParse(raw);
      if (!event.success) continue;
      if (event.data.error) throw new Error(event.data.error);
      if (event.data.d) onText(event.data.d);
      if (event.data.done) finished = true;
    }
  }
  if (!finished) throw new Error(ASSISTANT_FAILED);
}
