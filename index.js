import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import fs from 'fs';
import { exec } from 'child_process';
import { promisify } from 'util';
import { chromium } from 'playwright';

const execAsync = promisify(exec);

// ============================================
// CONFIGURATION - CUSTOMIZE THESE VALUES
// ============================================

// Your Google Apps Script Web App URL (deploy your API.js and get this URL)
const API_URL = "REPLACE_WITH_YOUR_APPS_SCRIPT_URL";

// API Key for authentication (set this in your environment variables)
const API_KEY = process.env.MCP_API_KEY;

// macOS paths - update these to match your setup
const ALLOWED_PATHS = [
  '/Users/YOUR_USERNAME/apps-script',  // Replace YOUR_USERNAME
  '/Users/YOUR_USERNAME/Documents/revenue-engine',  // Replace YOUR_USERNAME
];

// Allowed shell commands for clasp workflow
const ALLOWED_COMMANDS = {
  'clasp push': 'Sync local files to Google Apps Script',
  'clasp pull': 'Sync Google Apps Script to local files',
  'clasp deploy': 'Deploy Apps Script as web app',
  'clasp status': 'Check sync status',
  'clasp login': 'Authenticate with Google Apps Script',
  'clasp logout': 'Sign out of Google Apps Script',
  'npm install': 'Install node packages',
  'npx playwright install': 'Install Playwright browsers',
};

// ============================================
// SECURITY & VALIDATION
// ============================================

function validatePath(filePath) {
  const normalized = filePath.replace(/\\/g, '/');
  const isAllowed = ALLOWED_PATHS.some(allowedPath => 
    normalized.startsWith(allowedPath)
  );
  
  if (!isAllowed) {
    throw new Error(`Path not allowed: ${filePath}. Must be in: ${ALLOWED_PATHS.join(', ')}`);
  }
  
  return normalized;
}

function validateCommand(command) {
  const cmd = command.trim();
  const isAllowed = Object.keys(ALLOWED_COMMANDS).some(allowed => 
    cmd.startsWith(allowed)
  );
  
  if (!isAllowed) {
    throw new Error(`Command not allowed: ${command}`);
  }
}

// Simple rate limiter
const rateLimiter = {
  requests: {},
  check(key, maxRequests, timeWindow) {
    const now = Date.now();
    if (!this.requests[key]) {
      this.requests[key] = [];
    }
    
    this.requests[key] = this.requests[key].filter(time => now - time < timeWindow);
    
    if (this.requests[key].length >= maxRequests) {
      throw new Error(`Rate limit exceeded for ${key}`);
    }
    
    this.requests[key].push(now);
  }
};

// ============================================
// API COMMUNICATION
// ============================================

