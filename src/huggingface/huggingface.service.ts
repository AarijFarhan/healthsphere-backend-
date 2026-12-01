import { Injectable, Logger } from '@nestjs/common';
import { checkInteractions } from '../medications/interactions';

const NER_URL = 'https://router.huggingface.co/hf-inference/models/d4data/biomedical-ner-all';
const TIMEOUT_MS = 12000;
/** The model reads at most 512 tokens, so longer text is sent in pieces */
const CHUNK_CHARS = 1200;
const MIN_SCORE = 0.5;
const TAG_LABELS = ['Medication', 'Disease_disorder', 'Sign_symptom'];

export interface MedicalEntity {
  text: string;
  label: string;
  confidence: number;
}

interface NerToken {
  entity_group: string;
  score: number;
  word: string;
  start?: number;
  end?: number;
}

@Injectable()
export class HuggingFaceService {
  private readonly logger = new Logger(HuggingFaceService.name);
  private readonly apiToken = process.env.HF_API_TOKEN || '';

  isEnabled(): boolean {
    return this.apiToken !== '';
  }

  /** Finds medical terms. When the model cannot be used, says so instead of guessing */
  async analyzeMedicalText(text: string): Promise<{ entities: MedicalEntity[]; summary: string; available: boolean }> {
    const entities = await this.findEntities(text);
    if (!entities) {
      return { entities: [], summary: 'Medical text analysis is currently unavailable.', available: false };
    }
    const labels = [...new Set(entities.map((e) => e.label))];
    return {
      entities,
      summary: `The model found ${entities.length} medical terms. Types: ${labels.join(', ') || 'none'}. It can miss or mislabel terms.`,
      available: true,
    };
  }

  /** Medication, disease and symptom names for document tags; empty when unavailable */
  async extractEntityTags(text: string): Promise<string[]> {
    const names = ((await this.findEntities(text)) ?? [])
      .filter((e) => TAG_LABELS.includes(e.label))
      .map((e) => e.text.toLowerCase().trim())
      .filter((name) => name.length >= 3 && name.length <= 40);
    return [...new Set(names)].slice(0, 10);
  }

  async assessMedicationSafety(medications: string[]) {
    // A curated list, not a model
    return checkInteractions(medications);
  }

  /** null means the analysis could not be done */
  private async findEntities(text: string): Promise<MedicalEntity[] | null> {
    if (!this.isEnabled() || !text.trim()) return null;
    try {
      // One time limit for all the pieces together
      const signal = AbortSignal.timeout(TIMEOUT_MS);
      const results = await Promise.all(this.split(text).map((chunk) => this.requestEntities(chunk, signal)));
      return results.flat();
    } catch (err) {
      this.logger.warn(`Hugging Face request failed: ${this.describeError(err)}`);
      return null;
    }
  }

  private async requestEntities(chunk: string, signal: AbortSignal): Promise<MedicalEntity[]> {
    const response = await fetch(NER_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ inputs: chunk, parameters: { aggregation_strategy: 'first' } }),
      signal,
    });
    // An error body is never read as a result
    if (!response.ok) throw new HfHttpError(response.status);

    const data: unknown = await response.json();
    const isToken = (t: any) => typeof t?.entity_group === 'string' && typeof t?.score === 'number' && typeof t?.word === 'string';
    if (!Array.isArray(data) || !data.every(isToken)) throw new Error('UnexpectedResponse');

    return (data as NerToken[])
      .filter((t) => t.score >= MIN_SCORE)
      .map((t) => ({
        // Offsets keep the original spelling; "word" is lower-cased by this model
        text: (typeof t.start === 'number' && typeof t.end === 'number' ? chunk.slice(t.start, t.end) : t.word).trim(),
        label: t.entity_group,
        confidence: t.score,
      }))
      .filter((e) => e.text && !e.text.startsWith('##'));
  }

  private split(text: string): string[] {
    const chunks: string[] = [];
    let rest = text.trim();
    while (rest.length > CHUNK_CHARS) {
      const space = rest.lastIndexOf(' ', CHUNK_CHARS);
      const cut = space > 0 ? space : CHUNK_CHARS;
      chunks.push(rest.slice(0, cut));
      rest = rest.slice(cut).trim();
    }
    return rest ? [...chunks, rest] : chunks;
  }

  /** Status or error type only: never the text that was sent */
  private describeError(err: unknown): string {
    if (err instanceof HfHttpError) {
      const meaning: Record<number, string> = {
        401: 'token rejected',
        402: 'credits used up',
        403: 'token lacks permission',
        429: 'rate limit reached',
        503: 'model loading or service unavailable',
      };
      return `HTTP ${err.status} ${meaning[err.status] ?? ''}`.trim();
    }
    const error = err as Error & { cause?: { code?: string } };
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return 'timed out';
    if (error?.message === 'UnexpectedResponse') return 'unexpected response format';
    return `${error?.name || 'Error'}${error?.cause?.code ? ` (${error.cause.code})` : ''}`;
  }
}

class HfHttpError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}
