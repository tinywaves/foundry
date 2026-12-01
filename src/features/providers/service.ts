import type { FoundryStorage } from '../../storage/index';
import type {
  ProviderConnection,
  ProviderInput,
  ProviderStatus,
  ProviderSummary,
  RemoteModel,
} from './contracts';
import {
  fetchProviderModels,
} from './models';
import {
  ProviderNotFoundError,
  ProviderRepository,
} from './repository';

export class ProviderService {
  private readonly repository: ProviderRepository;

  constructor(
    storage: FoundryStorage,
  ) {
    this.repository = new ProviderRepository(storage);
  }

  list(): ProviderSummary[] {
    return this.repository.list();
  }

  get(id: string): ProviderSummary | null {
    return this.repository.get(id);
  }

  fetchModels(id: string): Promise<RemoteModel[]> {
    const connection = this.repository.getConnection(id);
    if (!connection) {
      throw new ProviderNotFoundError();
    }

    return fetchProviderModels(connection);
  }

  fetchModelsForConnection(connection: ProviderConnection): Promise<RemoteModel[]> {
    return fetchProviderModels(connection);
  }

  save(input: ProviderInput, id?: string): ProviderSummary {
    return this.repository.save(input, id);
  }

  setStatus(id: string, status: ProviderStatus): ProviderSummary {
    return this.repository.setStatus(id, status);
  }
}
