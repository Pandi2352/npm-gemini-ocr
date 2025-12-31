import { processOCR } from './src/index';
import dotenv from 'dotenv';

// Load environment variables (API Key)
dotenv.config();

const API_KEY = process.env.GEMINI_API_KEY;

if (!API_KEY) {
    console.error('❌ Error: GEMINI_API_KEY is missing in .env file or environment variables.');
    process.exit(1);
}

const runTests = async () => {
    console.log('🚀 Starting OCR Package Tests...\n');

    // Test Case 1: Simple OCR (URL)
    // Using a sample invoice image URL (Replace with a real one if this fails)
    const sampleInvoiceUrl = 'https://raw.githubusercontent.com/mindee/doctr/main/docs/images/receipt.jpg';
    // Use a reliable open source image for testing

    console.log('--- Test 1: Basic OCR on Image URL ---');
    try {
        const [result] = await processOCR({
            input: [sampleInvoiceUrl], // Always array!
            apiKey: API_KEY,
            model: 'gemini-1.5-flash',
        });

        if (result.status === 'error') {
            console.error('❌ Test 1 Failed:', result.error);
        } else {
            console.log('✅ Extraction Success!');
            if (result.extractedText) {
                console.log('📄 Extracted Text Preview:', result.extractedText.substring(0, 100).replace(/\n/g, ' ') + '...');
            }
        }
    } catch (error) {
        console.error('❌ Test 1 Exception:', error);
    }
    console.log('\n');


    // Test Case 2: Advanced Features (Mindmap, Entities, Summary)
    console.log('--- Test 2: Advanced Features (Mindmap, Entities, Summary) ---');
    try {
        const [result] = await processOCR({
            input: [sampleInvoiceUrl], // Always array!
            apiKey: API_KEY,
            model: 'gemini-1.5-flash',
            summarize: true,
            mindmap: true,
            extractEntities: true,
            // Custom schema for receipt
            entitySchema: ['Total Amount', 'Merchant Name', 'Date', 'Tax']
        });

        if (result.status === 'error') {
            console.error('❌ Test 2 Failed:', result.error);
        } else {
            console.log('✅ Advanced Processing Success!');

            console.log('📊 Summary:', result.summary);

            if (result.mindmap) {
                console.log('🧠 Mindmap Generated (Length):', result.mindmap.length);
                console.log('   Preview:', result.mindmap.substring(0, 50) + '...');
            } else {
                console.log('⚠️ No Mindmap generated.');
            }

            if (result.entityResult) {
                console.log('🏷️  Entities Extracted:', JSON.stringify(result.entityResult, null, 2));
            } else {
                console.log('⚠️ No Entities extracted.');
            }
        }
    } catch (error) {
        console.error('❌ Test 2 Exception:', error);
    }
    console.log('\n');


    // Test Case 3: Batch Processing
    console.log('--- Test 3: Batch Processing (Parallel) ---');
    try {
        const results = await processOCR({
            input: [
                sampleInvoiceUrl,
                'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf' // Sample PDF
            ],
            apiKey: API_KEY,
            summarize: true
        });

        console.log(`✅ Batch complete. Processed ${results.length} files.`);

        results.forEach((res, i) => {
            const status = res.status === 'error' ? '❌ Failed' : '✅ Success';
            console.log(`   File ${i + 1}: ${status} (${res.timings.durationMs}ms)`);
            if (res.metadata?.title) console.log(`      Title: ${res.metadata.title}`);
        });

    } catch (error) {
        console.error('❌ Test 3 Exception:', error);
    }
    console.log('\n🎉 Tests Completed.');
};

runTests();
