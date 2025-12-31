import { processOCR } from '@pandi2352/gemini-ocr';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '.env') });

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) { console.error('❌ KEY MISSING'); process.exit(1); }

async function advancedFeatures() {
    console.log('--- 3. Advanced Features (Mindmap & Entities) ---');

    const [result] = await processOCR({
        input: ['https://marketplace.canva.com/EAGEKSyM__M/1/0/1131w/canva-pink-and-teal-modern-minimalist-business-invoice-TwkyvoFwLqU.jpg'],
        apiKey: API_KEY as string,
        model: 'gemini-2.5-flash',

        // Enable Features
        mindmap: true,
        extractEntities: true,
        entitySchema: ["Merchant", "Total Amount", "Date"],

        // Optimization: Feedback
        onProgress: (stage, msg) => console.log(`🔄 [${stage}]: ${msg}`)
    });

    if (result.status === 'success') {
        console.log(result);
    } else {
        console.log(result);
    }
}

advancedFeatures();
