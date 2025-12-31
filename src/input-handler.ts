import fs from 'fs/promises';
import axios from 'axios';
import { fromBuffer } from 'file-type';
import mime from 'mime-types';
import { OCRObjectInput, NormalizedFile } from './types';
import { Logger } from './utils';
import path from 'path';

export class InputHandler {
    constructor(private logger: Logger) { }

    async processInput(input: OCRObjectInput): Promise<NormalizedFile> {
        this.logger.log(`Processing input type: ${input.type}`);
        let buffer: Buffer;
        let originalPath: string | undefined;

        switch (input.type) {
            case 'path':
                if (typeof input.value !== 'string') {
                    throw new Error('Input value for "path" must be a string.');
                }
                originalPath = path.resolve(input.value);
                this.logger.log(`Reading file from path: ${originalPath}`);
                buffer = await fs.readFile(originalPath);
                break;

            case 'url':
                if (typeof input.value !== 'string') {
                    throw new Error('Input value for "url" must be a string.');
                }
                this.logger.log(`Fetching from URL: ${input.value}`);
                const response = await axios.get(input.value, { responseType: 'arraybuffer' });
                buffer = Buffer.from(response.data);
                break;

            case 'base64':
                if (typeof input.value !== 'string') {
                    throw new Error('Input value for "base64" must be a string.');
                }
                this.logger.log('Decoding Base64 content');
                const base64Data = input.value.replace(/^data:.*?;base64,/, '');
                buffer = Buffer.from(base64Data, 'base64');
                break;

            case 'buffer':
                if (!Buffer.isBuffer(input.value)) {
                    throw new Error('Input value for "buffer" must be a Buffer.');
                }
                this.logger.log('Using provided Buffer');
                buffer = input.value;
                break;

            default:
                throw new Error(`Unsupported input type: ${input.type}`);
        }

        const typeInfo = await fromBuffer(buffer);
        let mimeType: string | undefined = typeInfo?.mime;
        let extension: string | undefined = typeInfo?.ext;

        // Fallback if file-type cannot detect
        if (!mimeType) {
            if (input.type === 'path') {
                const lookup = mime.lookup(input.value as string);
                if (lookup) {
                    mimeType = lookup;
                    extension = mime.extension(lookup) || undefined;
                }
            }
            if (!mimeType && input.type === 'url') {
                const lookup = mime.lookup(input.value as string);
                if (lookup) {
                    mimeType = lookup;
                    extension = mime.extension(lookup) || undefined;
                }
            }

            if (!mimeType) {
                mimeType = 'application/octet-stream';
                extension = 'bin';
            }
        }

        this.logger.log(`Detected MIME type: ${mimeType}, Extension: ${extension}`);

        return {
            data: buffer,
            mimeType: mimeType,
            extension,
            originalPath
        };
    }
}
