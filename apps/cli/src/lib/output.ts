import process from 'node:process';
import { ApiError } from '@foundry/client';

export function output(data: unknown, json: boolean | undefined, text: string) {
  console.log(json ? JSON.stringify({ data }) : text);
}
export function failure(error: unknown, json: boolean | undefined, code: string) {
  const details = {
    code: error instanceof ApiError ? error.code : code,
    message: error instanceof Error ? error.message : String(error),
  };
  if (json) {
    console.log(JSON.stringify({ error: details }));
  } else {
    console.error(`${details.code}: ${details.message}`);
  }
  process.exitCode = 1;
}
