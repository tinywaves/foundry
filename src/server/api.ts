import { Hono } from 'hono';
import packageJson from '../../package.json' with { type: 'json' };
import { createAgentRoutes } from '../features/agents/routes';
import { AgentsService } from '../features/agents/service';
import { createInstructionRoutes } from '../features/instructions/routes';
import { InstructionsService } from '../features/instructions/service';
import type { FoundryEventHub } from '../events/hub';
import { PROVIDERS_CHANGED_EVENT } from '../features/providers/events';
import { createProviderRoutes } from '../features/providers/routes';
import { ProviderService } from '../features/providers/service';
import { SETTINGS_CHANGED_EVENT } from '../features/settings/events';
import { createSettingsRoutes } from '../features/settings/routes';
import { SettingsService } from '../features/settings/service';
import { BundledSkillCopyService } from '../features/settings/skill-copy-service';
import { createSkillRoutes } from '../features/skills/routes';
import { SkillsService } from '../features/skills/service';
import { createEventRoutes } from '../events/routes';
import type { FoundryStorage } from '../storage/index';
import { DataExportService } from '../features/data-export/service';
import { createDataExportRoutes } from '../features/data-export/routes';
import { DataImportService } from '../features/data-import/service';
import { createDataImportRoutes } from '../features/data-import/routes';
import { FilePickerService } from '../features/file-picker/service';
import { createFilePickerRoutes } from '../features/file-picker/routes';
import { createOpenPathRoutes } from '../features/open-path/routes';
import { OpenPathService } from '../features/open-path/service';

export interface ApiAppOptions {
  agentsService?: AgentsService;
  dataExportService?: DataExportService;
  dataImportService?: DataImportService;
  instructionsService?: InstructionsService;
  providerService?: ProviderService;
  settingsService?: SettingsService;
  settingsSkillCopyService?: BundledSkillCopyService;
  skillsService?: SkillsService;
  openPathService?: OpenPathService;
  eventHub?: FoundryEventHub;
  filePickerService?: FilePickerService;
}

export function isApiPath(path: string): boolean {
  return path === '/api' || path.startsWith('/api/');
}

export function createApiApp(storage: FoundryStorage, options: ApiAppOptions = {}): Hono {
  const app = new Hono();
  const providerService = options.providerService
    ?? new ProviderService(storage);
  const settingsService = options.settingsService
    ?? new SettingsService(storage);
  const settingsSkillCopyService = options.settingsSkillCopyService
    ?? new BundledSkillCopyService();
  const instructionsService = options.instructionsService
    ?? new InstructionsService(storage);
  const agentsService = options.agentsService
    ?? new AgentsService(storage, instructionsService);
  const skillsService = options.skillsService
    ?? new SkillsService(storage);
  const openPathService = options.openPathService
    ?? new OpenPathService(undefined, settingsService.read().configFolder);

  app.get('/api/health', (c) => c.json({
    status: 'ok',
    version: packageJson.version,
    storage: {
      format: 'json',
      formatVersion: storage.formatVersion,
    },
  }));

  if (options.eventHub) {
    app.route('/api/events', createEventRoutes(options.eventHub));
  }
  app.route('/api/file-picker', createFilePickerRoutes(options.filePickerService ?? new FilePickerService()));
  app.route('/api/open-path', createOpenPathRoutes(openPathService));
  app.route(
    '/api/data-import',
    createDataImportRoutes(options.dataImportService ?? new DataImportService(storage), () => {
      options.eventHub?.publish(SETTINGS_CHANGED_EVENT, { fields: ['theme', 'language', 'timeFormat', 'timezone'] });
    }),
  );
  app.route(
    '/api/data-export',
    createDataExportRoutes(options.dataExportService ?? new DataExportService(storage)),
  );
  app.route(
    '/api/agents',
    createAgentRoutes(agentsService, skillsService),
  );
  app.route(
    '/api/skills',
    createSkillRoutes(skillsService),
  );
  app.route(
    '/api/instructions',
    createInstructionRoutes(instructionsService),
  );
  app.route(
    '/api/providers',
    createProviderRoutes(providerService, () => {
      options.eventHub?.publish(PROVIDERS_CHANGED_EVENT, {});
    }),
  );
  app.route(
    '/api/settings',
    createSettingsRoutes(
      settingsService,
      (event) => {
        options.eventHub?.publish(SETTINGS_CHANGED_EVENT, event);
      },
      settingsSkillCopyService,
    ),
  );
  app.notFound((c) => {
    if (!isApiPath(c.req.path)) {
      return c.text('Not Found', 404);
    }

    return c.json(
      {
        error: {
          code: 'NOT_FOUND',
          message: 'API route not found',
        },
      },
      404,
    );
  });

  app.onError((error, c) => {
    console.error(error);
    return isApiPath(c.req.path)
      ? c.json(
          {
            error: {
              code: 'INTERNAL_SERVER_ERROR',
              message: 'Internal server error',
            },
          },
          500,
        )
      : c.text('Internal Server Error', 500);
  });

  return app;
}
