# Revenue Engine Lite - MCP Server Setup Guide (macOS)

Complete setup guide for macOS to enable Claude Desktop with Gmail, Calendar, Audit Logging, Lead Scraping, and Clasp workflow automation.

---

## 📋 Table of Contents

1. [Prerequisites](#prerequisites)
2. [Installation](#installation)
3. [Google Apps Script Setup](#google-apps-script-setup)
4. [MCP Server Configuration](#mcp-server-configuration)
5. [Claude Desktop Setup](#claude-desktop-setup)
6. [Testing Your Installation](#testing-your-installation)
7. [Security Best Practices](#security-best-practices)
8. [Troubleshooting](#troubleshooting)

---

## 🔧 Prerequisites

### Required Software

1. **macOS** (Ventura 13.0 or later recommended)
2. **Claude Desktop** (Download from [claude.ai](https://claude.ai/download))
3. **Homebrew** (macOS package manager)
4. **Node.js** (v18 or later)
5. **Google Account** (for Gmail, Calendar, and Apps Script)

### Install Homebrew (if not already installed)

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

---

## 📦 Installation

### Step 1: Install Node.js

```bash
# Install Node.js via Homebrew
brew install node

# Verify installation
node --version  # Should show v18 or higher
npm --version
```

### Step 2: Create Project Directory

```bash
# Create directory structure
mkdir -p ~/revenue-engine-lite
cd ~/revenue-engine-lite

# Initialize npm project
npm init -y
```

### Step 3: Install Dependencies

```bash
# Install required packages
npm install @modelcontextprotocol/sdk playwright

# Install Playwright browsers
npx playwright install chromium
```

### Step 4: Install Google Clasp (for Apps Script workflow)

```bash
# Install clasp globally
npm install -g @google/clasp

# Verify installation
clasp --version
```

### Step 5: Copy MCP Server Files

1. Save `index.js` to `~/revenue-engine-lite/index.js`
2. Update the configuration section in `index.js`:

```javascript
// Update these paths to match your setup
const ALLOWED_PATHS = [
  '/Users/YOUR_USERNAME/apps-script',  // Replace YOUR_USERNAME
  '/Users/YOUR_USERNAME/Documents/revenue-engine',
];
```

Replace `YOUR_USERNAME` with your actual macOS username. Find it with:
```bash
echo $USER
```

---

## 🌐 Google Apps Script Setup

### Step 1: Create Google Sheet

1. Go to [Google Sheets](https://sheets.google.com)
2. Create a new blank spreadsheet
3. Name it: **"Revenue Engine Lite - Audit Log"**

### Step 2: Open Apps Script Editor

1. In your Google Sheet, click **Extensions > Apps Script**
2. Delete the default `myFunction()` code
3. Copy the entire `API.js` file content
4. Paste it into the Apps Script editor

### Step 3: Configure Calendar Email

Find this line in the code:
```javascript
const CALENDAR_EMAIL = 'your-email@example.com';  // REPLACE THIS
```

Replace with your Google account email address.

### Step 4: Deploy as Web App

1. Click **Deploy > New deployment**
2. Click the gear icon ⚙️ next to "Select type"
3. Select **Web app**
4. Configure:
   - **Description:** "Revenue Engine Lite API"
   - **Execute as:** Me (your email)
   - **Who has access:** Anyone
5. Click **Deploy**
6. **IMPORTANT:** Copy the Web App URL (looks like: `https://script.google.com/macros/s/ABC123.../exec`)
7. Click **Authorize access**
8. Choose your Google account
9. Click **Advanced** → **Go to [Project Name] (unsafe)**
10. Click **Allow**

### Step 5: Update MCP Server with API URL

Open `~/revenue-engine-lite/index.js` and update:

```javascript
const API_URL = "REPLACE_WITH_YOUR_APPS_SCRIPT_URL";
```

Replace with the Web App URL you copied in Step 4.

---

## 🔐 MCP Server Configuration

### Step 1: Generate API Key

```bash
# Generate a random API key
openssl rand -hex 32
```

Copy the output (e.g., `a1b2c3d4e5f6...`)

### Step 2: Set Environment Variable

Add to your shell profile (~/.zshrc or ~/.bash_profile):

```bash
# Open your profile file
nano ~/.zshrc

# Add this line at the end
export MCP_API_KEY="your-generated-api-key-here"

# Save and exit (Ctrl+X, then Y, then Enter)

# Reload profile
source ~/.zshrc
```

Verify it's set:
```bash
echo $MCP_API_KEY
```

### Step 3: Create Apps Script Directory (for clasp workflow)

```bash
# Create directory
mkdir -p ~/apps-script
cd ~/apps-script

# Login to clasp
clasp login
```

This will open a browser for Google authentication. Log in with your Google account.

### Step 4: Clone Your Apps Script Project

1. Go back to your Apps Script editor
2. Click **Project Settings** (gear icon)
3. Copy the **Script ID**
4. In terminal:

```bash
cd ~/apps-script
clasp clone YOUR_SCRIPT_ID
```

Replace `YOUR_SCRIPT_ID` with the ID you copied.

You should now see `Code.gs` and `.clasp.json` in `~/apps-script/`.

---

## 🖥️ Claude Desktop Setup

### Step 1: Locate Claude Desktop Config

Find your Claude Desktop config file:
```bash
# Config file location
~/Library/Application Support/Claude/claude_desktop_config.json
```

### Step 2: Create/Edit Config File

```bash
# Create directory if it doesn't exist
mkdir -p ~/Library/Application\ Support/Claude

# Edit config file
nano ~/Library/Application\ Support/Claude/claude_desktop_config.json
```

### Step 3: Add MCP Server Configuration

Paste this configuration:

```json
{
  "mcpServers": {
    "revenue-engine-lite": {
      "command": "node",
      "args": [
        "/Users/YOUR_USERNAME/revenue-engine-lite/index.js"
      ],
      "env": {
        "MCP_API_KEY": "your-generated-api-key-here"
      }
    }
  }
}
```

**Replace:**
- `YOUR_USERNAME` with your macOS username
- `your-generated-api-key-here` with the API key you generated earlier

Save and exit (Ctrl+X, then Y, then Enter)

### Step 4: Restart Claude Desktop

1. Quit Claude Desktop completely (Cmd+Q)
2. Reopen Claude Desktop
3. Look for the 🔌 icon in the bottom right - it should show "revenue-engine-lite" as connected

---

## ✅ Testing Your Installation

### Test 1: Gmail Search

In Claude Desktop, try:
```
Search my Gmail for unread messages
```

### Test 2: Calendar

```
What meetings do I have coming up this week?
```

### Test 3: Send Email (with approval)

```
Draft an email to test@example.com with subject "Test" saying "This is a test"
```
(Claude will ask for approval before sending)

### Test 4: Lead Scraping

```
Scrape contact info from these websites: https://example.com, https://example.org
```

### Test 5: Clasp Workflow

```
Read the file ~/apps-script/Code.gs
```

### Test 6: Verify Audit Log

1. Open your Google Sheet
2. Check the "Audit Log" tab
3. You should see entries for each action Claude performed

---

## 🔒 Security Best Practices

### 1. API Key Security

- **Never commit** your API key to version control
- **Never share** your `claude_desktop_config.json` file
- **Rotate** your API key if you suspect it's compromised

To rotate:
```bash
# Generate new key
openssl rand -hex 32

# Update ~/.zshrc
nano ~/.zshrc

# Update claude_desktop_config.json
nano ~/Library/Application\ Support/Claude/claude_desktop_config.json

# Restart Claude Desktop
```

### 2. Google Apps Script Security

- Your Web App URL is **sensitive** - treat it like a password
- Only share your Web App with trusted applications
- Review the Audit Log regularly for suspicious activity

### 3. File System Access

The MCP server can only access files in `ALLOWED_PATHS`. To add more paths:

1. Edit `~/revenue-engine-lite/index.js`
2. Add paths to the `ALLOWED_PATHS` array:
```javascript
const ALLOWED_PATHS = [
  '/Users/YOUR_USERNAME/apps-script',
  '/Users/YOUR_USERNAME/Documents/revenue-engine',
  '/Users/YOUR_USERNAME/safe-folder',  // Add here
];
```
3. Restart Claude Desktop

### 4. Rate Limiting

Built-in rate limits:
- **Emails:** 50 per hour
- **File writes:** 20 per minute
- **Commands:** 30 per minute

These prevent accidental spam or system abuse.

---

## 🐛 Troubleshooting

### MCP Server Not Connecting

**Check 1: Verify config file location**
```bash
cat ~/Library/Application\ Support/Claude/claude_desktop_config.json
```

**Check 2: Verify paths are correct**
- Check that `/Users/YOUR_USERNAME/revenue-engine-lite/index.js` exists
- Replace `YOUR_USERNAME` with actual username

**Check 3: Check MCP server logs**
In Claude Desktop, look for error messages in the 🔌 MCP status panel.

### Gmail/Calendar Not Working

**Issue:** "Calendar not found" or "Gmail not working"

**Solution:**
1. Open Apps Script editor
2. Verify `CALENDAR_EMAIL` is set to your email
3. Redeploy the Web App:
   - Click **Deploy > Manage deployments**
   - Click **Edit** (pencil icon)
   - Click **Deploy**

### Clasp Commands Failing

**Issue:** `clasp push` fails with "not logged in"

**Solution:**
```bash
cd ~/apps-script
clasp login
```

### API Key Not Found

**Issue:** MCP server says "API_KEY is undefined"

**Solution:**
```bash
# Check if env variable is set
echo $MCP_API_KEY

# If empty, add to ~/.zshrc
nano ~/.zshrc

# Add: export MCP_API_KEY="your-key"

# Reload
source ~/.zshrc

# Restart Claude Desktop
```

### Permission Denied Errors

**Issue:** "Path not allowed" errors

**Solution:** The path is not in `ALLOWED_PATHS`. Either:
1. Move files to an allowed directory, OR
2. Add the path to `ALLOWED_PATHS` in `index.js`

---

## 📚 Usage Examples

### Automated Email Workflows

```
Check my Gmail for messages from john@example.com in the last week, 
summarize them, and draft a response
```

### Lead Research

```
Scrape these competitor websites for contact info:
- https://competitor1.com
- https://competitor2.com
- https://competitor3.com

Then save the results to a CSV file at ~/Desktop/leads.csv
```

### Clasp Workflow

```
Read my Apps Script code, add a new function called getRecentEmails
that searches Gmail for emails from the last 24 hours, then push 
the changes using clasp
```

### Calendar Management

```
Show me my meetings for tomorrow and draft email reminders
to all attendees
```

---

## 🎯 What's Next?

Now that your setup is complete, Claude can:

✅ Search and read your Gmail  
✅ Send emails on your behalf (with approval)  
✅ Check your calendar  
✅ Scrape websites for leads  
✅ Edit files and push to Google Apps Script  
✅ Track all actions in your Audit Log  

**Explore the possibilities!** Claude can now automate complex workflows combining these features.

---

## 📞 Support

If you encounter issues not covered in troubleshooting:

1. Check the Audit Log in your Google Sheet for error details
2. Review Claude Desktop's MCP status panel (🔌 icon)
3. Verify all configuration steps were completed
4. Ensure all dependencies are installed correctly

---

**Last Updated:** October 2025  
**Version:** 1.0.0  
**Platform:** macOS (Ventura 13.0+)