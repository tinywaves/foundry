export const port = { type: 'string', description: 'Local Foundry server port' } as const;
export const common = { port, json: { type: 'boolean', description: 'Print JSON' } } as const;
export const key = { type: 'positional', description: 'module.panel.card.row' } as const;
