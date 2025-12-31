import { GoogleGenerativeAI, GenerativeModel, Part } from '@google/generative-ai';
import { GoogleAIFileManager } from '@google/generative-ai/server';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { v4 as uuidv4 } from 'uuid';
import { Logger } from './utils';

export class GeminiClient {
    private genAI: GoogleGenerativeAI;
    private fileManager: GoogleAIFileManager;
    private logger: Logger;

    constructor(apiKey: string, logger: Logger) {
        this.genAI = new GoogleGenerativeAI(apiKey);
        this.fileManager = new GoogleAIFileManager(apiKey);
        this.logger = logger;
    }

    getModel(modelName: string, mimeType: string = 'text/plain'): GenerativeModel {
        return this.genAI.getGenerativeModel({
            model: modelName,
            // generationConfig: { responseMimeType: mimeType } // Handle strictly in generate call if needed
        });
    }

    async uploadFile(filePath: string, mimeType: string): Promise<string> {
        this.logger.log(`Uploading file to Gemini: ${filePath} (${mimeType})`);
        try {
            const uploadResult = await this.fileManager.uploadFile(filePath, {
                mimeType,
                displayName: path.basename(filePath),
            });
            this.logger.log(`Upload successful. API Name: ${uploadResult.file.name}, URI: ${uploadResult.file.uri}`);
            return uploadResult.file.uri;
        } catch (error: any) {
            this.logger.log(`Upload failed: ${error.message}`);
            throw error;
        }
    }

    async uploadBuffer(buffer: Buffer, mimeType: string, extension: string = 'tmp'): Promise<string> {
        const tempDir = os.tmpdir();
        const tempFilePath = path.join(tempDir, `gemini-ocr-${uuidv4()}.${extension}`);

        try {
            this.logger.log(`Writing buffer to temp file: ${tempFilePath}`);
            await fs.promises.writeFile(tempFilePath, buffer);

            const uri = await this.uploadFile(tempFilePath, mimeType);

            // Cleanup temp file immediately after upload? 
            // Documentation says file must be uploaded. After upload we can delete local file.
            // But we should wait for processing? No, once uploaded to Gemini (File API), we can delete local.
            // BUT if the file is processing (video), it might take time to be 'ACTIVE'.
            // Upload returns immediately. State might be 'PROCESSING'.
            return uri;
        } finally {
            // Clean up temp file
            if (fs.existsSync(tempFilePath)) {
                try {
                    await fs.promises.unlink(tempFilePath);
                    this.logger.log(`Deleted temp file: ${tempFilePath}`);
                } catch (e) {
                    this.logger.log(`Failed to delete temp file: ${e}`);
                }
            }
        }
    }

    async generateContent(
        modelName: string,
        prompt: string,
        fileData?: { mimeType: string; fileUri: string } | { mimeType: string; inlineData: string }
    ): Promise<string> {
        const model = this.getModel(modelName);
        const parts: Part[] = [{ text: prompt }];

        if (fileData) {
            if ('fileUri' in fileData) {
                parts.push({
                    fileData: {
                        mimeType: fileData.mimeType,
                        fileUri: fileData.fileUri
                    }
                });
            } else if ('inlineData' in fileData) {
                parts.push({
                    inlineData: {
                        mimeType: fileData.mimeType,
                        data: fileData.inlineData
                    }
                });
            }
        }

        this.logger.log(`Generating content with model: ${modelName}`);
        try {
            const result = await model.generateContent(parts);
            const response = await result.response;
            return response.text();
        } catch (error: any) {
            this.logger.log(`Gemini generation error: ${error.message}`);
            throw error;
        }
    }
}
