import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { collectCollectionsByModel, getModelReadme, main, toIndexRecord, toModelCard } from "./build-snapshot.mjs";

test("maps metadata and collection domains and strips model card front matter", () => {
  const record = toIndexRecord("org/model", {
    pipeline_tag: "object-detection",
    cardData: { license: "apache-2.0", base_model: "org/base" },
  }, new Set(["Vision", "Physical AI", "Unknown"]));
  assert.deepEqual(record.category, ["Gen AI/Object detection", "Physical AI/Object detection", "Vision AI/Object detection"]);
  assert.deepEqual(record.base_model, ["org/base"]);
  assert.equal(toModelCard(record, "---\nlicense: apache-2.0\n---\n# Model\n").payload, "# Model\n");
  assert.throws(() => toIndexRecord("org/model", {pipeline_tag: "unknown"}, new Set()), /unmapped pipeline_tag/);
});

test("preserves source metadata and maps empty pipeline tags to unique domains", () => {
  const record = toIndexRecord("org/model", {
    library_name: "openvino", likes: 3,
    cardData: {summary: "Summary", chipset: ["ptl"], license: "apache-2.0", license_link: "https://example.com", base_model: ["org/base"], model_gallery_id: "model"},
  }, new Set(["Vision", "LLM", "Visual Language Models"]));
  assert.deepEqual(record, {
    id: "org/model", huggingface_url: "https://huggingface.co/org/model", summary: "Summary",
    pipeline_tag: "", chipset: ["ptl"], collection: ["LLM", "Vision", "Visual Language Models"],
    category: ["Gen AI", "Vision AI"], license: "apache-2.0", license_link: "https://example.com",
    base_model: ["org/base"], library_name: "openvino", likes: 3, model_gallery_id: "model",
  });
});

test("follows collection pagination and handles missing model cards", async () => {
  const previousFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      if (url.includes("?owner=")) return Response.json([{slug: "org/vision"}], {headers: {link: '<https://huggingface.co/api/collections?page=2>; rel="next"'}});
      if (url.includes("?page=2")) return Response.json([{slug: "org/physical"}]);
      if (url.endsWith("/vision")) return Response.json({title: "Vision", items: [{type: "model", id: "org/model"}]});
      if (url.endsWith("/physical")) return Response.json({title: "Physical AI", items: [{type: "model", id: "org/model"}, {type: "dataset", id: "org/data"}]});
      if (url.includes("/resolve/main/README.md")) return new Response(null, {status: 404});
      throw new Error(`Unexpected URL: ${url}`);
    };
    const models = await collectCollectionsByModel(["org"]);
    assert.deepEqual([...models], [["org/model", new Set(["Vision", "Physical AI"])]]);
    assert.equal(await getModelReadme("org/model"), null);
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("builds hourly snapshots and validates records before publishing a pointer", async (context) => {
  context.mock.timers.enable({apis: ["Date"], now: Date.parse("2026-01-02T03:04:05Z")});
  const directory = await mkdtemp(path.join(os.tmpdir(), "hf-index-"));
  const previousFetch = globalThis.fetch;
  const previousOrg = process.env.HF_ORG;
  const previousDir = process.env.HF_INDEX_OUT_DIR;
  process.env.HF_ORG = "org";
  process.env.HF_INDEX_OUT_DIR = directory;
  let valid = true;
  globalThis.fetch = async (url) => {
    if (url.includes("/api/collections?")) return Response.json([{slug: "org/vision"}]);
    if (url.includes("/api/collections/")) return Response.json({title: "Vision", items: [{type: "model", id: "org/model"}]});
    if (url.includes("/api/models/")) return Response.json({pipeline_tag: "object-detection", cardData: valid ? {license: "apache-2.0"} : {}});
    if (url.includes("/resolve/main/README.md")) return new Response("---\nlicense: apache-2.0\n---\n# Model\n");
    throw new Error(`Unexpected URL: ${url}`);
  };
  try {
    await main();
    const first = JSON.parse(await readFile(path.join(directory, "latest.json"), "utf8")).snapshot;
    assert.equal(first, "2026-01-02-03");
    const records = JSON.parse(await readFile(path.join(directory, first, "index.json"), "utf8"));
    const card = JSON.parse(await readFile(path.join(directory, first, "models/org/model/model-card.json"), "utf8"));
    assert.equal(records[0].id, "org/model");
    assert.equal(card.payload, "# Model\n");
    await main();
    const second = JSON.parse(await readFile(path.join(directory, "latest.json"), "utf8")).snapshot;
    assert.equal(first, second);
    valid = false;
    await assert.rejects(main(), /missing required field/);
    assert.equal(JSON.parse(await readFile(path.join(directory, "latest.json"), "utf8")).snapshot, second);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousOrg === undefined) delete process.env.HF_ORG; else process.env.HF_ORG = previousOrg;
    if (previousDir === undefined) delete process.env.HF_INDEX_OUT_DIR; else process.env.HF_INDEX_OUT_DIR = previousDir;
    await rm(directory, {recursive: true, force: true});
  }
});

test("rejects unsafe pagination and model IDs", async () => {
  const previousFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json([], {headers: {link: '<https://example.com/next>; rel="next"'}});
    await assert.rejects(collectCollectionsByModel(["org"]), /Unexpected pagination origin/);
    globalThis.fetch = async (url) => url.includes("/api/collections?")
      ? Response.json([{slug: "org/vision"}])
      : Response.json({items: [{type: "model", id: "org/../../escape"}]});
    await assert.rejects(collectCollectionsByModel(["org"]), /Invalid model ID/);
  } finally {
    globalThis.fetch = previousFetch;
  }
});