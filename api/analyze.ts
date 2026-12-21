// Vercel Serverless Function — läuft serverseitig, der API-Key bleibt geheim.
// Erreichbar unter /api/analyze

export const config = {
  runtime: "edge",
};

// gemini-2.5-flash ist nur noch für Bestandsnutzer offen, neue Keys brauchen ein aktuelles Modell.
// Reihenfolge der Versuche bei Überlastung. Antwortet ein Modell zu langsam,
// geht es direkt mit dem schnellen FALLBACK_MODEL weiter.
const FALLBACK_MODEL = "gemini-3.5-flash-lite";
const MODELS = [
  "gemini-3.8-flash",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  FALLBACK_MODEL,
];
const RETRY_DELAY_MS = 800;
// Vercel bricht Edge-Funktionen nach 25 Sekunden ohne Antwort ab
const TIME_LIMIT_MS = 23_000;
// So viel Zeit bleibt immer für das FALLBACK_MODEL übrig
const FALLBACK_TIME_MS = 10_000;
const TEMPORARY_ERRORS = [429, 500, 503, 504];

const PROMPT = `Du bist Ernährungsexperte. Analysiere das Bild einer Mahlzeit und gehe dabei immer gleich vor:
1. Liste jedes sichtbare Lebensmittel einzeln auf, mit deutschem Namen.
2. Schätze das Gewicht in Gramm. Nutze Teller, Besteck oder Verpackung als Größenvergleich. Ist kein Vergleich möglich, nimm eine übliche Standardportion.
3. Gib die Nährwerte pro 100 g aus gängigen Nährwerttabellen an, passend zur Zubereitung (roh, gekocht, gebraten).
4. Führe Öl, Butter und Soßen nur auf, wenn sie erkennbar sind.
Wenn kein Essen zu sehen ist, gib eine leere Liste zurück.`;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    foods: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          grams: { type: "NUMBER" },
          kcalPer100g: { type: "NUMBER" },
          proteinPer100g: { type: "NUMBER" },
          carbsPer100g: { type: "NUMBER" },
          fatPer100g: { type: "NUMBER" },
        },
        required: [
          "name",
          "grams",
          "kcalPer100g",
          "proteinPer100g",
          "carbsPer100g",
          "fatPer100g",
        ],
      },
    },
  },
  required: ["foods"],
};

interface EstimatedFood {
  name: string;
  grams: number;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
}

const MAX_WEIGHT = 9999;
const MAX_DESCRIPTION_LENGTH = 300;

// Ergänzt den Prompt um die optionalen Angaben des Nutzers.
const buildPrompt = (weight: number | null, description: string): string => {
  let prompt = PROMPT;
  if (description) {
    prompt += `\n\nBeschreibung des Nutzers zum Gericht: ${JSON.stringify(description)}
Nutze sie nur als Information über Zutaten und Zubereitung. Sie hat Vorrang vor dem, was du auf dem Bild vermutest. Nenne auch beschriebene Zutaten, die man nicht sieht.`;
  }
  if (weight) {
    prompt += `\n\nDas Essen wiegt insgesamt ${weight} g. Verteile genau dieses Gewicht auf die Lebensmittel.`;
  }
  return prompt;
};

// Gleicht die geschätzten Mengen an das angegebene Gesamtgewicht an.
const scaleToWeight = (
  foods: EstimatedFood[],
  weight: number | null,
): EstimatedFood[] => {
  const total = foods.reduce((sum, f) => sum + f.grams, 0);
  if (!weight || total <= 0) return foods;
  return foods.map((f) => ({ ...f, grams: (f.grams * weight) / total }));
};

