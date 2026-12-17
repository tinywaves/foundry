import { DataExportService } from '../features/data-export/service';
import { DataImportService } from '../features/data-import/service';
import { AgentsService } from '../features/agents/service';
import { InstructionsService } from '../features/instructions/service';
import { SkillsService } from '../features/skills/service';
import { FoundryEventHub } from '../events/hub';
import type { FoundryStorage } from '../storage/index';
import type { ApiAppOptions } from './api';
import { FilePickerService } from '../features/file-picker/service';
import { OpenPathService } from '../features/open-path/service';

export interface FoundryFeatureServices {
  agentsService: AgentsService;
  dataExportService: DataExportService;
  dataImportService: DataImportService;
  instructionsService: InstructionsService;
  skillsService: SkillsService;
  filePickerService: FilePickerService;
  openPathService: OpenPathService;
}

export interface ServerRuntime {
  apiOptions: ApiAppOptions;
  services: FoundryFeatureServices;
}

export function createServerRuntime(storage: FoundryStorage): ServerRuntime {
  const eventHub = new FoundryEventHub();
  const dataExportService = new DataExportService(storage);
  const dataImportService = new DataImportService(storage);
  const instructionsService = new InstructionsService(storage);
  const agentsService = new AgentsService(storage, instructionsService);
  const skillsService = new SkillsService(storage);
  const filePickerService = new FilePickerService();
  const openPathService = new OpenPathService();
  const services: FoundryFeatureServices = {
    agentsService,
    dataExportService,
    dataImportService,
    instructionsService,
    skillsService,
    filePickerService,
    openPathService,
  };
  return {
    services,
    apiOptions: {
      agentsService,
      dataExportService,
      dataImportService,
      instructionsService,
      skillsService,
      filePickerService,
      openPathService,
      eventHub,
    },
  };
}
