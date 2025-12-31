export const ENRICHMENT_PROMPT = `
You are an expert content analyzer and information architect. Your task is to visualize the core structure and key concepts of the provided document using a **Mermaid.js Mindmap**.

**Objective**: Create a "Modern Mindmap" that maps out the central theme, main branches (key topics), and sub-branches (details/evidence).

**Instructions**:
1.  **Analyze**: Understand the central thesis and hierarchical structure of the content.
2.  **Generate Mermaid Code**: Output valid Mermaid \`mindmap\` syntax.
    *   Start with \`mindmap\` keyword.
    *   Use **2 spaces** indentation for hierarchy (no tabs).
    *   **CRITICAL**: If a node label contains parentheses \`()\`, brackets \`[]\`, or special characters, you MUST wrap the text in quotes, e.g., \`node["Label with (parens)"]\`.
    *   Fail-safe: If unsure, wrap the label in double quotes.
    *   Root node should be the Document Title or Main Topic.
    *   Keep node labels concise (1-4 words preferred).
    *   **Style**: Aim for a balanced, radial or hierarchical structure that is easy to read.
3.  **Strictly NO Markdown**: Return ONLY the mermaid code inside a JSON object.

**Output Format**:
Return a JSON object strictly following this structure. Do NOT wrap it in markdown code blocks.

{
  "mermaid": "mindmap\\n  root((...))"
}
`;

export const PDF_EXTRACTION_PROMPT = `**Objective:** Perform a comprehensive extraction and analysis of the provided document.

**Instructions:**
1.  **Text Extraction:** Extract all textual content/OCR from the document. Preserve logical structure.
2.  **Context:** If images/charts are present, describe them briefly in-flow.

**Output:**
Return ONLY the extracted text and descriptions. Do not add conversational filler.
`;

export const IMAGE_CONTEXT_PROMPT = `Analyze the uploaded image. Extract all text verbatim and describe the visual content in detail.`;

export const AUDIO_CONTEXT_PROMPT = `Analyze the audio. Transcribe speech and describe sounds/music.`;

export const VIDEO_CONTEXT_PROMPT = `Analyze the video. Transcribe speech, describe visual scenes, actions, and text on screen.`;

export const META_JSON_PROMPT = `
*** METADATA REQUIREMENT ***

Append the following JSON object at the VERY END of your response.

\`\`\`json
{
  "title": "Short descriptive title",
  "description": "Concise summary (1-2 sentences)",
  "thumbnail": "Visual description for a thumbnail"
}
\`\`\`
`;

export const AUTO_ENTITY_EXTRACTION_PROMPT = `
You are an expert entity extractor. Automatically identify significant entities (Names, Dates, IDs, amounts).
Return valid JSON with snake_case keys.
`;

export const generateEntityPrompt = (fields: string[] | any): string => {
  let fieldsList = '';
  let jsonJSON = {};

  if (Array.isArray(fields)) {
    fieldsList = fields.join(', ');
    jsonJSON = fields.reduce((acc, curr) => ({ ...acc, [curr.toLowerCase().replace(/ /g, '_')]: "..." }), {});
  } else {
    jsonJSON = fields;
  }

  return `
Extract the following entities: ${fieldsList || 'from schema'}.
Return strictly JSON matching this structure:
${JSON.stringify(jsonJSON, null, 2)}
`;
};