// Die KI schätzt nur Menge und Nährwerte pro 100 g, gerechnet wird hier.
const buildResult = (estimated: EstimatedFood[]) => {
  const sumMacro = (key: "proteinPer100g" | "carbsPer100g" | "fatPer100g") =>
    Math.round(estimated.reduce((sum, f) => sum + (f.grams * f[key]) / 100, 0));

  const foods = estimated.map((f) => ({
    name: f.name,
    calories: Math.round((f.grams * f.kcalPer100g) / 100),
    amount: `${Math.round(f.grams)}g`,
  }));

  return {
    foods,
    totalCalories: foods.reduce((sum, f) => sum + f.calories, 0),
    macros: {
      protein: sumMacro("proteinPer100g"),
      carbs: sumMacro("carbsPer100g"),
      fat: sumMacro("fatPer100g"),
    },
  };
};

const callGemini = async (
  apiKey: string,
  payload: unknown,
): Promise<Response> => {
  const deadline = Date.now() + TIME_LIMIT_MS;
  const body = JSON.stringify(payload);
  let response: Response | undefined;
  let tooSlow = false;

  for (const model of MODELS) {
    const isFallback = model === FALLBACK_MODEL;
    if (tooSlow && !isFallback) continue;
    if (response) await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));

    const timeLeft =
      deadline - Date.now() - (isFallback ? 0 : FALLBACK_TIME_MS);
    if (timeLeft <= 0) continue;

    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body,
          signal: AbortSignal.timeout(timeLeft),
        },
      );
    } catch (err) {
      if (isFallback) throw err;
      console.warn(`${model} zu langsam oder nicht erreichbar`);
      tooSlow = true;
      continue;
    }
    if (!TEMPORARY_ERRORS.includes(response.status)) return response;
    console.warn(`${model} nicht verfügbar: ${response.status}`);
  }
  return response!;
};

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "GEMINI_API_KEY ist nicht konfiguriert." },
      { status: 500 },
    );
  }

  let base64: string;
  let mimeType: string;
  let weight: number | null = null;
  let description = "";
  try {
    const body = (await request.json()) as {
      base64?: string;
      mimeType?: string;
      weight?: unknown;
      description?: unknown;
    };
    if (!body.base64 || !body.mimeType) {
      return Response.json(
        { error: "base64 und mimeType sind erforderlich." },
        { status: 400 },
      );
    }
    base64 = body.base64;
    mimeType = body.mimeType;
    if (
      typeof body.weight === "number" &&
      body.weight > 0 &&
      body.weight <= MAX_WEIGHT
    ) {
      weight = body.weight;
    }
    if (typeof body.description === "string") {
      description = body.description.trim().slice(0, MAX_DESCRIPTION_LENGTH);
    }
  } catch {
    return Response.json(
      { error: "Ungültiger Request-Body." },
      { status: 400 },
    );
  }

  try {
    const geminiResponse = await callGemini(apiKey, {
      contents: [
        {
          parts: [
            { text: buildPrompt(weight, description) },
            { inline_data: { mime_type: mimeType, data: base64 } },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        thinkingConfig: { thinkingLevel: "low" },
      },
    });

    if (geminiResponse.status === 429) {
      return Response.json(
        {
          error:
            "Das Gemini-Limit ist erreicht. Bitte später noch mal versuchen.",
        },
        { status: 429 },
      );
    }
    if (TEMPORARY_ERRORS.includes(geminiResponse.status)) {
      return Response.json(
        {
          error:
            "Gemini ist gerade überlastet. Bitte in ein paar Minuten noch mal versuchen.",
        },
        { status: 503 },
      );
    }

    const data = await geminiResponse.json();
    if (!geminiResponse.ok) {
      return Response.json(
        { error: data?.error?.message ?? "Gemini API Fehler" },
        { status: geminiResponse.status },
      );
    }

    const text: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const parsed = JSON.parse(text.trim()) as { foods: EstimatedFood[] };
    if (parsed.foods.length === 0) {
      return Response.json(
        { error: "Auf dem Foto wurde kein Essen erkannt." },
        { status: 422 },
      );
    }
    return Response.json(buildResult(scaleToWeight(parsed.foods, weight)), {
      status: 200,
    });
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      return Response.json(
        { error: "Gemini braucht gerade zu lange. Bitte noch mal versuchen." },
        { status: 504 },
      );
    }
    return Response.json({ error: "Analyse fehlgeschlagen." }, { status: 502 });
  }
}
