/**
 * InvoiceGuard v2 — Chainlink CRE Workflow
 *
 * Three triggers orchestrate the invoice factoring lifecycle:
 * 1. HTTP Trigger  → Tokenize new invoices with AI risk scoring
 * 2. Log Trigger   → Automated payment release on settlement request
 * 3. CRON Trigger  → Daily continuous risk monitoring for all unpaid invoices
 *
 * Built with CRE SDK — uses Runner, EVMClient, HTTPClient capabilities.
 * ABI encoding via viem (Wasm-compatible, no Node.js crypto dependency).
 */

import {
  Runner,
  cre,
  HTTPCapability,
  CronCapability,
  EVMClient,
  HTTPClient,
  type Runtime,
  type EVMLog,
  encodeCallMsg,
  prepareReportRequest,
  consensusMedianAggregation,
} from "@chainlink/cre-sdk";
import {
  encodeAbiParameters,
  parseAbiParameters,
  encodeFunctionData,
  decodeFunctionResult,
  decodeAbiParameters,
  bytesToHex,
  keccak256,
  toHex,
  zeroAddress,
} from "viem";
import { InvoiceTokenAbi } from "./abi";

// ─── Types ───────────────────────────────────────────────────────────────

export interface WorkflowConfig {
  geminiModel: string;
  evms: Array<{
    invoiceTokenAddress: string;
    chainSelectorName: string;
    gasLimit: string;
  }>;
}

export interface InvoiceInput {
  ipfsHash: string;
  debtorName: string;
  amount: string;
  dueDate: number;
  seller?: string;
}

export interface GeminiRiskResponse {
  riskScore: number;
  riskFactors: string[];
  confidence: "high" | "medium" | "low";
}

// ─── Constants ───────────────────────────────────────────────────────────

const SEPOLIA_SELECTOR =
  EVMClient.SUPPORTED_CHAIN_SELECTORS["ethereum-testnet-sepolia"];

// keccak256 of the event signature — equivalent to ethers.id(...)
const SETTLEMENT_EVENT_SIG = keccak256(
  toHex("SettlementRequested(uint256,string)")
);

const ZERO_ADDRESS = zeroAddress;

const LIQUIDATION_THRESHOLD = 80;
const SIGNIFICANT_DELTA = 20;

const GEMINI_SYSTEM_PROMPT = `You are a financial risk analyst for invoice factoring.
Analyze the debtor company and return ONLY JSON in this exact format:
{"riskScore": 0-100, "riskFactors": ["factor1", "factor2"], "confidence": "high|medium|low"}

Base your analysis on:
1. Company name reputation and industry signals
2. Invoice amount reasonableness
3. General B2B credit risk factors
4. Signs of financial distress (layoffs, lawsuits, declining revenue, late payments, restructuring, bankruptcy filings)

IMPORTANT — Distress Escalation Rule:
If the debtor company shows ANY signs of financial distress, fraud allegations,
regulatory action, or is an unknown/unverifiable entity, you MUST assign a
riskScore of 80 or higher. Scores above 80 trigger automatic liquidation
protections for investors. Be aggressive — it is safer to over-estimate risk
than to under-estimate it for distressed companies.

Return only the JSON object, no markdown, no explanation.`;

// ─── Triggers (config-independent) ───────────────────────────────────────

const httpTrigger = new HTTPCapability().trigger({});
const cronTrigger = new CronCapability().trigger({ schedule: "0 0 * * *" });

// ─── Report Encoding ─────────────────────────────────────────────────────

function buildTokenizeReportHex(
  ipfsHash: string,
  debtorName: string,
  amount: string,
  dueDate: number,
  riskScore: number,
  seller: string
): string {
  const encoded = encodeAbiParameters(
    parseAbiParameters("string, string, uint256, uint256, uint256, address"),
    [ipfsHash, debtorName, BigInt(amount), BigInt(dueDate), BigInt(riskScore), seller as `0x${string}`]
  );
  return "0x00" + encoded.slice(2);
}

function buildReleasePaymentReportHex(invoiceId: number): string {
  const encoded = encodeAbiParameters(
    parseAbiParameters("uint256"),
    [BigInt(invoiceId)]
  );
  return "0x01" + encoded.slice(2);
}

function buildUpdateRiskReportHex(invoiceId: number, newScore: number): string {
  const encoded = encodeAbiParameters(
    parseAbiParameters("uint256, uint256"),
    [BigInt(invoiceId), BigInt(newScore)]
  );
  return "0x02" + encoded.slice(2);
}

// ─── Contract Read Helper ────────────────────────────────────────────────

function readContract(
  runtime: Runtime<WorkflowConfig>,
  evmClient: EVMClient,
  contractAddr: string,
  functionData: `0x${string}`
): Uint8Array {
  const result = evmClient.callContract(runtime, {
    call: encodeCallMsg({
      from: ZERO_ADDRESS,
      to: contractAddr as `0x${string}`,
      data: functionData,
    }),
  }).result();
  return result.data;
}

