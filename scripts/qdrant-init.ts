/**
 * Creates the Qdrant collection and payload indexes. Safe to run repeatedly.
 * Usage: pnpm qdrant:init
 */
import { config } from "dotenv";

import { QdrantClient } from "@qdrant/js-client-rest";

config({ path: [".env.local", ".env"], quiet: true });

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set.`);
  return value;
};

async function main() {
  const collection = process.env.QDRANT_COLLECTION ?? "chunks";
  const denseSize = Number(process.env.QDRANT_DENSE_SIZE ?? 384);
  const rerankSize = Number(process.env.QDRANT_RERANK_SIZE ?? 96);
  const client = new QdrantClient({
    url: required("QDRANT_URL"),
    apiKey: required("QDRANT_API_KEY"),
    checkCompatibility: false,
  });

  const { exists } = await client.collectionExists(collection);
  if (exists) {
    console.log(`Collection "${collection}" already exists. Nothing to do.`);
    return;
  }

  await client.createCollection(collection, {
    vectors: {
      dense: { size: denseSize, distance: "Cosine", on_disk: true },
      colbert: {
        size: rerankSize,
        distance: "Cosine",
        multivector_config: { comparator: "max_sim" },
        hnsw_config: { m: 0 },
        on_disk: true,
      },
    },
    sparse_vectors: { bm25: { modifier: "idf" } },
    on_disk_payload: true,
  });

  await client.createPayloadIndex(collection, {
    field_name: "user_id",
    field_schema: { type: "keyword", is_tenant: true },
    wait: true,
  });
  for (const field of ["space_id", "source_id"]) {
    await client.createPayloadIndex(collection, { field_name: field, field_schema: "keyword", wait: true });
  }
  console.log(`Created collection "${collection}" with dense, bm25 and colbert vectors.`);
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
