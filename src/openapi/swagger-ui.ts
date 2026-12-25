import { dirname, join } from "node:path";

function getSwaggerUiPackageDir(): string {
  return dirname(require.resolve("@fastify/swagger-ui/package.json"));
}

export function getSwaggerUiStaticDir(): string {
  return join(getSwaggerUiPackageDir(), "static");
}

export function buildSwaggerUiHtml(title = "Upload Service API Docs"): string {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <link rel="stylesheet" type="text/css" href="/docs/static/swagger-ui.css" />
    <link rel="stylesheet" type="text/css" href="/docs/static/index.css" />
    <link rel="icon" type="image/png" href="/docs/static/favicon-32x32.png" sizes="32x32" />
    <link rel="icon" type="image/png" href="/docs/static/favicon-16x16.png" sizes="16x16" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="/docs/static/swagger-ui-bundle.js" charset="UTF-8"></script>
    <script src="/docs/static/swagger-ui-standalone-preset.js" charset="UTF-8"></script>
    <script src="/docs/static/swagger-initializer.js" charset="UTF-8"></script>
  </body>
</html>
`;
}

export function buildSwaggerUiInitializer(uiConfig: Record<string, unknown>): string {
  return `window.onload = function () {
  const ui = SwaggerUIBundle(Object.assign({
    dom_id: '#swagger-ui',
    presets: [
      SwaggerUIBundle.presets.apis,
      SwaggerUIStandalonePreset
    ],
    plugins: [
      SwaggerUIBundle.plugins.DownloadUrl
    ],
    layout: 'StandaloneLayout',
    url: '/openapi.json',
    oauth2RedirectUrl: '/docs/static/oauth2-redirect.html'
  }, ${JSON.stringify(uiConfig, null, 2)}));

  window.ui = ui;
};
`;
}