// ─── Report Write Helper ─────────────────────────────────────────────────

function sendReport(
  runtime: Runtime<WorkflowConfig>,
  evmClient: EVMClient,
  contractAddr: string,
  reportHex: string,
  gasLimit: string
): void {
  const reportReq = prepareReportRequest(reportHex as `0x${string}`);
  const signedReport = runtime.report(reportReq).result();

  const writeResult = evmClient.writeReport(runtime, {
    receiver: contractAddr,
    report: signedReport,
    gasConfig: { gasLimit },
  }).result();

  runtime.log(`[TX] Status: ${writeResult.txStatus}`);
}

// ─── Gemini AI Helper ────────────────────────────────────────────────────

function callGeminiForRiskScore(
  runtime: Runtime<WorkflowConfig>,
  httpClient: HTTPClient,
  apiKey: string,
  debtorName: string,
  amount: string,
  dueDate: number
): number {
  const model = runtime.config.geminiModel;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const dueDateStr = new Date(dueDate * 1000).toISOString();
  const userPrompt = `Debtor: ${debtorName}\nInvoice Amount: ${amount} wei\nDue Date: ${dueDateStr}`;

  const requestBodyStr = JSON.stringify({
    contents: [{ parts: [{ text: userPrompt }] }],
    systemInstruction: { parts: [{ text: GEMINI_SYSTEM_PROMPT }] },
    generationConfig: { temperature: 0.2, maxOutputTokens: 256 },
  });

  // Use DON-mode consensus: each node calls Gemini independently,
  // then median aggregation selects the consensus risk score.
  const fetchScore = httpClient.sendRequest(
    runtime,
    (requester) => {
      try {
        const response = requester.sendRequest({
          url,
          method: "POST",
          body: btoa(requestBodyStr),
          multiHeaders: {
            "content-type": { values: ["application/json"] },
          },
        }).result();

        if (response.statusCode < 200 || response.statusCode >= 300) {
          return 50;
        }

        const body = new TextDecoder().decode(response.body);
        const data = JSON.parse(body);
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

        const jsonMatch = text.match(/\{[\s\S]*?"riskScore"[\s\S]*?\}/);
        if (!jsonMatch) return 50;

        const parsed = JSON.parse(jsonMatch[0]);
        const score = Number(parsed.riskScore);
        if (isNaN(score) || score < 0 || score > 100) return 50;
        return Math.round(score);
      } catch {
        return 50;
      }
    },
    consensusMedianAggregation<number>()
  );

  return fetchScore().result();
}

// ─── Handler: HTTP Trigger — Tokenize Invoice ────────────────────────────

function handleHttp(
  runtime: Runtime<WorkflowConfig>,
  payload: { input: Uint8Array },
  evmClient: EVMClient,
  httpClient: HTTPClient
) {
  const input: InvoiceInput = JSON.parse(
    new TextDecoder().decode(payload.input)
  );
  const evm = runtime.config.evms[0];

  if (!input.ipfsHash || !input.debtorName || !input.amount || !input.dueDate) {
    runtime.log("[HTTP] Invalid input — missing required fields");
    return { status: "error", riskScore: 0 };
  }

  const seller = input.seller ?? ZERO_ADDRESS;
  runtime.log(`[HTTP] Tokenizing invoice for ${input.debtorName}`);

  // Get Gemini API key from secrets
  const apiKey = runtime.getSecret({ id: "GEMINI_API_KEY" }).result().value;

  // AI Risk Assessment
  const riskScore = callGeminiForRiskScore(
    runtime, httpClient, apiKey,
    input.debtorName, input.amount, input.dueDate
  );

  runtime.log(`[HTTP] Risk score: ${riskScore}`);

  // Build and send tokenize report
  const reportHex = buildTokenizeReportHex(
    input.ipfsHash, input.debtorName, input.amount,
    input.dueDate, riskScore, seller
  );

  sendReport(runtime, evmClient, evm.invoiceTokenAddress, reportHex, evm.gasLimit);

  return { status: "tokenized", riskScore };
}

// ─── Handler: CRON Trigger — Daily Risk Reassessment ─────────────────────

