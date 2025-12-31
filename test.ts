import { processOCR } from './src/index'; // Importing logic locally
import dotenv from 'dotenv';

// 1. Load your API key
dotenv.config();
const API_KEY = process.env.GEMINI_API_KEY;

if (!API_KEY) {
    console.log('\x1b[31m%s\x1b[0m', '❌ ERROR: GEMINI_API_KEY is missing.');
    console.log('Please create a .env file with GEMINI_API_KEY=...');
    process.exit(1);
}

// 2. Sample File URLs (Using public samples)
const INVOICE_URL = 'https://raw.githubusercontent.com/mindee/doctr/main/docs/images/receipt.jpg';
const PDF_URL = 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf';

async function runDemo() {
    console.log('\x1b[36m%s\x1b[0m', '\n🚀 Starting Gemini OCR Package Test...\n');

    // --- Scenario 1: Basic Batch Processing ---
    console.log('\x1b[33m%s\x1b[0m', '1️⃣  Testing Batch Processing (Image + PDF)...');

    try {
        const results = await processOCR({
            input: [INVOICE_URL, PDF_URL],
            apiKey: API_KEY as string,
            model: 'gemini-1.5-flash',
            summarize: true // Request basic metadata
        });

        results.forEach((res, i) => {
            if (res.status === 'success') {
                console.log(`\n   ✅ File ${i + 1}: Success (${res.timings.durationMs}ms)`);
                console.log(`      Title: ${res.metadata.title || 'N/A'}`);
                console.log(`      Summary: ${res.summary}`);
                console.log(`      Confidence: ${res.confidence || 'N/A'}`);
            } else {
                console.log(`\n   ❌ File ${i + 1}: Failed - ${res.error}`);
            }
        });

    } catch (err) {
        console.error('Batch Test Failed:', err);
    }

    // --- Scenario 2: Advanced Features (Mindmap & Entities) ---
    console.log('\x1b[33m%s\x1b[0m', '\n2️⃣  Testing Advanced Intelligence (Mindmap & Entities)...');

    try {
        const [advancedResult] = await processOCR({
            input: [INVOICE_URL],
            apiKey: API_KEY as string,

            mindmap: true,        // Generate Mermaid Mindmap
            extractEntities: true, // Extract JSON
            entitySchema: ['Merchant', 'Total Price', 'Date', 'Tax Amount']
        });

        if (advancedResult.status === 'success') {
            console.log('\n   🧠 Mindmap Code Generated:');
            console.log('   ------------------------');
            console.log(advancedResult.mindmap?.substring(0, 150) + '...\n   (truncated)\n');

            console.log('   🏷️  Extracted Entities:');
            console.log(JSON.stringify(advancedResult.entityResult, null, 2));

        } else {
            console.log('   ❌ Advanced Test Failed:', advancedResult.error);
        }

    } catch (err) {
        console.error('Advanced Test Failed:', err);
    }

    console.log('\x1b[32m%s\x1b[0m', '\n🎉 All Tests Completed.');
}

runDemo();
