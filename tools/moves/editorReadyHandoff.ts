import type { Move } from '../../src/data/moveFile/move';

interface Receipt {
  id: string;
  receipt: string;
  created: boolean;
}
export type ReadyHandoff = { kind: 'manual' } | { kind: 'queued'; value: Receipt };
function isReceipt(value: unknown): value is Receipt {
  return (
    !!value &&
    typeof value === 'object' &&
    'id' in value &&
    typeof value.id === 'string' &&
    'receipt' in value &&
    typeof value.receipt === 'string' &&
    /^[a-f0-9]{64}$/.test(value.receipt) &&
    'created' in value &&
    typeof value.created === 'boolean'
  );
}
/** Only the local editor has a private queue, never the hosted page or a LAN host. */
export async function handoffReady(move: Move): Promise<ReadyHandoff> {
  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) ||
    !['http:', 'https:'].includes(location.protocol)
  )
    return { kind: 'manual' };
  const response = await fetch('/ready-moves/queue', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-suplex-editor': 'ready-move-v1' },
    body: JSON.stringify(move),
  });
  if (!response.ok) throw new Error('Local handoff failed (' + response.status + '). Export the Ready file or retry.');
  const receipt: unknown = await response.json();
  if (!isReceipt(receipt) || receipt.id !== move.id)
    throw new Error('No valid local handoff receipt. Export the Ready file or retry.');
  return { kind: 'queued', value: receipt };
}
