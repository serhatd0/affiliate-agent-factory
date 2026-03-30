#!/usr/bin/env node
/**
 * Parse source URL: resolve, detect, fetch, parse.
 * Outputs normalized products as JSON.
 * Fails clearly on resolution or parse errors (no silent fallback).
 */

import { parseSource, ListParseError } from "./source/index.js";

async function main(): Promise<void> {
  const url = process.env.SOURCE_URL?.trim();
  if (!url) {
    console.error(JSON.stringify({ error: "SOURCE_URL env var is required" }));
    process.exit(1);
  }

  try {
    const result = await parseSource(url);
    console.log(JSON.stringify(result, null, 2));
  } catch (err) {
    if (err instanceof ListParseError) {
      console.error(JSON.stringify({ error: err.code, message: err.message }));
    } else {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(JSON.stringify({ error: "Parse failed", message: msg }));
    }
    process.exit(1);
  }
}

main();
