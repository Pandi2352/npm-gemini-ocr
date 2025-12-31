import { processOCR } from '@pandi2352/gemini-ocr';
import dotenv from 'dotenv';
import path from 'path';

// Load .env from parent directory
dotenv.config({ path: path.resolve(__dirname, '.env') });

const API_KEY = process.env.GEMINI_API_KEY;

if (!API_KEY) {
    console.error('❌ Error: GEMINI_API_KEY not found in environment.');
    console.error('   Please ensure d:/AI - kit/npm/npm-ocr/.env exists and contains GEMINI_API_KEY.');
    process.exit(1);
}

async function basicUsage() {
    console.log('--- 1. Basic Text Extraction ---');

    // Simple PDF Text Extraction
    const results = await processOCR({
        input: ['https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf'],
        apiKey: API_KEY as string,
        model: 'gemini-2.5-flash',

    });

    const doc = results[0];
    console.log(results);
    if (doc.status === 'success') {
        console.log('✅ Extraction Complete');
        console.log('📄 Text Preview:\n', doc.extractedText.substring(0, 200));
    } else {
        console.error('❌ Error:', doc.error);
    }
}

basicUsage();
