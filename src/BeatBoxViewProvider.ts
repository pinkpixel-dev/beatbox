import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';

export class BeatBoxViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'beatbox.sidebar';
  public static readonly explorerViewType = 'beatbox.explorer';

  public constructor(private readonly context: vscode.ExtensionContext) {}

  public resolveWebviewView(webviewView: vscode.WebviewView): void {
    const webview = webviewView.webview;
    const extensionUri = this.context.extensionUri;
    const distPath = vscode.Uri.joinPath(extensionUri, 'webview-ui', 'dist');

    webview.options = {
      enableScripts: true,
      localResourceRoots: [
        distPath,
        vscode.Uri.joinPath(extensionUri, 'media')
      ]
    };

    webview.html = this.getHtml(webview, distPath);
  }

  private getHtml(webview: vscode.Webview, distPath: vscode.Uri): string {
    const diskDistPath = distPath.fsPath;
    const assetDir = path.join(diskDistPath, 'assets');
    const assetFiles = fs.existsSync(assetDir) ? fs.readdirSync(assetDir) : [];

    const scriptFile = assetFiles.find((file) => file.startsWith('index-') && file.endsWith('.js'));
    const styleFile = assetFiles.find((file) => file.startsWith('index-') && file.endsWith('.css'));

    if (!scriptFile || !styleFile) {
      return this.getMissingBuildHtml(webview);
    }

    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(distPath, 'assets', scriptFile));
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(distPath, 'assets', styleFile));
    const nonce = createNonce();

    return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'none'; img-src ${webview.cspSource} data: blob:; media-src ${webview.cspSource} blob:; font-src ${webview.cspSource}; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';"
    />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>BeatBox</title>
    <link rel="stylesheet" href="${styleUri}" />
  </head>
  <body>
    <div id="root"></div>
    <script nonce="${nonce}">
      window.__BEATBOX_WEBVIEW__ = {
        cspSource: ${JSON.stringify(webview.cspSource)}
      };
    </script>
    <script type="module" nonce="${nonce}" src="${scriptUri}"></script>
  </body>
</html>`;
  }

  private getMissingBuildHtml(webview: vscode.Webview): string {
    const nonce = createNonce();

    return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';"
    />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>BeatBox</title>
    <style>
      body {
        margin: 0;
        display: grid;
        min-height: 100vh;
        place-items: center;
        background: #09090f;
        color: #fdf2f8;
        font-family: ui-sans-serif, system-ui, sans-serif;
      }

      main {
        max-width: 420px;
        padding: 24px;
        border: 1px solid rgba(236, 72, 153, 0.2);
        border-radius: 20px;
        background: linear-gradient(180deg, rgba(236, 72, 153, 0.08), rgba(139, 92, 246, 0.08));
      }

      h1 {
        margin: 0 0 12px;
        font-size: 20px;
      }

      p {
        margin: 0;
        line-height: 1.5;
      }

      code {
        color: #f9a8d4;
      }
    </style>
  </head>
  <body>
    <main>
      <h1>BeatBox needs a webview build</h1>
      <p>Run <code>npm install</code> and then <code>npm run build</code> from the project root to generate the bundled UI.</p>
    </main>
  </body>
</html>`;
  }
}

function createNonce(): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let value = '';

  for (let index = 0; index < 32; index += 1) {
    value += alphabet[Math.floor(Math.random() * alphabet.length)];
  }

  return value;
}
