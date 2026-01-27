#!/usr/bin/env node

/**
 * IRS (Iterative Retrieval System) MCP Server
 *
 * Enables remote access to the Iterative Retrieval pattern for
 * progressive context refinement in multi-agent workflows.
 *
 * Run locally: node server.js
 * Run with npx: npx @everything-claude-code/irs-server
 */

const http = require('http');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');

const PORT = process.env.IRS_PORT || 3847;
const HOST = process.env.IRS_HOST || '0.0.0.0';

// MCP Protocol implementation
const mcpHandler = {
  // List available tools
  'tools/list': () => ({
    tools: [
      {
        name: 'irs_dispatch',
        description: 'Phase 1: Initial broad query to gather candidate files based on patterns and keywords',
        inputSchema: {
          type: 'object',
          properties: {
            patterns: {
              type: 'array',
              items: { type: 'string' },
              description: 'Glob patterns to search (e.g., ["src/**/*.ts", "lib/**/*.js"])'
            },
            keywords: {
              type: 'array',
              items: { type: 'string' },
              description: 'Keywords to search for in file contents'
            },
            excludes: {
              type: 'array',
              items: { type: 'string' },
              description: 'Patterns to exclude (e.g., ["*.test.ts", "node_modules/**"])'
            },
            workingDir: {
              type: 'string',
              description: 'Working directory for the search'
            }
          },
          required: ['patterns', 'keywords']
        }
      },
      {
        name: 'irs_evaluate',
        description: 'Phase 2: Evaluate retrieved files for relevance to the task (0-1 scale)',
        inputSchema: {
          type: 'object',
          properties: {
            files: {
              type: 'array',
              items: { type: 'string' },
              description: 'File paths to evaluate'
            },
            task: {
              type: 'string',
              description: 'The task description to evaluate relevance against'
            },
            workingDir: {
              type: 'string',
              description: 'Working directory'
            }
          },
          required: ['files', 'task']
        }
      },
      {
        name: 'irs_refine',
        description: 'Phase 3: Refine search criteria based on evaluation results',
        inputSchema: {
          type: 'object',
          properties: {
            evaluation: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  path: { type: 'string' },
                  relevance: { type: 'number' },
                  reason: { type: 'string' },
                  missingContext: { type: 'array', items: { type: 'string' } }
                }
              },
              description: 'Results from irs_evaluate'
            },
            previousQuery: {
              type: 'object',
              description: 'The previous query parameters'
            }
          },
          required: ['evaluation', 'previousQuery']
        }
      },
      {
        name: 'irs_retrieve',
        description: 'Full iterative retrieval cycle - runs dispatch, evaluate, refine loop automatically',
        inputSchema: {
          type: 'object',
          properties: {
            task: {
              type: 'string',
              description: 'The task to retrieve context for'
            },
            initialPatterns: {
              type: 'array',
              items: { type: 'string' },
              description: 'Initial glob patterns'
            },
            initialKeywords: {
              type: 'array',
              items: { type: 'string' },
              description: 'Initial keywords to search'
            },
            maxCycles: {
              type: 'number',
              description: 'Maximum retrieval cycles (default: 3)'
            },
            relevanceThreshold: {
              type: 'number',
              description: 'Minimum relevance score (default: 0.7)'
            },
            workingDir: {
              type: 'string',
              description: 'Working directory for the search'
            }
          },
          required: ['task']
        }
      }
    ]
  }),

  // Execute tool calls
  'tools/call': async (params) => {
    const { name, arguments: args } = params;

    switch (name) {
      case 'irs_dispatch':
        return await dispatch(args);
      case 'irs_evaluate':
        return await evaluate(args);
      case 'irs_refine':
        return refine(args);
      case 'irs_retrieve':
        return await iterativeRetrieve(args);
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  },

  // Server info
  'initialize': () => ({
    protocolVersion: '2024-11-05',
    serverInfo: {
      name: 'irs-server',
      version: '1.0.0'
    },
    capabilities: {
      tools: {}
    }
  })
};

