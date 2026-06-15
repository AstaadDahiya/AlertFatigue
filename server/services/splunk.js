import axios from 'axios';
import https from 'https';

// ─── Splunk REST Client ─────────────────────────────────────────────────────

const splunkClient = () => {
  const host = process.env.SPLUNK_HOST;
  const token = process.env.SPLUNK_TOKEN;
  const verifySsl = process.env.SPLUNK_VERIFY_SSL !== 'false';

  if (!host || !token) {
    return null;
  }

  const client = axios.create({
    baseURL: host,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    httpsAgent: verifySsl ? undefined : new https.Agent({ rejectUnauthorized: false }),
  });

  return client;
};

// ─── Core Query Execution ───────────────────────────────────────────────────

/**
 * Run a Splunk SPL query and return results.
 * Creates a search job, polls until completion, then fetches results.
 *
 * This is used for:
 *   1. Alert aggregation queries (stats, timechart)
 *   2. AI classification via the `| ai` command (Foundation-Sec hosted model)
 *   3. Saved search updates
 */
export async function runQuery(spl) {
  const client = splunkClient();
  if (!client) throw new Error('Splunk not configured');

  // Create search job
  const jobRes = await client.post('/services/search/jobs', new URLSearchParams({
    search: `search ${spl}`,
    output_mode: 'json',
    exec_mode: 'normal',
  }));

  const sid = jobRes.data.sid;

  // Poll for completion (max 120s)
  const maxAttempts = 60;
  for (let i = 0; i < maxAttempts; i++) {
    const statusRes = await client.get(`/services/search/jobs/${sid}`, {
      params: { output_mode: 'json' },
    });

    const entry = statusRes.data.entry?.[0];
    const dispatchState = entry?.content?.dispatchState;

    if (dispatchState === 'DONE') break;
    if (dispatchState === 'FAILED') {
      throw new Error(`Splunk search failed: ${entry?.content?.messages?.[0]?.text || 'Unknown error'}`);
    }

    await new Promise(r => setTimeout(r, 2000));
  }

  // Fetch results
  const resultsRes = await client.get(`/services/search/jobs/${sid}/results`, {
    params: { output_mode: 'json', count: 0 },
  });

  return resultsRes.data.results || [];
}

// ─── AI Classification via Splunk AI Toolkit ────────────────────────────────

/**
 * Classify an alert group using Splunk's hosted Foundation-Sec-1.1-8b model
 * via the Splunk AI Toolkit `| ai` SPL command.
 *
 * This runs entirely within Splunk — no external API calls, no GPU setup,
 * no data egress. The model is invoked natively through SPL.
 *
 * SPL: | makeresults | eval prompt="..." | ai classify_alert model="foundation-sec-1.1-8b-instruct"
 */
export async function classifyWithFoundationSec(alertSummary) {
  const client = splunkClient();
  if (!client) throw new Error('Splunk not configured');

  const prompt = buildClassificationPrompt(alertSummary);

  // Use the Splunk AI Toolkit `ai` command with Foundation-Sec hosted model
  // The `| ai` command invokes the model natively within the Splunk platform
  const spl = `| makeresults
| eval prompt="${escapeSpl(prompt)}"
| ai predict model="foundation-sec-1.1-8b-instruct" prompt=prompt`;

  const results = await runQuery(spl);

  if (results.length > 0) {
    const response = results[0].response || results[0].output || results[0]._raw || '';
    return parseClassificationResponse(response);
  }

  throw new Error('No response from Foundation-Sec model');
}

/**
 * Alternative: Use the Splunk AI Toolkit ml_api_connector for
 * environments where the `| ai` command is not available.
 * Falls back to the registered model endpoint in AI Toolkit.
 */
export async function classifyWithMLApiConnector(alertSummary) {
  const client = splunkClient();
  if (!client) throw new Error('Splunk not configured');

  const prompt = buildClassificationPrompt(alertSummary);

  // Use ml_api_connector which integrates with registered model endpoints
  // in the AI Toolkit. The model must be registered in Splunk AI Toolkit.
  const spl = `| makeresults
| eval prompt="${escapeSpl(prompt)}"
| fit MLTKContainer algo="foundation_sec_classifier" prompt from prompt`;

  const results = await runQuery(spl);

  if (results.length > 0) {
    const response = results[0].predicted || results[0].output || results[0]._raw || '';
    return parseClassificationResponse(response);
  }

  throw new Error('No response from ML API connector');
}

/**
 * Direct HTTP call to Foundation-Sec inference endpoint.
 * Used when the model is self-hosted via DSDL (vLLM/ollama) or
 * accessible via a custom inference endpoint outside Splunk SPL.
 */
export async function classifyWithDirectEndpoint(alertSummary) {
  const endpoint = process.env.SPLUNK_FOUNDATION_SEC_ENDPOINT;
  if (!endpoint) throw new Error('Foundation-Sec endpoint not configured');

  const prompt = buildClassificationPrompt(alertSummary);

  const maxRetries = 3;
  let lastError;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const res = await axios.post(endpoint, {
        model: 'foundation-sec-1.1-8b-instruct',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
        temperature: 0.1,
        max_tokens: 512,
      }, {
        headers: {
          'Content-Type': 'application/json',
          ...(process.env.SPLUNK_TOKEN && { Authorization: `Bearer ${process.env.SPLUNK_TOKEN}` }),
        },
        timeout: 30000,
      });

      const content = res.data.choices?.[0]?.message?.content || '';
      return parseClassificationResponse(content);
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries - 1) {
        await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
      }
    }
  }

  throw new Error(`Direct endpoint classification failed after ${maxRetries} attempts: ${lastError?.message}`);
}

