import { processOCR } from '@pandi2352/gemini-ocr';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '.env') });

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
    console.error('❌ Error: GEMINI_API_KEY missing.');
    process.exit(1);
}

async function batchProcessing() {
    console.log('--- 2. Batch Processing ---');

    const results = await processOCR({
        input: [
            'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0b/ReceiptSwiss.jpg/800px-ReceiptSwiss.jpg',
            'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf'
        ],
        apiKey: API_KEY as string,
        summarize: true,
        model: 'gemini-2.5-flash',
    });

    results.forEach((doc, i) => {
        console.log(results);
        if (doc.status === 'success') {
            console.log(`\n✅ File ${i + 1} Processed (${doc.timings.durationMs}ms)`);
            console.log(`   Title: ${doc.metadata?.title}`);
            console.log(`   Summary: ${doc.summary}`);
        } else {
            console.error(`\n❌ File ${i + 1} Failed:`, doc.error);
        }
    });
}

batchProcessing();
