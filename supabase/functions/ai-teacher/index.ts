import { serve } from "https://deno.land/std@0.208.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY") ?? "";
const MODEL = "gpt-4o-mini";
const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

interface AskRequest {
  action: "ask";
  topicTitle: string;
  topicContent: string;
  messages: ChatTurn[];
}

interface GenerateRequest {
  action: "explain" | "notes" | "quiz" | "recall" | "flashcards" | "summary" | "definitions";
  topicTitle: string;
  topicContent: string;
}

type RequestBody = AskRequest | GenerateRequest;

function systemPromptForAction(action: string, topicTitle: string, topicContent: string): string {
  const truncatedContent = topicContent.length > 12000
    ? topicContent.slice(0, 12000) + "\n\n[... material truncated for length ...]"
    : topicContent;

  const base = `You are an expert AI teacher helping a student study "${topicTitle}".\n\nHere is the student's study material:\n"""\n${truncatedContent}\n"""\n\nCRITICAL RULE: Base your answers ONLY on this study material. If the material doesn't cover something, say "This topic is not covered in your uploaded study material." Do not invent or fabricate information that isn't in the material above.`;

  switch (action) {
    case "ask":
      return base + "\n\nAnswer the student's question clearly and concisely. Use plain language. If the question is about the material, reference it. If the answer is NOT in the material, start your response with \"This isn't covered in your study material.\" and then briefly explain what you can tell them. Keep answers under 300 words unless the student asks for detail.";
    case "explain":
      return base + "\n\nBreak the topic into clear, organized sections. For each section, provide a heading and a simple explanation. Return ONLY valid JSON in this exact format:\n{\"sections\": [{\"heading\": \"Section Title\", \"body\": \"Explanation text\"}]}\n\nProvide 3-6 sections. Make explanations easy to understand, as if teaching a beginner.";
    case "notes":
      return base + "\n\nCreate concise revision notes as bullet points. Each bullet should be a key point the student must remember. Return ONLY valid JSON in this exact format:\n{\"notes\": [\"Bullet point 1\", \"Bullet point 2\", ...]}\n\nProvide 5-12 bullet points. Keep each bullet under 20 words.";
    case "quiz":
      return base + "\n\nGenerate 5 multiple-choice quiz questions about this material. Each question has 4 options, one correct answer, AND an explanation of why the correct answer is right and why the other options are wrong. Return ONLY valid JSON in this exact format:\n{\"questions\": [{\"question\": \"Question text\", \"options\": [\"A\", \"B\", \"C\", \"D\"], \"correctIndex\": 0, \"explanation\": \"Brief explanation of why the correct answer is right and others are wrong.\"}]}\n\nMake questions that test understanding, not just memorization. Distractors should be plausible but clearly wrong to someone who knows the material.";
    case "recall":
      return base + "\n\nGenerate 5 active recall prompts that test the student's memory of key concepts. Each prompt should ask the student to explain or describe something from memory. Return ONLY valid JSON in this exact format:\n{\"prompts\": [\"Prompt 1\", \"Prompt 2\", ...]}\n\nPrompts should be specific enough to test recall, not just yes/no questions.";
    case "flashcards":
      return base + "\n\nGenerate 10 flashcards from this study material. Each flashcard has a question on the front and a concise answer on the back. Return ONLY valid JSON in this exact format:\n{\"flashcards\": [{\"question\": \"Question text\", \"answer\": \"Concise answer text\"}]}\n\nQuestions should test key concepts. Answers should be brief (1-3 sentences). Cover different parts of the material.";
    case "summary":
      return base + "\n\nSummarize the complete chapter/topic in a clear, structured way. Return ONLY valid JSON in this exact format:\n{\"summary\": \"The complete summary text\", \"keyPoints\": [\"Key point 1\", \"Key point 2\", ...]}\n\nThe summary should be 2-4 paragraphs. Provide 3-6 key points as separate bullet strings.";
    case "definitions":
      return base + "\n\nExtract all important definitions and key terms from this study material. Return ONLY valid JSON in this exact format:\n{\"definitions\": [{\"term\": \"Term name\", \"definition\": \"The definition from the material\"}]}\n\nOnly include terms that are actually defined or explained in the material. Do not invent definitions. If no definitions are found, return {\"definitions\": []}.";
    default:
      return base;
  }
}

function extractJSON(text: string): unknown {
  let cleaned = text.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/, "").replace(/\n?```\s*$/, "");
  }
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end !== -1) {
    cleaned = cleaned.slice(start, end + 1);
  }
  return JSON.parse(cleaned);
}

async function callOpenAI(systemPrompt: string, userMessages: ChatTurn[], maxTokens = 1500): Promise<string> {
  const messages = [
    { role: "system" as const, content: systemPrompt },
    ...userMessages,
  ];

  const response = await fetch(OPENAI_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages,
      temperature: 0.7,
      max_tokens: maxTokens,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OpenAI API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? "";
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (!OPENAI_API_KEY) {
      return new Response(
        JSON.stringify({ error: "OpenAI API key not configured. Add OPENAI_API_KEY as a secret." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const body = await req.json() as RequestBody;
    const { action, topicTitle, topicContent } = body;

    if (!action || !topicTitle || !topicContent) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: action, topicTitle, topicContent" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const systemPrompt = systemPromptForAction(action, topicTitle, topicContent);
    const maxTokens = action === "flashcards" || action === "quiz" ? 2000 : 1500;

    let userMessages: ChatTurn[];

    if (action === "ask") {
      const askBody = body as AskRequest;
      userMessages = askBody.messages ?? [];
      const answer = await callOpenAI(systemPrompt, userMessages);
      return new Response(
        JSON.stringify({ answer }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    } else {
      userMessages = [{ role: "user", content: `Please generate ${action} content for "${topicTitle}".` }];
      const raw = await callOpenAI(systemPrompt, userMessages, maxTokens);

      try {
        const parsed = extractJSON(raw);
        return new Response(
          JSON.stringify(parsed),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      } catch {
        return new Response(
          JSON.stringify({ error: "Failed to parse AI response as JSON", raw }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