// Phase 1: DISPATCH - Search for files matching patterns and keywords
async function dispatch({ patterns, keywords, excludes = [], workingDir = process.cwd() }) {
  const results = [];

  // Build find command with patterns
  const patternArgs = patterns.map(p => `-path '${p}'`).join(' -o ');
  const excludeArgs = excludes.map(e => `! -path '${e}'`).join(' ');

  // Search for files matching patterns
  for (const pattern of patterns) {
    try {
      const files = await execPromise(
        `find ${workingDir} -type f -name '${pattern.split('/').pop()}' ${excludeArgs} 2>/dev/null | head -50`,
        { cwd: workingDir }
      );

      for (const file of files.split('\n').filter(Boolean)) {
        // Check if file contains any keywords
        for (const keyword of keywords) {
          try {
            const match = await execPromise(
              `grep -l '${keyword}' '${file}' 2>/dev/null`,
              { cwd: workingDir }
            );
            if (match.trim()) {
              results.push({
                path: file,
                matchedKeywords: [keyword]
              });
              break;
            }
          } catch (e) {
            // No match, continue
          }
        }
      }
    } catch (e) {
      // Pattern didn't match, continue
    }
  }

  // Deduplicate and aggregate keywords
  const fileMap = new Map();
  for (const result of results) {
    if (fileMap.has(result.path)) {
      fileMap.get(result.path).matchedKeywords.push(...result.matchedKeywords);
    } else {
      fileMap.set(result.path, result);
    }
  }

  return {
    content: [{
      type: 'text',
      text: JSON.stringify({
        candidates: Array.from(fileMap.values()),
        totalFound: fileMap.size,
        query: { patterns, keywords, excludes }
      }, null, 2)
    }]
  };
}

// Phase 2: EVALUATE - Score files for relevance
async function evaluate({ files, task, workingDir = process.cwd() }) {
  const evaluations = [];

  for (const filePath of files) {
    try {
      const content = await execPromise(`head -100 '${filePath}'`, { cwd: workingDir });

      // Simple relevance scoring based on task keywords
      const taskWords = task.toLowerCase().split(/\s+/);
      const contentLower = content.toLowerCase();

      let matches = 0;
      const matchedTerms = [];
      for (const word of taskWords) {
        if (word.length > 3 && contentLower.includes(word)) {
          matches++;
          matchedTerms.push(word);
        }
      }

      const relevance = Math.min(1.0, matches / Math.max(taskWords.length * 0.3, 1));

      // Identify potential missing context
      const missingContext = [];
      if (contentLower.includes('import') && !contentLower.includes('export')) {
        missingContext.push('Check imported dependencies');
      }
      if (contentLower.includes('extends') || contentLower.includes('implements')) {
        missingContext.push('Check parent class/interface');
      }

      evaluations.push({
        path: filePath,
        relevance: Math.round(relevance * 100) / 100,
        reason: matchedTerms.length > 0
          ? `Matches task terms: ${matchedTerms.join(', ')}`
          : 'No direct term matches',
        missingContext
      });
    } catch (e) {
      evaluations.push({
        path: filePath,
        relevance: 0,
        reason: `Error reading file: ${e.message}`,
        missingContext: []
      });
    }
  }

  // Sort by relevance
  evaluations.sort((a, b) => b.relevance - a.relevance);

  return {
    content: [{
      type: 'text',
      text: JSON.stringify({
        evaluations,
        highRelevance: evaluations.filter(e => e.relevance >= 0.7),
        mediumRelevance: evaluations.filter(e => e.relevance >= 0.5 && e.relevance < 0.7),
        lowRelevance: evaluations.filter(e => e.relevance < 0.5)
      }, null, 2)
    }]
  };
}

// Phase 3: REFINE - Update search criteria
function refine({ evaluation, previousQuery }) {
  const newKeywords = new Set(previousQuery.keywords || []);
  const newExcludes = new Set(previousQuery.excludes || []);
  const newPatterns = new Set(previousQuery.patterns || []);

  // Extract keywords from high-relevance files' reasons
  for (const e of evaluation) {
    if (e.relevance >= 0.7 && e.reason) {
      // Add related terms found in reasons
      const terms = e.reason.match(/\b\w{4,}\b/g) || [];
      terms.forEach(t => newKeywords.add(t.toLowerCase()));
    }

    // Exclude low-relevance files
    if (e.relevance < 0.2) {
      newExcludes.add(e.path);
    }

    // Add patterns from missing context hints
    for (const hint of (e.missingContext || [])) {
      if (hint.includes('import') || hint.includes('dependencies')) {
        newPatterns.add('**/types/**');
        newPatterns.add('**/interfaces/**');
      }
    }
  }

  const refinedQuery = {
    patterns: Array.from(newPatterns),
    keywords: Array.from(newKeywords),
    excludes: Array.from(newExcludes),
    focusAreas: evaluation
      .filter(e => e.relevance >= 0.5)
      .flatMap(e => e.missingContext || [])
      .filter((v, i, a) => a.indexOf(v) === i)
  };

  return {
    content: [{
      type: 'text',
      text: JSON.stringify({
        refinedQuery,
        changes: {
          addedKeywords: refinedQuery.keywords.filter(k => !(previousQuery.keywords || []).includes(k)),
          addedExcludes: refinedQuery.excludes.filter(e => !(previousQuery.excludes || []).includes(e)),
          addedPatterns: refinedQuery.patterns.filter(p => !(previousQuery.patterns || []).includes(p))
        }
      }, null, 2)
    }]
  };
}

