// import { DataAPIClient } from "@datastax/astra-db-ts";
// import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
// import data from "./data";

// import { GoogleGenerativeAI } from "@google/generative-ai"; // ⬅️ replaced OpenAI import

// import "dotenv/config";
// import { create } from "domain";

// type SimilarityMetric = "dot_product" | "cosine" | "euclidean";


// const {
//   ASTRA_DB_NAMESPACE,
//   ASTRA_DB_COLLECTION,
//   ASTRA_DB_API_ENDPOINT,
//   ASTRA_DB_APPLICATION_TOKEN,
//   GEMINI_API_KEY, // ⬅️ replaced OPENAI_API_KEY
// } = process.env;

// console.log("Astra DB Namespace:", ASTRA_DB_NAMESPACE);

// if (!GEMINI_API_KEY) {
//   throw new Error("Missing GEMINI_API_KEY environment variable");
// }

// const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
// const embedder = genAI.getGenerativeModel({ model: "text-embedding-004" }); // ⬅️ Gemini embedding model

// const dataContent = data // Limit data size for testing

// if (!ASTRA_DB_APPLICATION_TOKEN) {
//   throw new Error("Missing ASTRA_DB_APPLICATION_TOKEN environment variable");
// }

// const client = new DataAPIClient(ASTRA_DB_APPLICATION_TOKEN);
// const db = client.db(ASTRA_DB_API_ENDPOINT, { keyspace: ASTRA_DB_NAMESPACE });

// const splitter = new RecursiveCharacterTextSplitter({
//   chunkSize: 512,
//   chunkOverlap: 100,
// });

// // const createCollection = async (similarityMetric: SimilarityMetric) => {
// //   const res = await db.createCollection(ASTRA_DB_COLLECTION, {
// //     vector: {
// //       dimension: 768, // ⬅️ Gemini embeddings are 768-D
// //       metric: similarityMetric,
// //     },
// //   });

// //   console.log("Collection created:", res);
// // };

// const createCollection = async (similarityMetric: SimilarityMetric) => {
//   const collections = await db.listCollections();
//   const exists = collections.find((c) => c.name === ASTRA_DB_COLLECTION);

//   if (exists) {
//     console.log(`Deleting existing collection '${ASTRA_DB_COLLECTION}'...`);
//     await db.dropCollection(ASTRA_DB_COLLECTION);
//   }

//   const res = await db.createCollection(ASTRA_DB_COLLECTION, {
//     vector: {
//       dimension: 768,
//       metric: similarityMetric,
//     },
//   });

//   console.log("Collection created:", res);
// };

// const loadSampleData = async () => {
//   const collection = await db.collection(ASTRA_DB_COLLECTION);

//   const content = dataContent;
//   // const chunks = await splitter.splitText(content);
//   const chunks = dataContent
//   .split(/\n|\.|\n\n/)
//   .filter(chunk => chunk.trim() !== '');

//   for await (const chunk of chunks) {
//     const embedding = await embedder.embedContent(chunk); // ⬅️ Gemini API call
//     const vector = embedding.embedding.values; // ⬅️ Gemini response format

//     const res = await collection.insertOne({
//       vector: vector,
//       content: chunk,
//     });

//     console.log("Inserted chunk:", res);
//   }
// };

// createCollection("cosine")
//   .then(() => loadSampleData())
//   .catch(console.error);
import { DataAPIClient } from "@datastax/astra-db-ts";
import { GoogleGenerativeAI } from "@google/generative-ai";
import "dotenv/config";
import data from "./data";

type SimilarityMetric = "dot_product" | "cosine" | "euclidean";

const {
  ASTRA_DB_NAMESPACE,
  ASTRA_DB_COLLECTION,
  ASTRA_DB_API_ENDPOINT,
  ASTRA_DB_APPLICATION_TOKEN,
  GEMINI_API_KEY,
} = process.env;

if (!ASTRA_DB_NAMESPACE || !ASTRA_DB_COLLECTION || !ASTRA_DB_API_ENDPOINT)
  throw new Error("Missing Astra DB env vars");
if (!ASTRA_DB_APPLICATION_TOKEN) throw new Error("Missing Astra token");
if (!GEMINI_API_KEY) throw new Error("Missing Gemini API key");

const client = new DataAPIClient(ASTRA_DB_APPLICATION_TOKEN);
const db = client.db(ASTRA_DB_API_ENDPOINT, { keyspace: ASTRA_DB_NAMESPACE });

const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
const embedder = genAI.getGenerativeModel({ model: "text-embedding-004" });

async function createCollection(metric: SimilarityMetric) {
  const collections = await db.listCollections();
  const exists = collections.find((c) => c.name === ASTRA_DB_COLLECTION);

  if (exists) {
    console.log(`Deleting old collection '${ASTRA_DB_COLLECTION}'`);
    await db.dropCollection(ASTRA_DB_COLLECTION);
  }

  await db.createCollection(ASTRA_DB_COLLECTION, {
    vector: { dimension: 768, metric },
  });
  console.log("✅ Collection created successfully");
}

async function loadData() {
  const collection = await db.collection(ASTRA_DB_COLLECTION);

  const chunks = data
    .split(/[\.\n]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  for (const chunk of chunks) {
    const result = await embedder.embedContent(chunk);
    const vector = result.embedding.values;

    await collection.insertOne({
      content: chunk,
      $vector: vector, // ✅ Astra expects "$vector" as the key
    });
    console.log("Inserted chunk:", chunk.slice(0, 60));
  }
}

createCollection("cosine")
  .then(loadData)
  .then(() => console.log("✅ Database load complete"))
  .catch(console.error);
