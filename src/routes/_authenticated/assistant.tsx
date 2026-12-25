import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowUp, Trash2 } from "lucide-react";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { toast } from "sonner";

import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { LogoMark } from "@/components/logo";
import { RouteError, RouteNotFound } from "@/components/route-states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { askAssistant, ASSISTANT_FAILED } from "@/lib/assistant-client";
import { chatQuery, clearChat, type ChatMessage } from "@/lib/data";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/assistant")({
  head: () => pageHead("AI assistant", "Ask questions about your own income, expenses and budgets."),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(chatQuery);
  },
  component: Assistant,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const MAX_LENGTH = 2000;
const SUGGESTIONS = [
  "How much did I spend this month?",
  "Am I within my budgets?",
  "Where can I cut costs?",
];

function textMessage(role: ChatMessage["role"], text: string): ChatMessage {
  return { id: crypto.randomUUID(), role, parts: [{ type: "text", text }] };
}

function Assistant() {
  const { today, user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: messages } = useSuspenseQuery(chatQuery);
  const [input, setInput] = useState("");
  // The answer so far while one is arriving; null when the assistant is idle.
  const [answer, setAnswer] = useState<string | null>(null);
  const busy = answer !== null;

  const append = (message: ChatMessage) =>
    queryClient.setQueryData(chatQuery.queryKey, (old) => [...(old ?? []), message]);

  const send = async (question: string) => {
    const text = question.trim();
    if (!text || busy) return;
    setInput("");
    append(textMessage("user", text));
    setAnswer("");
    let received = "";
    try {
      await askAssistant(text, today, (piece) => {
        received += piece;
        setAnswer(received);
      });
      append(textMessage("assistant", received));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ASSISTANT_FAILED);
      // Show what was really saved: the question may or may not have reached the account.
      await queryClient.invalidateQueries({ queryKey: chatQuery.queryKey });
    } finally {
      setAnswer(null);
    }
  };

  const clear = useMutation({
    mutationFn: () => clearChat(user.id),
    onSuccess: () => {
      queryClient.setQueryData(chatQuery.queryKey, []);
      toast.success("Chat cleared");
    },
    onError: () => toast.error("Could not clear the chat. Please try again."),
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void send(input);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void send(input);
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-7.5rem)] max-w-3xl flex-col md:h-[calc(100dvh-3.5rem)]">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 pt-4 pb-2">
        <LogoMark className="size-9 shrink-0" />
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold">Money assistant</h1>
          <p className="truncate text-xs text-muted-foreground">Answers from your own numbers</p>
        </div>
        {messages.length > 0 && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="icon-lg" aria-label="Clear chat" disabled={busy}>
                <Trash2 />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear this chat?</AlertDialogTitle>
                <AlertDialogDescription>
                  All messages are deleted from your account. Your transactions and budgets stay.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="h-11">Cancel</AlertDialogCancel>
                <AlertDialogAction className="h-11" onClick={() => clear.mutate()}>
                  Clear chat
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>

      <Conversation>
        <ConversationContent className="gap-5">
          {messages.length === 0 && !busy && (
            <div className="space-y-3 py-6">
              <p className="text-sm text-muted-foreground">
                Ask anything about your income, spending, budgets or saving. Try one of these:
              </p>
              <div className="flex flex-col items-start gap-2">
                {SUGGESTIONS.map((suggestion) => (
                  <Button
                    key={suggestion}
                    variant="outline"
                    className="h-auto min-h-11 max-w-full rounded-xl py-2 text-left whitespace-normal"
                    onClick={() => void send(suggestion)}
                  >
                    {suggestion}
                  </Button>
                ))}
              </div>
            </div>
          )}
          {messages.map((message) => (
            <Message key={message.id} from={message.role}>
              <MessageContent>
                {message.parts.map((part, index) =>
                  message.role === "user" ? (
                    <p key={index} className="whitespace-pre-wrap">
                      {part.text}
                    </p>
                  ) : (
                    <MessageResponse key={index}>{part.text}</MessageResponse>
                  ),
                )}
              </MessageContent>
            </Message>
          ))}
          {busy && (
            <Message from="assistant">
              <MessageContent>
                {answer ? (
                  <MessageResponse>{answer}</MessageResponse>
                ) : (
                  <Shimmer>Looking at your numbers…</Shimmer>
                )}
              </MessageContent>
            </Message>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      {/* A plain form instead of AI Elements' PromptInput: that file breaks this project's lint
          rules (length, casts, event handlers), which may not be switched off. */}
      <form
        onSubmit={onSubmit}
        className="mx-4 mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 rounded-2xl border bg-card p-2 shadow-soft"
      >
        <Textarea
          aria-label="Your question"
          placeholder="Ask about your money"
          rows={1}
          maxLength={MAX_LENGTH}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={onKeyDown}
          className="max-h-32 min-h-11 resize-none border-0 bg-transparent py-2.5 text-base shadow-none focus-visible:ring-0"
        />
        <Button
          type="submit"
          size="icon-lg"
          aria-label="Send"
          disabled={busy || !input.trim()}
          className="size-11 shrink-0 rounded-xl"
        >
          <ArrowUp />
        </Button>
      </form>
    </div>
  );
}