// Full iterative retrieval cycle
async function iterativeRetrieve({
  task,
  initialPatterns = ['**/*.ts', '**/*.js', '**/*.py'],
  initialKeywords = [],
  maxCycles = 3,
  relevanceThreshold = 0.7,
  workingDir = process.cwd()
}) {
  // Extract keywords from task if none provided
  if (initialKeywords.length === 0) {
    initialKeywords = task
      .toLowerCase()
      .split(/\s+/)
      .filter(w => w.length > 3 && !['the', 'and', 'for', 'with', 'that', 'this'].includes(w));
  }

  let query = {
    patterns: initialPatterns,
    keywords: initialKeywords,
    excludes: ['**/node_modules/**', '**/.git/**', '**/dist/**', '**/build/**']
  };

  const cycles = [];
  let bestContext = [];

  for (let cycle = 0; cycle < maxCycles; cycle++) {
    // DISPATCH
    const dispatchResult = await dispatch({ ...query, workingDir });
    const candidates = JSON.parse(dispatchResult.content[0].text);

    if (candidates.candidates.length === 0) {
      cycles.push({
        cycle: cycle + 1,
        phase: 'DISPATCH',
        result: 'No candidates found',
        action: 'Broadening search'
      });
      query.patterns = ['**/*'];
      continue;
    }

    // EVALUATE
    const evalResult = await evaluate({
      files: candidates.candidates.map(c => c.path),
      task,
      workingDir
    });
    const evaluation = JSON.parse(evalResult.content[0].text);

    cycles.push({
      cycle: cycle + 1,
      candidatesFound: candidates.candidates.length,
      highRelevance: evaluation.highRelevance.length,
      mediumRelevance: evaluation.mediumRelevance.length,
      lowRelevance: evaluation.lowRelevance.length
    });

    // Check if we have sufficient context
    const highRelevance = evaluation.evaluations.filter(e => e.relevance >= relevanceThreshold);
    if (highRelevance.length >= 3) {
      bestContext = highRelevance;
      break;
    }

    // REFINE
    const refineResult = refine({ evaluation: evaluation.evaluations, previousQuery: query });
    query = JSON.parse(refineResult.content[0].text).refinedQuery;

    // Merge high relevance files
    bestContext = [...bestContext, ...highRelevance].filter(
      (v, i, a) => a.findIndex(t => t.path === v.path) === i
    );
  }

  return {
    content: [{
      type: 'text',
      text: JSON.stringify({
        task,
        cycles,
        result: {
          files: bestContext.map(c => c.path),
          totalFiles: bestContext.length,
          evaluations: bestContext
        },
        recommendation: bestContext.length > 0
          ? `Found ${bestContext.length} relevant files for the task`
          : 'No highly relevant files found. Consider broadening search terms.'
      }, null, 2)
    }]
  };
}

// Utility: promisified exec
function execPromise(cmd, options = {}) {
  return new Promise((resolve, reject) => {
    exec(cmd, { ...options, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err && !stdout) {
        reject(err);
      } else {
        resolve(stdout);
      }
    });
  });
}

// HTTP Server for remote MCP access
const server = http.createServer(async (req, res) => {
  // CORS headers for remote access
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.writeHead(405, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  let body = '';
  req.on('data', chunk => body += chunk);
  req.on('end', async () => {
    try {
      const request = JSON.parse(body);
      const { method, params = {} } = request;

      if (!mcpHandler[method]) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: `Unknown method: ${method}` }));
        return;
      }

      const result = await mcpHandler[method](params);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        jsonrpc: '2.0',
        id: request.id,
        result
      }));
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        jsonrpc: '2.0',
        error: { code: -32000, message: e.message }
      }));
    }
  });
});

// Start server
server.listen(PORT, HOST, () => {
  console.log(`IRS Server running at http://${HOST}:${PORT}`);
  console.log(`\nAvailable tools:`);
  console.log(`  - irs_dispatch: Initial file search`);
  console.log(`  - irs_evaluate: Evaluate file relevance`);
  console.log(`  - irs_refine: Refine search criteria`);
  console.log(`  - irs_retrieve: Full iterative retrieval cycle`);
  console.log(`\nAdd to your MCP config:`);
  console.log(JSON.stringify({
    "irs-remote": {
      "type": "http",
      "url": `http://YOUR_HOST:${PORT}`
    }
  }, null, 2));
});

module.exports = { mcpHandler, dispatch, evaluate, refine, iterativeRetrieve };
