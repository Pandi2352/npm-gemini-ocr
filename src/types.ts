export type InputType = 'url' | 'base64' | 'buffer' | 'path';

export interface OCRObjectInput {
    type: InputType;
    value: string | Buffer;
}

export type OCRSource = string | Buffer | OCRObjectInput;

export interface OCROptions {
    model?: string;
    apiKey: string;
    includeRaw?: boolean;

    summarize?: boolean;
    mindmap?: boolean;
    extractEntities?: boolean;

    pageLimit?: number;
    entitySchema?: string[] | any;

    classify?: boolean;
    onProgress?: (stage: string, message: string) => void;
}

export interface OCRTimings {
    startTime: string;
    endTime: string;
    durationMs: number;
}

export interface OCRLogs {
    events: string[];
    geminiModel: string;
    requestId: string | null;
}

export interface DocumentMetadata {
    title?: string;
    description?: string;
    thumbnail?: string;
    [key: string]: any;
}

export interface OCRResult {
    // Status
    status: 'success' | 'error';
    error: string | any | null;

    // Content (Always present, empty or null if not applicable)
    extractedText: string;
    summary: string | null;
    mindmap: string | null;
    entityResult: any | null;

    // Metadata
    metadata: DocumentMetadata; // Returns empty object {} if no metadata

    // File Info
    language: string | null;
    documentType: string | null;
    pageCount: number;
    confidence: number | null;

    // Diagnostics
    timings: OCRTimings;
    logs: OCRLogs;
    raw: any | null;
}

// Internal
export interface NormalizedFile {
    mimeType: string;
    data: Buffer;
    extension?: string;
    originalPath?: string;
}
