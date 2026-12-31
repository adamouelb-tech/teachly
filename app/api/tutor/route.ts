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
    return errorResponse("La solicitud no contiene un JSON válido.", 400);
  }

  if (typeof body !== "object" || body === null) {
    return errorResponse("La solicitud no es válida.", 400);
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
      "El problema debe tener entre 1 y 2000 caracteres.",
      400,
    );
  }

  if (topic !== undefined && typeof topic !== "string") {
    return errorResponse("El tema debe ser texto.", 400);
  }

  if (
    !Array.isArray(messages) ||
    messages.length < 1 ||
    messages.length > 20 ||
    !messages.every(isTutorMessage)
  ) {
    return errorResponse(
      "El historial debe contener entre 1 y 20 mensajes válidos.",
      400,
    );
  }

  if (typeof hintLevel !== "number" || !Number.isInteger(hintLevel)) {
    return errorResponse("El nivel de pista debe ser un número entero.", 400);
  }

  const apiKey = process.env.LLM_API_KEY;
  const baseUrl = process.env.LLM_BASE_URL?.replace(/\/+$/, "");
  const model = process.env.LLM_MODEL;

  if (!apiKey || !baseUrl || !model) {
    return errorResponse("Configuración del tutor incompleta", 500);
  }

  const tutorRequest: TutorRequest = {
    topic: typeof topic === "string" ? topic.trim() : undefined,
    problem: problem.trim(),
    messages: messages.slice(0, 20),
    hintLevel: Math.max(0, Math.min(3, hintLevel)),
  };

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
          ...tutorRequest.messages,
        ],
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!response.ok) {
      return errorResponse(
        "No se pudo obtener una respuesta del tutor. Inténtalo de nuevo.",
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
        "El tutor devolvió una respuesta inesperada. Inténtalo de nuevo.",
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
        "El tutor devolvió una respuesta inesperada. Inténtalo de nuevo.",
        502,
      );
    }

    return Response.json({ reply: firstChoice.message.content.trim() });
  } catch {
    return errorResponse(
      "No se pudo conectar con el tutor. Inténtalo de nuevo.",
      502,
    );
  }
}
