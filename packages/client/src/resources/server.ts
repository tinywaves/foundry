import { serverInfoResponse, serverLogsResponse, serverPath } from '@foundry/contracts';
import type { Transport } from '../transport';

export function serverClient(request: Transport) {
  return {
    async info() {
      return serverInfoResponse.parse(await request(`${serverPath}/info`));
    },
    async logs() {
      return serverLogsResponse.parse(await request(`${serverPath}/logs`));
    },
  };
}
