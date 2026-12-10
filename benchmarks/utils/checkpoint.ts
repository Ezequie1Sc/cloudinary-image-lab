/**
 * Incremental JSONL checkpointing and resumable observation store for benchmarks.
 * Prevents data loss on browser interruption and guarantees duplicate-free resumption.
 *
 * Author & Maintainer: Orlando Ezequiel Salazar Cruz (Ezequie1Sc)
 */

import fs from 'node:fs';
import path from 'node:path';
import type { BenchmarkObservation } from './stats';

export interface CheckpointRecord extends BenchmarkObservation {
  readonly observationId: string;
}

export function buildObservationId(
  browser: string,
  repetition: number,
  publicId: string,
  configId: string
): string {
  return `${browser}::rep-${repetition}::${publicId}::${configId}`;
}

export class IncrementalCheckpointStore {
  private readonly completed = new Map<string, CheckpointRecord>();

  constructor(private readonly filePath: string) {
    this.loadExisting();
  }

  private loadExisting(): void {
    if (!fs.existsSync(this.filePath)) {
      return;
    }
    const content = fs.readFileSync(this.filePath, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) {
        continue;
      }
      try {
        const record = JSON.parse(trimmed) as CheckpointRecord;
        if (record.observationId) {
          this.completed.set(record.observationId, record);
        }
      } catch {
        // Ignore truncated trailing line if a previous run crashed mid-write.
      }
    }
  }

  hasCompletedValid(observationId: string): boolean {
    const existing = this.completed.get(observationId);
    return existing !== undefined && existing.error === null;
  }

  getAll(): CheckpointRecord[] {
    return Array.from(this.completed.values());
  }

  append(record: CheckpointRecord): boolean {
    if (this.hasCompletedValid(record.observationId)) {
      return false;
    }

    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.appendFileSync(this.filePath, `${JSON.stringify(record)}\n`, 'utf8');
    this.completed.set(record.observationId, record);
    return true;
  }
}