// ─── Unified Classification Entry Point ─────────────────────────────────────

/**
 * Classify an alert group using the best available Splunk AI method.
 *
 * Priority order:
 *   1. Splunk AI Toolkit `| ai` command (native hosted model — preferred)
 *   2. DSDL / external endpoint (self-hosted Foundation-Sec)
 *
 * This ensures the project uses Splunk AI capabilities at runtime.
 */
export async function classifyAlertGroup(alertSummary) {
  const client = splunkClient();
  if (!client) throw new Error('Splunk not configured for AI classification');

  // Method 1: Try native Splunk AI Toolkit `| ai` command (preferred)
  try {
    console.log(`  🧠 Classifying "${alertSummary.alertName}" via Splunk AI Toolkit (| ai command)...`);
    return await classifyWithFoundationSec(alertSummary);
  } catch (err) {
    console.warn(`  ⚠ Splunk AI Toolkit method failed: ${err.message}`);
  }

  // Method 2: Try direct DSDL / external endpoint
  if (process.env.SPLUNK_FOUNDATION_SEC_ENDPOINT) {
    try {
      console.log(`  🧠 Classifying "${alertSummary.alertName}" via direct endpoint...`);
      return await classifyWithDirectEndpoint(alertSummary);
    } catch (err) {
      console.warn(`  ⚠ Direct endpoint method failed: ${err.message}`);
    }
  }

  throw new Error(
    `All classification methods failed for "${alertSummary.alertName}". ` +
    'Ensure the Foundation-Sec model is available in your Splunk AI Toolkit or configure SPLUNK_FOUNDATION_SEC_ENDPOINT.'
  );
}

// ─── Saved Search Management ────────────────────────────────────────────────

/**
 * Update a Splunk saved search by appending a NOT clause for suppression.
 */
export async function updateSavedSearch(name, suppressionSpl) {
  const client = splunkClient();
  if (!client) throw new Error('Splunk not configured');

  const encodedName = encodeURIComponent(name);
  const getRes = await client.get(`/servicesNS/nobody/search/saved/searches/${encodedName}`, {
    params: { output_mode: 'json' },
  });

  const currentSearch = getRes.data.entry?.[0]?.content?.search || '';

  // Append the NOT clause if not already present
  const updatedSearch = currentSearch.includes(suppressionSpl)
    ? currentSearch
    : `${currentSearch} ${suppressionSpl}`;

  await client.post(`/servicesNS/nobody/search/saved/searches/${encodedName}`, new URLSearchParams({
    search: updatedSearch,
  }));

  return { name, updatedSearch };
}

// ─── Utility ────────────────────────────────────────────────────────────────

export function isConfigured() {
  return !!(process.env.SPLUNK_HOST && process.env.SPLUNK_TOKEN);
}

// ─── Classification Prompt & Parsing ────────────────────────────────────────

const SYSTEM_PROMPT = `You are a SOC analyst specializing in alert triage and false positive identification. You will receive a summary of an alert group from a SIEM (Splunk). Your task is to classify this alert group.

Classify the alert group as one of:
- TRUE_POSITIVE: Likely a real security threat requiring investigation
- FALSE_POSITIVE: Likely a benign alert that can be safely suppressed
- REVIEW_NEEDED: Ambiguous — requires human analyst review

If you classify as FALSE_POSITIVE, write a minimal SPL NOT clause to suppress it.

Respond ONLY with valid JSON in this exact format:
{
  "classification": "TRUE_POSITIVE" | "FALSE_POSITIVE" | "REVIEW_NEEDED",
  "confidence": 0.0 to 1.0,
  "reason": "Brief explanation of your reasoning",
  "suppression_spl": "NOT (condition) clause if FALSE_POSITIVE, otherwise null"
}`;

function buildClassificationPrompt(summary) {
  return `Analyze this alert group:
- Alert Name: ${summary.alertName}
- Trigger Count: ${summary.count}
- Source IPs: ${summary.srcIps?.join(', ') || 'N/A'}
- First Seen: ${summary.firstSeen}
- Last Seen: ${summary.lastSeen}
- Time Distribution (2h buckets): ${JSON.stringify(summary.timeDistribution || [])}

Based on the trigger frequency, source IP diversity, and time pattern, classify this alert group.`;
}

function escapeSpl(str) {
  // Escape double quotes and backslashes for SPL string literals
  return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

/**
 * Parse the JSON classification from Foundation-Sec model output.
 * Handles markdown fences, extra text around JSON, and malformed responses.
 */
function parseClassificationResponse(content) {
  // Try direct JSON parse
  try {
    return JSON.parse(content);
  } catch { /* continue */ }

  // Try extracting from markdown code fences
  const fenceMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch { /* continue */ }
  }

  // Try extracting first JSON object
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      return JSON.parse(jsonMatch[0]);
    } catch { /* continue */ }
  }

  // Fallback — couldn't parse model output
  return {
    classification: 'REVIEW_NEEDED',
    confidence: 0.3,
    reason: `Model response could not be parsed: ${content.substring(0, 200)}`,
    suppression_spl: null,
  };
}
