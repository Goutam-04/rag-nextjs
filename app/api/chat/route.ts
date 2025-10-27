import { GoogleGenerativeAI } from "@google/generative-ai";
import { DataAPIClient } from "@datastax/astra-db-ts";
import "dotenv/config";

const {
  ASTRA_DB_NAMESPACE,
  ASTRA_DB_COLLECTION,
  ASTRA_DB_API_ENDPOINT,
  ASTRA_DB_APPLICATION_TOKEN,
  GEMINI_API_KEY,
} = process.env;

if (!GEMINI_API_KEY || !ASTRA_DB_APPLICATION_TOKEN)
  throw new Error("Missing required environment variables");

const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
const embedder = genAI.getGenerativeModel({ model: "text-embedding-004" });
const chatModel = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

const client = new DataAPIClient(ASTRA_DB_APPLICATION_TOKEN);
const db = client.db(ASTRA_DB_API_ENDPOINT!, { keyspace: ASTRA_DB_NAMESPACE });

export async function POST(req: Request) {
  try {
    const { messages } = await req.json();
    const query = messages[messages.length - 1]?.content;
    if (!query) return new Response("No input provided", { status: 400 });

    // Create query embedding
    const embedding = await embedder.embedContent(query);
    const vector = embedding.embedding.values;

    // Search Astra DB
    const collection = await db.collection(ASTRA_DB_COLLECTION!);
    const results = await collection.find({}, { sort: { $vector: vector }, limit: 5 }).toArray();

    console.log("Docs Found:", results.length);

    const context = results.map((d) => d.content).join("\n\n");

    const prompt = `
You are a helpful travel assistant for Wanderlust Voyages.
Answer only based on the context below.

CONTEXT:
${context}

QUESTION: ${query}
    `;

    const response = await chatModel.generateContent(prompt);
    const reply = response.response?.text?.() || "Sorry, I couldn’t find anything relevant.";

    return new Response(JSON.stringify({ reply }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("Error in route:", err);
    return new Response(JSON.stringify({ error: "Internal Server Error" }), {
      status: 500,
    });
  }
}
