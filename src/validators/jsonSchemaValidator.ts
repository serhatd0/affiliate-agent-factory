import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Ajv } from "ajv";
import type { ValidateFunction } from "ajv";

const ajv = new Ajv({ allErrors: true });

const SCHEMA_FILES: Record<string, string> = {
  product_grounding: "product-grounding-output.json",
  review: "review-output.json",
  publishing_package: "publisher-output.json",
};

let cachedValidators: Record<string, ValidateFunction> = {};

async function loadValidator(stepId: string, schemasDir: string): Promise<ValidateFunction | null> {
  const schemaFile = SCHEMA_FILES[stepId];
  if (!schemaFile) return null;

  if (cachedValidators[stepId]) return cachedValidators[stepId];

  try {
    const schemaPath = join(schemasDir, schemaFile);
    const schemaRaw = await readFile(schemaPath, "utf-8");
    const schema = JSON.parse(schemaRaw);
    const validate = ajv.compile(schema);
    cachedValidators[stepId] = validate;
    return validate;
  } catch {
    return null;
  }
}

export interface JsonSchemaValidationResult {
  valid: boolean;
  errors?: string[];
}

export async function validateWithJsonSchema(
  stepId: string,
  data: unknown,
  schemasDir: string
): Promise<JsonSchemaValidationResult> {
  const validate = await loadValidator(stepId, schemasDir);
  if (!validate) {
    return { valid: true };
  }

  const valid = validate(data);
  if (valid) return { valid: true };

  const errors = (validate.errors ?? []).map(
    (e) => `${e.instancePath || "/"} ${e.message ?? "invalid"}`
  );
  return { valid: false, errors };
}
