import { PDFDocument } from 'pdf-lib';
import {
    OCRObjectInput,
    OCRSource,
    OCROptions,
    OCRResult,
    DocumentMetadata
} from './types';
import { InputHandler } from './input-handler';
import { GeminiClient } from './llm';
import { extractTextFromDocx } from './converters';
import {
    PDF_EXTRACTION_PROMPT,
    IMAGE_CONTEXT_PROMPT,
    AUDIO_CONTEXT_PROMPT,
    VIDEO_CONTEXT_PROMPT,
    META_JSON_PROMPT,
    ENRICHMENT_PROMPT,
    generateEntityPrompt,
    AUTO_ENTITY_EXTRACTION_PROMPT
} from './prompts';
import { Logger, generateRequestId, calculateDuration } from './utils';

export * from './types';

// Helper to normalize input
function normalizeSource(source: OCRSource): OCRObjectInput {
    if (Buffer.isBuffer(source)) {
        return { type: 'buffer', value: source };
    }
    if (typeof source === 'string') {
        const trimmed = source.trim();
        if (trimmed.startsWith('http') || trimmed.startsWith('https')) {
            return { type: 'url', value: trimmed };
        }
        if (trimmed.startsWith('data:')) {
            return { type: 'base64', value: trimmed };
        }
        return { type: 'path', value: trimmed };
    }
    return source;
}

export async function processOCR(
    options: OCROptions & { input: OCRSource[] }
): Promise<OCRResult[]> {
    const inputs = options.input;
    const normalizedInputs = inputs.map(normalizeSource);

    // Run sequentially or strictly limited parallel could be better for API limits,
    // but Promise.all is standard for "batch".
    const results = await Promise.all(normalizedInputs.map(input => processSingleFile(input, options)));

    return results;
}

