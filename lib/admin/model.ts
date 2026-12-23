import { z } from "zod";

const API = "https://openrouter.ai/api/v1/chat/completions";
/** Tried in this order. Both are free with a Google key saved in OpenRouter, until Google's daily limit. */
const MODELS = ["google/gemini-helium", "google/gemini-3.1-flash-lite"];
const TIMEOUT = 45_000;
/** Thinking counts towards the answer, so this leaves room for both. */
const LONGEST_ANSWER = 4_000;

const PROBLEMS: Record<number, string> = {
  401: "OpenRouter refused the key. Check OPENROUTER_API_KEY.",
  402: "There is no credit left on OpenRouter.",
  403: "OpenRouter refused this request. Check what the key is allowed to do.",
  429: "The limit is reached for now. Try again in a minute.",
};

const ResponseSchema = z.object({
  model: z.string(),
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
  /** Whether Daly's own Google key was used, instead of his OpenRouter credit. */
  usage: z.object({ is_byok: z.boolean() }).optional().catch(undefined),
});

/** Whether this deployment can write with AI. */
export const canWrite = (): boolean => Boolean(process.env.OPENROUTER_API_KEY);

interface Question<Schema extends z.ZodType> {
  /** Who the model is and which rules it follows. */
  rules: string;
  question: string;
  /** The answer has to have exactly this shape. */
  shape: Schema;
}

/** An answer, and one line on which model wrote it and who paid. */
export interface Answered<Answer> {
  answer: Answer;
  note: string;
}

function describeWriter({ model, usage }: z.infer<typeof ResponseSchema>): string {
  const writer = `Written by ${model.replace("google/", "")}`;
  if (!usage) return `${writer}.`;
  return usage.is_byok ? `${writer}, with your own Google key.` : `${writer}, paid from your OpenRouter credit.`;
}

/** Asks a model on OpenRouter and returns its answer in the given shape. */
export async function askModel<Schema extends z.ZodType>({ rules, question, shape }: Question<Schema>): Promise<Answered<z.infer<Schema>>> {
  const response = await fetch(API, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      models: MODELS,
      messages: [
        { role: "system", content: rules },
        { role: "user", content: question },
      ],
      response_format: { type: "json_schema", json_schema: { name: "answer", strict: true, schema: z.toJSONSchema(shape) } },
      // Only providers that respect the shape may answer.
      provider: { require_parameters: true },
      reasoning: { effort: "low" },
      max_tokens: LONGEST_ANSWER,
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  }).catch(() => {
    throw new Error("OpenRouter did not answer in time. Try again.");
  });
  if (!response.ok) throw new Error(PROBLEMS[response.status] ?? `OpenRouter could not answer (error ${response.status}). Try again in a minute.`);
  try {
    const written = ResponseSchema.parse(await response.json());
    return { answer: shape.parse(JSON.parse(written.choices[0].message.content)), note: describeWriter(written) };
  } catch {
    throw new Error("The answer was not usable. Try again.");
  }
}
