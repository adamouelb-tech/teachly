import {
  buildSessionContext,
  buildTutorSystemPrompt,
  isTutorMessage,
} from "@/lib/tutor";
import type { TutorMessage } from "@/lib/tutor";

type TutorRequest = {
  topic?: string;
  problem: string;
  messages: TutorMessage[];
  hintLevel: number;
};

function errorResponse(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request): Promise<Response> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return errorResponse("The request body must be valid JSON.", 400);
  }

  if (typeof body !== "object" || body === null) {
    return errorResponse("Invalid request.", 400);
  }

  const input = body as Record<string, unknown>;
  const problem = input.problem;
  const topic = input.topic;
  const messages = input.messages;
  const hintLevel = input.hintLevel;

  if (
    typeof problem !== "string" ||
    problem.trim().length < 1 ||
    problem.length > 2000
  ) {
    return errorResponse(
      "The problem must be between 1 and 2000 characters.",
      400,
    );
  }

  if (topic !== undefined && typeof topic !== "string") {
    return errorResponse("The topic must be text.", 400);
  }

  if (
    !Array.isArray(messages) ||
    messages.length < 1 ||
    messages.length > 20 ||
    !messages.every(isTutorMessage)
  ) {
    return errorResponse(
      "History must contain between 1 and 20 valid messages.",
      400,
    );
  }

  if (typeof hintLevel !== "number" || !Number.isInteger(hintLevel)) {
    return errorResponse("Hint level must be an integer.", 400);
  }

  const apiKey = process.env.LLM_API_KEY;
  const baseUrl = process.env.LLM_BASE_URL?.replace(/\/+$/, "");
  const model = process.env.LLM_MODEL;

  if (!apiKey || !baseUrl || !model) {
    return errorResponse("Tutor configuration incomplete", 500);
  }

  const tutorRequest: TutorRequest = {
    topic: typeof topic === "string" ? topic.trim() : undefined,
    problem: problem.trim(),
    messages: messages.slice(0, 20),
    hintLevel: Math.max(0, Math.min(3, hintLevel)),
  };

  // Gemini-compatible endpoints reject histories that end with an assistant turn
  // (as happens when the UI requests a hint without adding a user message).
  const history = tutorRequest.messages.slice();
  if (history[history.length - 1]?.role === "assistant") {
    history.push({
      role: "user",
      content: "I need a hint for the next step.",
    });
  }

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content: buildTutorSystemPrompt(tutorRequest.hintLevel),
          },
          {
            role: "user",
            content: buildSessionContext(
              tutorRequest.topic ?? "",
              tutorRequest.problem,
            ),
          },
          ...history,
        ],
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!response.ok) {
      return errorResponse(
        "Could not get a tutor response. Please try again.",
        502,
      );
    }

    const result: unknown = await response.json();
    if (
      typeof result !== "object" ||
      result === null ||
      !("choices" in result) ||
      !Array.isArray(result.choices)
    ) {
      return errorResponse(
        "The tutor returned an unexpected response. Please try again.",
        502,
      );
    }

    const firstChoice: unknown = result.choices[0];
    if (
      typeof firstChoice !== "object" ||
      firstChoice === null ||
      !("message" in firstChoice) ||
      typeof firstChoice.message !== "object" ||
      firstChoice.message === null ||
      !("content" in firstChoice.message) ||
      typeof firstChoice.message.content !== "string" ||
      firstChoice.message.content.trim().length === 0
    ) {
      return errorResponse(
        "The tutor returned an unexpected response. Please try again.",
        502,
      );
    }

    return Response.json({ reply: firstChoice.message.content.trim() });
  } catch {
    return errorResponse(
      "Could not connect to the tutor. Please try again.",
      502,
    );
  }
}