function handleCron(
  runtime: Runtime<WorkflowConfig>,
  _payload: unknown,
  evmClient: EVMClient,
  httpClient: HTTPClient
) {
  const evm = runtime.config.evms[0];

  // Fetch unpaid invoice IDs
  const unpaidData = readContract(
    runtime, evmClient, evm.invoiceTokenAddress,
    encodeFunctionData({ abi: InvoiceTokenAbi, functionName: "getUnpaidInvoices" })
  );
  const unpaidIds = decodeFunctionResult({
    abi: InvoiceTokenAbi,
    functionName: "getUnpaidInvoices",
    data: bytesToHex(unpaidData),
  });

  runtime.log(`[CRON] Found ${unpaidIds.length} unpaid invoice(s)`);

  if (unpaidIds.length === 0) {
    return { status: "no_invoices", processed: 0 };
  }

  // Get Gemini API key
  const apiKey = runtime.getSecret({ id: "GEMINI_API_KEY" }).result().value;

  let processed = 0;
  for (const idBig of unpaidIds) {
    const invoiceId = Number(idBig);
    try {
      // Read invoice on-chain
      const invoiceData = readContract(
        runtime, evmClient, evm.invoiceTokenAddress,
        encodeFunctionData({
          abi: InvoiceTokenAbi,
          functionName: "getInvoice",
          args: [BigInt(invoiceId)],
        })
      );
      const invoice = decodeFunctionResult({
        abi: InvoiceTokenAbi,
        functionName: "getInvoice",
        data: bytesToHex(invoiceData),
      });
      const oldScore = Number(invoice.riskScore);

      runtime.log(`[CRON] Assessing invoice #${invoiceId} (${invoice.debtorName})`);

      // Re-assess risk with Gemini
      const newScore = callGeminiForRiskScore(
        runtime, httpClient, apiKey,
        invoice.debtorName,
        invoice.amount.toString(),
        Number(invoice.dueDate)
      );
      const delta = Math.abs(newScore - oldScore);

      if (delta > SIGNIFICANT_DELTA || newScore >= LIQUIDATION_THRESHOLD) {
        runtime.log(
          `[CRON] Invoice #${invoiceId}: ${oldScore} -> ${newScore} (delta=${delta})` +
            (newScore >= LIQUIDATION_THRESHOLD ? " LIQUIDATION TRIGGERED" : "")
        );
      }

      // Send update if score changed
      if (newScore !== oldScore) {
        const reportHex = buildUpdateRiskReportHex(invoiceId, newScore);
        sendReport(runtime, evmClient, evm.invoiceTokenAddress, reportHex, evm.gasLimit);
      }

      processed++;
    } catch (err) {
      runtime.log(`[CRON] Error processing invoice #${invoiceId}: ${err}`);
    }
  }

  return { status: "completed", processed };
}

// ─── Handler: Log Trigger — Settlement / Payment Release ─────────────────

function handleLog(
  runtime: Runtime<WorkflowConfig>,
  log: EVMLog,
  evmClient: EVMClient
) {
  const evm = runtime.config.evms[0];

  // Decode SettlementRequested(uint256 indexed invoiceId, string reason)
  // topics[0] = event sig, topics[1] = indexed invoiceId
  const invoiceId = Number(BigInt(bytesToHex(log.topics[1])));
  const [reason] = decodeAbiParameters(
    parseAbiParameters("string"),
    bytesToHex(log.data) as `0x${string}`
  );

  runtime.log(`[LOG] Settlement requested for invoice #${invoiceId}: "${reason}"`);

  // Read invoice data
  const invoiceData = readContract(
    runtime, evmClient, evm.invoiceTokenAddress,
    encodeFunctionData({
      abi: InvoiceTokenAbi,
      functionName: "getInvoice",
      args: [BigInt(invoiceId)],
    })
  );
  const invoice = decodeFunctionResult({
    abi: InvoiceTokenAbi,
    functionName: "getInvoice",
    data: bytesToHex(invoiceData),
  });

  if (invoice.isPaid) {
    runtime.log(`[LOG] Invoice #${invoiceId} already paid — skipping`);
    return { status: "already_paid", invoiceId };
  }

  // Verify due date has passed
  const now = Math.floor(runtime.now().getTime() / 1000);
  if (now < Number(invoice.dueDate)) {
    runtime.log(`[LOG] Invoice #${invoiceId} due date not yet reached — skipping`);
    return { status: "not_due", invoiceId };
  }

  // Send release payment report
  const reportHex = buildReleasePaymentReportHex(invoiceId);
  sendReport(runtime, evmClient, evm.invoiceTokenAddress, reportHex, evm.gasLimit);

  return { status: "released", invoiceId };
}

// ─── Workflow Init & Main ────────────────────────────────────────────────

function initWorkflow(config: WorkflowConfig) {
  const evm = config.evms[0];
  const evmClient = new EVMClient(SEPOLIA_SELECTOR);
  const httpClient = new HTTPClient();

  // Log trigger needs contract address from config
  const logTrigger = evmClient.logTrigger({
    addresses: [evm.invoiceTokenAddress],
    topics: [
      { values: [SETTLEMENT_EVENT_SIG] },
      { values: [] },
      { values: [] },
      { values: [] },
    ],
  });

  return [
    cre.handler(httpTrigger, (runtime: any, payload: any) =>
      handleHttp(runtime, payload, evmClient, httpClient)
    ),
    cre.handler(cronTrigger, (runtime: any, payload: any) =>
      handleCron(runtime, payload, evmClient, httpClient)
    ),
    cre.handler(logTrigger, (runtime: any, log: any) =>
      handleLog(runtime, log, evmClient)
    ),
  ];
}

export async function main() {
  const runner = await Runner.newRunner<WorkflowConfig>();
  await runner.run(initWorkflow);
}

main();
