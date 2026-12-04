# Finance Tracker Automation

**An AI-powered personal finance assistant integrated with WhatsApp using Hermes Gateway.**

## Overview

Finance Tracker Automation is an AI-powered personal finance management system that allows users to record, manage, and analyze their financial transactions through WhatsApp.

Instead of manually entering financial data into spreadsheets, users can simply send natural language messages to the AI assistant.

The system uses Hermes Gateway to connect WhatsApp with Hermes Agent. Hermes Agent interprets user instructions and interacts with a custom Finance Tracker skill. A Python API client communicates with Google Apps Script, which processes financial data and stores it in Google Sheets.

## Key Features

- **Add Transactions** — Record income and expenses through WhatsApp.
- **Transaction History** — Retrieve and view previous transactions.
- **Edit Transactions** — Update existing financial records.
- **Delete Transactions** — Remove incorrect transactions.
- **Monthly Summary** — Calculate monthly income, expenses, and net cash flow.
- **Category Analysis** — Analyze expenses by category.
- **Google Sheets Integration** — Store and manage financial records automatically.
- **AI-Powered Interaction** — Understand natural language financial instructions.

## Technology Stack

| Technology | Purpose |
|---|---|
| WhatsApp | User interaction interface |
| Hermes Gateway | Connects WhatsApp to Hermes Agent |
| Hermes Agent | AI-powered instruction processing |
| Python | API client and automation |
| Google Apps Script | Backend API |
| Google Sheets | Financial data storage |
| REST API | Communication between components |
| JSON | Data exchange format |

## System Architecture

```text
             USER
               |
               v
           WHATSAPP
               |
               v
        HERMES GATEWAY
               |
               v
          HERMES AGENT
               |
               v
      FINANCE TRACKER SKILL
               |
               v
        PYTHON API CLIENT
               |
               v
       GOOGLE APPS SCRIPT
               |
               v
          GOOGLE SHEETS
               |
               v
       FINANCIAL REPORTS
```

## How It Works

1. The user sends a financial instruction through WhatsApp.
2. Hermes Gateway forwards the message to Hermes Agent.
3. Hermes Agent interprets the user's request using the Finance Tracker skill.
4. The Python API client processes the requested operation.
5. Python sends an HTTP request to Google Apps Script.
6. Google Apps Script validates and processes the request.
7. Financial records are stored or retrieved from Google Sheets.
8. The result is returned to the AI assistant and delivered to the user through WhatsApp.

## Example Usage

**Recording an Expense**

User:
> Record a food expense of Rp25,000 using Cash.

AI Assistant:
> Transaction successfully recorded.
>
> Type: Expense  
> Category: Food  
> Amount: Rp25,000  
> Payment Method: Cash

**Checking Monthly Expenses**

User:
> How much have I spent this month?

AI Assistant:
> Here is your monthly expense summary...

**Other Supported Commands**

- Show my latest transactions.
- What is my total income this month?
- Which category has the highest expenses?
- Edit an existing transaction.
- Delete an incorrect transaction.

## Project Structure

```text
finance_tracker_automation/
│
├── README.md
├── .gitignore
│
├── apps-script/
│   └── Code.gs
│
├── scripts/
│   └── finance_api.py
│
├── SKILL.md
|
├── finance_tracker.xlsx
```

## Setup Requirements

- Python 3
- Hermes Agent
- Hermes Gateway
- WhatsApp integration configured through Hermes Gateway
- Google Sheets account
- Google Apps Script Web App deployment
- API authentication token

## Configuration

Configure the following environment variables:

```env
GOOGLE_SHEETS_API_URL=your_apps_script_web_app_url
FINANCE_TRACKER_API_TOKEN=your_api_token
```

Store sensitive configuration values in a local `.env` file.

**Never commit API tokens, credentials, or private configuration files to GitHub.**

## Project Status

The current implementation supports:

- Income and expense recording.
- Transaction retrieval.
- Transaction editing and deletion.
- Monthly financial summaries.
- Expense category analysis.
- WhatsApp interaction through Hermes Gateway.
- Google Sheets integration.

## Project Goals

This project explores the practical implementation of:

- AI Agent development.
- WhatsApp automation.
- Python scripting.
- REST API integration.
- Google Workspace automation.
- Personal finance management.

The goal is to build a practical AI-powered financial assistant that simplifies everyday financial tracking through conversational interaction.

## Author

Developed as a personal project to explore AI-powered automation and intelligent financial management.