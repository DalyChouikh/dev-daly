import { z } from "zod";

const API = "https://openrouter.ai/api/v1/chat/completions";
/** Used when OPENROUTER_MODEL is not set, and when that model does not answer. */
const DEFAULT_MODEL = "google/gemini-3.1-flash-lite";
const TIMEOUT = 45_000;
const LONGEST_ANSWER = 1_500;

const PROBLEMS: Record<number, string> = {
  401: "OpenRouter refused the key. Check OPENROUTER_API_KEY.",
  402: "There is no credit left on OpenRouter.",
  403: "OpenRouter refused this request. Check what the key is allowed to do.",
  429: "OpenRouter is busy right now. Try again in a minute.",
};

const AnswerSchema = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) });

/** Whether this deployment can write with AI. */
export const canWrite = (): boolean => Boolean(process.env.OPENROUTER_API_KEY);

interface Question<Schema extends z.ZodType> {
  /** Who the model is and which rules it follows. */
  rules: string;
  question: string;
  /** The answer has to have exactly this shape. */
  shape: Schema;
}

/** Asks a model on OpenRouter and returns its answer in the given shape. */
export async function askModel<Schema extends z.ZodType>({ rules, question, shape }: Question<Schema>): Promise<z.infer<Schema>> {
  const models = [...new Set([process.env.OPENROUTER_MODEL || DEFAULT_MODEL, DEFAULT_MODEL])];
  const response = await fetch(API, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      models,
      messages: [
        { role: "system", content: rules },
        { role: "user", content: question },
      ],
      response_format: { type: "json_schema", json_schema: { name: "answer", strict: true, schema: z.toJSONSchema(shape) } },
      // Only providers that respect the shape may answer.
      provider: { require_parameters: true },
      max_tokens: LONGEST_ANSWER,
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  }).catch(() => {
    throw new Error("OpenRouter did not answer in time. Try again.");
  });
  if (!response.ok) throw new Error(PROBLEMS[response.status] ?? `OpenRouter could not answer (error ${response.status}). Try again in a minute.`);
  const answer = AnswerSchema.safeParse(await response.json());
  try {
    if (answer.success) return shape.parse(JSON.parse(answer.data.choices[0].message.content));
  } catch {
    // Handled below, together with an answer that has no text at all.
  }
  throw new Error("The answer was not usable. Try again.");
}
