import { z } from "zod";

/** Thinking counts towards the answer, so this leaves room for both. */
const LONGEST_ANSWER = 4_000;
const TIMEOUT = 30_000;

/** A place that runs models. All of them understand the same kind of request. */
interface Service {
  name: string;
  /** The environment variable that holds its key. Without it the service is skipped. */
  key: "GEMINI_API_KEY" | "OPENROUTER_API_KEY";
  url: string;
  /** Tried in this order. */
  models: readonly string[];
  /** What only this service understands. */
  options: object;
}

/** Tried in this order: Google's free plan first, then OpenRouter, which is paid. */
const SERVICES: readonly Service[] = [
  {
    name: "Google",
    key: "GEMINI_API_KEY",
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    // Every model has its own free limit, so the second one still answers when the first is used up.
    models: ["gemini-helium", "gemini-3.5-flash-lite"],
    options: { reasoning_effort: "low" },
  },
  {
    name: "OpenRouter",
    key: "OPENROUTER_API_KEY",
    url: "https://openrouter.ai/api/v1/chat/completions",
    models: ["google/gemini-3.1-flash-lite"],
    // Only providers that respect the shape may answer.
    options: { provider: { require_parameters: true } },
  },
];

const AnswerSchema = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) });

const available = () => SERVICES.filter(({ key }) => process.env[key]);

/** Whether this deployment can write with AI. */
export const canWrite = (): boolean => available().length > 0;

interface Question<Schema extends z.ZodType> {
  /** Who the model is and which rules it follows. */
  rules: string;
  question: string;
  /** The answer has to have exactly this shape. */
  shape: Schema;
}

/** An answer, and one line on who wrote it and which services could not. */
export interface Answered<Answer> {
  answer: Answer;
  note: string;
}

function explain({ name, key }: Service, status: number): string {
  if (status === 401) return `${name} refused the key. Check ${key}.`;
  if (status === 402) return `There is no credit left on ${name}.`;
  if (status === 403) return `${name} refused this request. Check what ${key} is allowed to do.`;
  if (status === 429) return `The limit on ${name} is reached for now.`;
  return `${name} could not answer (error ${status}).`;
}

async function askOne<Schema extends z.ZodType>(service: Service, model: string, { rules, question, shape }: Question<Schema>): Promise<z.infer<Schema>> {
  const response = await fetch(service.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env[service.key]}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: rules },
        { role: "user", content: question },
      ],
      response_format: { type: "json_schema", json_schema: { name: "answer", strict: true, schema: z.toJSONSchema(shape) } },
      max_tokens: LONGEST_ANSWER,
      ...service.options,
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  }).catch(() => {
    throw new Error(`${service.name} did not answer in time.`);
  });
  if (!response.ok) throw new Error(explain(service, response.status));
  try {
    const { choices } = AnswerSchema.parse(await response.json());
    return shape.parse(JSON.parse(choices[0].message.content));
  } catch {
    throw new Error(`The answer from ${service.name} was not usable.`);
  }
}

/** Asks the first model that can answer. */
export async function askModel<Schema extends z.ZodType>(question: Question<Schema>): Promise<Answered<z.infer<Schema>>> {
  const problems = new Set<string>();
  for (const service of available()) {
    for (const model of service.models) {
      try {
        const answer = await askOne(service, model, question);
        return { answer, note: [...problems, `Written by ${model} on ${service.name}.`].join(" ") };
      } catch (error) {
        problems.add(error instanceof Error ? error.message : `${service.name} could not answer.`);
      }
    }
  }
  throw new Error([...problems, "Try again in a minute."].join(" "));
}
