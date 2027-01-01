// js/serverSource.js: the text of the code server.js runs, for tests and scripts that read server.js as text. The server.js
// split (plans/SERVER_SPLIT_PLAN.md) moves whole sections, unchanged, into js/*Routes.js files that server.js mounts; a check
// that reads only server.js would stop seeing them. SPLIT_MODULES is kept by scripts/server_split/move_slice.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export const SPLIT_MODULES = [
  'js/researchBacktestRoutes.js',
  'js/rangeSpreadBacktestRoutes.js',
  'js/mveRoutes.js',
  'js/forecastHarnessRoutes.js',
  'js/factorBookRoutes.js',
  'js/tradeLabRoutes.js',
  'js/asiaRangeBacktestRoutes.js',
  'js/fadeResearchRoutes.js',
  'js/qmrGoldJournalRoutes.js',
  'js/reversalResearchRoutes.js',
  'js/cbSentimentBackfillRoutes.js',
  'js/cogV2HistoricalRoutes.js',
  'js/liquidityResearchRoutes.js',
  'js/oiHistoryBackfillRoutes.js',
  'js/fillRealismRoutes.js',
  'js/econTrendRoutes.js',
  'js/diversificationBacktestRoutes.js',
  'js/liquidityLevelsBacktestRoutes.js',
  'js/macroConditionerRoutes.js',
  'js/eodActivityRoutes.js',
  'js/backtestAiRoutes.js',
  'js/historicalSynthesisRoutes.js',
  'js/explainThisRoutes.js',
  // move_slice.mjs adds new modules above this line
];

// server.js followed by every module the split moved out of it, joined by a newline.
export function serverSource(root = ROOT) {
  return ['server.js', ...SPLIT_MODULES].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
}
