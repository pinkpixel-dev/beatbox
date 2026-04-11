import * as vscode from 'vscode';
import { BeatBoxViewProvider } from './BeatBoxViewProvider';

export function activate(context: vscode.ExtensionContext): void {
  const sidebarProvider = new BeatBoxViewProvider(context);
  const explorerProvider = new BeatBoxViewProvider(context);

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(BeatBoxViewProvider.viewType, sidebarProvider, {
      webviewOptions: {
        retainContextWhenHidden: true
      }
    }),
    vscode.window.registerWebviewViewProvider(BeatBoxViewProvider.explorerViewType, explorerProvider, {
      webviewOptions: {
        retainContextWhenHidden: true
      }
    }),
    vscode.commands.registerCommand('beatbox.focus', async () => {
      await vscode.commands.executeCommand('workbench.view.extension.beatbox');
      await vscode.commands.executeCommand(`${BeatBoxViewProvider.viewType}.focus`);
    })
  );
}

export function deactivate(): void {
  // VS Code cleans up subscriptions for us.
}
