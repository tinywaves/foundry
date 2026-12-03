export const loadCodeEditor = () => import('./code-editor');

export function preloadCodeEditor(): void {
  void loadCodeEditor();
}