async function callAPI(action, data = {}) {
  try {
    const requestBody = {
      action: action,
      apiKey: API_KEY,
      ...data
    };

    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.status} ${response.statusText}`);
    }

    const text = await response.text();
    if (!text) {
      throw new Error('Empty response from API');
    }

    return JSON.parse(text);
  } catch (error) {
    throw error;
  }
}

// ============================================
// PLAYWRIGHT LEAD SCRAPING
// ============================================

async function scrapeLeadsWithPlaywright(args) {
  const { websites, platformToCheck, industry, maxAttempts = 10 } = args;
  
  if (!websites || !Array.isArray(websites)) {
    return { success: false, error: 'websites array is required' };
  }

  const results = [];
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    for (let i = 0; i < Math.min(websites.length, maxAttempts); i++) {
      const url = websites[i];
      
      try {
        await page.goto(url, { timeout: 30000, waitUntil: 'domcontentloaded' });
        
        // Extract basic contact info
        const pageContent = await page.content();
        const title = await page.title();
        
        // Look for email patterns
        const emailRegex = /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/gi;
        const emails = pageContent.match(emailRegex) || [];
        
        // Look for phone patterns
        const phoneRegex = /(\d{3}[-.\s]??\d{3}[-.\s]??\d{4}|\(\d{3}\)\s*\d{3}[-.\s]??\d{4})/g;
        const phones = pageContent.match(phoneRegex) || [];
        
        // Check for platform if specified
        let usesPlatform = false;
        if (platformToCheck) {
          usesPlatform = pageContent.toLowerCase().includes(platformToCheck.toLowerCase());
        }
        
        results.push({
          url: url,
          title: title,
          emails: [...new Set(emails)].slice(0, 3), // Unique emails, max 3
          phones: [...new Set(phones)].slice(0, 2), // Unique phones, max 2
          usesPlatform: usesPlatform,
          platform: platformToCheck || 'not checked',
          industry: industry || 'unknown',
          scrapedAt: new Date().toISOString()
        });
        
      } catch (error) {
        results.push({
          url: url,
          error: error.message,
          scrapedAt: new Date().toISOString()
        });
      }
      
      // Polite delay between requests
      await page.waitForTimeout(2000);
    }
    
  } finally {
    await browser.close();
  }

  return {
    success: true,
    count: results.length,
    leads: results,
    note: 'Leads scraped successfully. Store these results as needed.'
  };
}

// ============================================
// MCP SERVER SETUP
// ============================================

const server = new Server(
  {
    name: "revenue-engine-lite",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Define available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "search_gmail",
        description: "Search Gmail inbox. Use Gmail search syntax like 'from:email@example.com' or 'is:unread' or 'subject:proposal'",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Gmail search query (default: 'is:unread')"
            },
            maxResults: {
              type: "number",
              description: "Max results (default: 25, max: 100)"
            }
          }
        }
      },
      {
        name: "get_email_content",
        description: "Get full content of an email thread by ID. Returns complete email body, attachments info, and all messages in the thread.",
        inputSchema: {
          type: "object",
          properties: {
            threadId: {
              type: "string",
              description: "Gmail thread ID (get this from search_gmail results)"
            }
          },
          required: ["threadId"]
        }
      },
      {
        name: "send_email",
        description: "Send an email via Gmail. ALWAYS get user approval before calling this.",
        inputSchema: {
          type: "object",
          properties: {
            to: { type: "string", description: "Recipient email address" },
            subject: { type: "string", description: "Email subject line" },
            body: { type: "string", description: "Email body content" }
          },
          required: ["to", "subject", "body"]
        }
      },
      {
        name: "get_upcoming_meetings",
        description: "Get upcoming meetings from Google Calendar (next 7 days)",
        inputSchema: {
          type: "object",
          properties: {}
        }
      },
      {
        name: "scrape_leads_playwright",
        description: "Use Playwright to scrape potential leads from websites. Can verify e-commerce platforms, collect contact info, and qualify leads.",
        inputSchema: {
          type: "object",
          properties: {
            websites: {
              type: "array",
              items: { type: "string" },
              description: "Array of website URLs to scrape"
            },
            platformToCheck: {
              type: "string",
              description: "E-commerce platform to verify (e.g., 'shopify', 'woocommerce')"
            },
            industry: {
              type: "string",
              description: "Industry category for the leads"
            },
            maxAttempts: {
              type: "number",
              description: "Maximum number of sites to process (default: 10)"
            }
          },
          required: ["websites"]
        }
      },
      {
        name: "read_file",
        description: "Read contents of a file. Only works in allowed directories.",
        inputSchema: {
          type: "object",
          properties: {
            path: { 
              type: "string", 
              description: "Full file path" 
            }
          },
          required: ["path"]
        }
      },
      {
        name: "write_file",
        description: "Write or update entire file. Creates backup automatically. Only works in allowed directories.",
        inputSchema: {
          type: "object",
          properties: {
            path: { 
              type: "string", 
              description: "Full file path" 
            },
            content: {
              type: "string",
              description: "File content to write"
            }
          },
          required: ["path", "content"]
        }
      },
      {
        name: "run_command",
        description: "Execute allowed shell commands (clasp, npm). For clasp commands, run from apps-script folder.",
        inputSchema: {
          type: "object",
          properties: {
            command: {
              type: "string",
              description: "Command to run (must be in allowed list)"
            },
            workingDirectory: {
              type: "string",
              description: "Directory to run command in"
            }
          },
          required: ["command"]
        }
      }
    ],
  };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    let result;

    switch (name) {
      case "search_gmail":
        result = await callAPI("searchGmail", args);
        break;

      case "get_email_content":
        result = await callAPI("getEmailContent", args);
        break;

      case "send_email":
        rateLimiter.check('send_email', 50, 3600000); // 50 emails per hour
        result = await callAPI("sendEmail", args);
        break;

      case "get_upcoming_meetings":
        result = await callAPI("getUpcomingMeetings");
        break;

      case "scrape_leads_playwright":
        result = await scrapeLeadsWithPlaywright(args);
        break;

      case "read_file": {
        const { path: filePath } = args;
        const safePath = validatePath(filePath);

        if (!fs.existsSync(safePath)) {
          throw new Error(`File not found: ${safePath}`);
        }

        const content = fs.readFileSync(safePath, 'utf8');
        result = {
          success: true,
          path: safePath,
          content: content,
          size: content.length
        };
        break;
      }

      case "write_file": {
        const { path: filePath, content } = args;
        const safePath = validatePath(filePath);
        
        rateLimiter.check('write_file', 20, 60000); // 20 writes per minute

        // Create backup if file exists
        if (fs.existsSync(safePath)) {
          const backupPath = `${safePath}.backup-${Date.now()}`;
          fs.copyFileSync(safePath, backupPath);
        }

        fs.writeFileSync(safePath, content, 'utf8');
        result = {
          success: true,
          path: safePath,
          bytesWritten: content.length,
          message: "File written successfully"
        };
        break;
      }

      case "run_command": {
        const { command, workingDirectory } = args;
        
        validateCommand(command);
        rateLimiter.check('run_command', 30, 60000); // 30 commands per minute

        const cwd = workingDirectory || ALLOWED_PATHS[0];
        const safeCwd = validatePath(cwd);
        
        const { stdout, stderr } = await execAsync(command, { 
          cwd: safeCwd,
          timeout: 30000,
          maxBuffer: 1024 * 1024,
          shell: true
        });
        
        result = {
          success: true,
          command: command,
          workingDirectory: safeCwd,
          stdout: stdout,
          stderr: stderr
        };
        break;
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  } catch (error) {
    return {
      content: [
        {
          type: "text",
          text: `Error: ${error.message}`,
        },
      ],
      isError: true,
    };
  }
});

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Revenue Engine Lite MCP Server v1.0.0 running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});