async function processSingleFile(input: OCRObjectInput, options: OCROptions): Promise<OCRResult> {
    const startTime = new Date();
    const logger = new Logger();
    const requestId = generateRequestId();

    logger.log(`INIT: Processing file. RequestId: ${requestId}`);
    if (options.onProgress) options.onProgress('init', 'Initializing processing...');

    try {
        if (!options.apiKey) throw new Error('Gemini API key is required.');
        const gemini = new GeminiClient(options.apiKey, logger);
        const modelName = options.model || 'gemini-2.5-flash';

        // Input Processing
        const inputHandler = new InputHandler(logger);
        const normalized = await inputHandler.processInput(input as any);
        const mimeType = normalized.mimeType;

        if (options.onProgress) options.onProgress('upload', 'Processing input file...');
        // Strategy
        let strategy = 'MEDIA';
        if (mimeType === 'text/plain' || mimeType === 'text/csv' || normalized.extension === 'txt' || normalized.extension === 'csv') {
            strategy = 'TEXT';
        } else if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || normalized.extension === 'docx') {
            strategy = 'DOCX';
        }

        // Prompt Construction
        let basePrompt = PDF_EXTRACTION_PROMPT;
        if (mimeType.startsWith('image/')) basePrompt = IMAGE_CONTEXT_PROMPT;
        else if (mimeType.startsWith('audio/')) basePrompt = AUDIO_CONTEXT_PROMPT;
        else if (mimeType.startsWith('video/')) basePrompt = VIDEO_CONTEXT_PROMPT;

        let finalPrompt = basePrompt;
        if (options.summarize) {
            finalPrompt += `\n\n${META_JSON_PROMPT}`;
        }

        // Execution
        let analysisText = '';
        let extractedTextDocx = '';
        let fileUri: string | undefined;

        if (options.onProgress) options.onProgress('generate_text', 'Generating analysis...');
        if (strategy === 'TEXT') {
            const content = normalized.data.toString('utf-8');
            finalPrompt += `\n\nDOCUMENT CONTENT:\n${content}`;
            analysisText = await gemini.generateContent(modelName, finalPrompt);
        } else if (strategy === 'DOCX') {
            extractedTextDocx = await extractTextFromDocx(normalized.data);
            finalPrompt += `\n\nDOCUMENT CONTENT:\n${extractedTextDocx}`;
            analysisText = await gemini.generateContent(modelName, finalPrompt);
        } else {
            if (normalized.originalPath) {
                fileUri = await gemini.uploadFile(normalized.originalPath, mimeType);
            } else {
                fileUri = await gemini.uploadBuffer(normalized.data, mimeType, normalized.extension);
            }
            analysisText = await gemini.generateContent(modelName, finalPrompt, { mimeType, fileUri });
        }

        // Parse Metadata
        let metaJson: DocumentMetadata = {};
        let mainAnalysis = analysisText;

        if (options.summarize) {
            // Try strict block first
            const jsonMatch = analysisText.match(/```json\n([\s\S]*?)\n```/);
            if (jsonMatch && jsonMatch[1]) {
                try {
                    metaJson = JSON.parse(jsonMatch[1]);
                    mainAnalysis = analysisText.replace(/```json\n[\s\S]*?\n```/, '').trim();
                } catch (e) { logger.log('Failed to parse summary JSON block'); }
            } else {
                // Fallback: look for last JSON object if no block
                try {
                    const lastBrace = analysisText.lastIndexOf('}');
                    const firstBrace = analysisText.lastIndexOf('{'); // Risky if multiple
                    if (lastBrace > firstBrace && firstBrace !== -1) {
                        const potentialJson = analysisText.substring(firstBrace, lastBrace + 1);
                        // Minimal check if it looks like metadata
                        if (potentialJson.includes('"title"')) {
                            metaJson = JSON.parse(potentialJson);
                            mainAnalysis = analysisText.substring(0, firstBrace).trim();
                        }
                    }
                } catch (e) { }
            }
        }

        // Parallel Processing for Advanced Features
        // Optimization Note: Future version can combine these into a single "Mega-Prompt" to reduce HTTP round-trips.
        if (options.onProgress && (options.mindmap || options.extractEntities)) {
            options.onProgress('enrich', 'Generating mindmap/entities...');
        }
        const tasks: Promise<void>[] = [];
        let mindmap: string | null = null;
        let entityResult: any = null;

        if (options.mindmap) {
            const enrichPrompt = `${ENRICHMENT_PROMPT}\n\nCONTEXT:\n${mainAnalysis}`;
            tasks.push((async () => {
                try {
                    const enrichRes = await gemini.generateContent(modelName, enrichPrompt);
                    const jsonPart = enrichRes.match(/\{[\s\S]*\}/);
                    const mermaidPart = enrichRes.match(/```mermaid\n([\s\S]*?)\n```/);

                    if (jsonPart) {
                        const parsed = JSON.parse(jsonPart[0]);
                        mindmap = parsed.mermaid || null;
                    } else if (mermaidPart) {
                        mindmap = mermaidPart[1];
                    } else {
                        mindmap = enrichRes.replace(/```/g, '');
                    }
                } catch (e) { logger.log(`Mindmap failed: ${e}`); }
            })());
        }

        if (options.extractEntities) {
            let entityPromptStr = options.entitySchema
                ? generateEntityPrompt(options.entitySchema)
                : AUTO_ENTITY_EXTRACTION_PROMPT;
            tasks.push((async () => {
                try {
                    const context = strategy === 'DOCX' ? extractedTextDocx : mainAnalysis;
                    const finalEntityPrompt = `${entityPromptStr}\n\nDATA CONTEXT:\n${context}`;
                    const res = await gemini.generateContent(modelName, finalEntityPrompt);
                    const json = res.match(/\{[\s\S]*\}/);
                    if (json) {
                        entityResult = JSON.parse(json[0]);
                    }
                } catch (e) { logger.log(`Entity extraction failed: ${e}`); }
            })());
        }

        // Wait for all parallel tasks to complete
        await Promise.all(tasks);

        // Page Count
        let pageCount = 1;
        if (mimeType === 'application/pdf') {
            try {
                const pdfDoc = await PDFDocument.load(normalized.data);
                pageCount = pdfDoc.getPageCount();
            } catch (e) { }
        }

        const endTime = new Date();
        if (options.onProgress) options.onProgress('complete', 'Processing complete.');

        // Success Result
        return {
            status: 'success',
            error: null,
            extractedText: strategy === 'DOCX' ? extractedTextDocx : mainAnalysis,
            summary: metaJson.description || null,
            metadata: metaJson,
            mindmap,
            entityResult,
            pageCount,
            language: 'en',
            documentType: mimeType?.includes('pdf') ? 'pdf' : mimeType?.includes('image') ? 'image' : mimeType || 'unknown',
            confidence: null,
            timings: {
                startTime: startTime.toISOString(),
                endTime: endTime.toISOString(),
                durationMs: calculateDuration(startTime, endTime)
            },
            logs: {
                events: logger.getEvents(),
                geminiModel: modelName,
                requestId
            },
            raw: options.includeRaw ? analysisText : null
        };

    } catch (error: any) {
        const endTime = new Date();
        let errorMessage = error.message || 'Unknown error';
        try {
            // Try to make the error message cleaner or parse if it looks like JSON
            if (errorMessage.startsWith('[') || errorMessage.startsWith('{')) {
                const parsed = JSON.parse(errorMessage);
                errorMessage = parsed;
            }
        } catch (e) { }

        // Error Result (Structured)
        return {
            status: 'error',
            error: errorMessage,
            extractedText: '',
            summary: null,
            mindmap: null,
            entityResult: null,
            metadata: {},
            language: null,
            documentType: null,
            pageCount: 0,
            confidence: null,
            timings: {
                startTime: startTime.toISOString(),
                endTime: endTime.toISOString(),
                durationMs: calculateDuration(startTime, endTime)
            },
            logs: {
                events: logger.getEvents(),
                geminiModel: options.model || 'unknown',
                requestId
            },
            raw: null
        };
    }
}
