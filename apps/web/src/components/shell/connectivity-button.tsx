import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { client } from '../../app/client';
import { useState } from 'react';

export function ConnectivityButton() {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  async function check() {
    setPending(true);
    try {
      await client.ping();
      toast({ body: 'Connected to Foundry', uniqueID: 'connectivity' });
    } catch {
      toast({ body: 'Could not connect to Foundry', type: 'error', uniqueID: 'connectivity' });
    } finally {
      setPending(false);
    }
  }
  return (
    <Button
      label="Test connection"
      isLoading={pending}
      isDisabled={pending}
      onClick={check}
    />
  );
}
