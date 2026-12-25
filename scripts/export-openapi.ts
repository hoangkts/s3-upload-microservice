import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { buildApp } from "../src/app";

async function main() {
  const app = await buildApp();

  try {
    await app.ready();

    const document = app.swagger();
    const outputDir = join(process.cwd(), "openapi");
    const outputFile = join(outputDir, "upload-service.openapi.json");

    await mkdir(outputDir, { recursive: true });
    await writeFile(outputFile, `${JSON.stringify(document, null, 2)}\n`, "utf8");

    console.log(`OpenAPI exported to ${outputFile}`);
  } finally {
    await app.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
