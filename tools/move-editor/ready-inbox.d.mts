import type { IncomingMessage, ServerResponse } from 'node:http';
export declare function readyInboxRoot(): string;
export declare function readyInbox(
  request: IncomingMessage,
  response: ServerResponse,
  url: string,
  root?: string
): Promise<boolean>;
