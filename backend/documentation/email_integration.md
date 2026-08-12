# Email Service Integration Guide

## Overview

The Motorq Telematics Alert Engine can send email notifications when alerts are triggered. This guide explains how to configure the email service and customize recipient settings.

---

## Configuration

The email service uses the following environment variables (configured in `.env` file):

```env
# Email Configuration
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your-email@example.com
SMTP_PASSWORD=your-app-password
ALERT_RECIPIENTS=fleet-ops@motorq.io,admin@motorq.io
```

---

## How to Generate SMTP Credentials

### For Gmail

1. **Enable 2-Factor Authentication**
   - Go to Google Account → Security → 2-Step Verification
   - Enable it if not already enabled

2. **Generate App Password**
   - Go to Google Account → Security → App passwords
   - Select "Mail" as the app
   - Select "Other (Custom name)" as the device
   - Enter "Motorq Alert Engine" as the name
   - Copy the 16-character password generated

3. **Use these values in your `.env`:**
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your@gmail.com
   SMTP_PASSWORD=xxxx xxxx xxxx xxxx (the app password)
   ```

### For Outlook/Hotmail

1. Go to your Microsoft account security settings
2. Enable 2FA if not already enabled
3. Generate an app password under "App passwords"
4. Use:
   ```env
   SMTP_HOST=smtp-mail.outlook.com
   SMTP_PORT=587
   SMTP_USER=your-email@outlook.com
   SMTP_PASSWORD=your-app-password
   ```

### For Office 365 (Microsoft 365 Business)

1. Go to Azure Active Directory → App registrations
2. Register a new application for email access
3. Configure API permissions for "Mail.Send"
4. Use Azure AD credentials:
   ```env
   SMTP_HOST=smtp.office365.com
   SMTP_PORT=587
   SMTP_USER=your-org@company.com
   SMTP_PASSWORD=your-app-password
   ```

### For Custom SMTP Server (e.g., SendGrid, Mailgun, AWS SES)

**SendGrid Example:**
```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASSWORD=SG.your-sendgrid-api-key
ALERT_RECIPIENTS=alerts@yourcompany.com
```

**AWS SES Example:**
```env
SMTP_HOST=email-smtp.us-east-1.amazonaws.com
SMTP_PORT=587
SMTP_USER=your-ses-access-key
SMTP_PASSWORD=your-ses-secret-key
ALERT_RECIPIENTS=fleet-alerts@yourcompany.com
```

---

## Alert Recipients

### Configuration
Set the `ALERT_RECIPIENTS` environment variable with comma-separated email addresses:

```env
ALERT_RECIPIENTS=fleet-ops@motorq.io,admin@motorq.io,manager@motorq.io
```

### Current Implementation Note
The current implementation sends emails to a hardcoded address (`fleet-operators@motorq.io`). To make it dynamic:

1. Add `ALERT_RECIPIENTS` to your `.env` file
2. Modify `alertService.js` to read from environment variables

---

## Port Configuration

| SMTP Port | Use Case | Encryption |
|-----------|----------|------------|
| 25 | Legacy/servers without encryption | None (not recommended) |
| 465 | Legacy SSL connection | SSL |
| 587 | Modern email submission | STARTTLS (recommended) |
| 2525 | Alternative port if 587 is blocked | STARTTLS |

**Recommendation:** Use port `587` with STARTTLS for most providers.

---

## Testing Your Email Configuration

1. Create a simple test alert via Postman
2. Check the console logs for email sending status
3. Verify emails are received at the configured addresses

### Test Commands

```bash
# Run the server
npm start

# Send a test telemetry that triggers an alert
curl -X POST http://localhost:3000/api/v1/telemetry \
  -H "Content-Type: application/json" \
  -d '{
    "vehicle_id": "TEST001",
    "speed_mph": 95,
    "fuel_level_percent": 50,
    "engine_state": "running"
  }'
```

---

## Troubleshooting

### Common Issues

| Issue | Solution |
|-------|----------|
| "Authentication failed" | Verify your SMTP credentials; use App Password for Gmail |
| "Connection refused" | Check if port is blocked; try alternative port (2525) |
| "TLS/SSL error" | Ensure correct port (587 for STARTTLS, 465 for SSL) |
| "Emails not received" | Check spam folder; verify recipient addresses |

### Security Notes

1. **Never commit credentials** to version control
2. Use environment variables for all sensitive data
3. Rotate passwords periodically
4. Consider using a dedicated service email account
5. Enable SMTP authentication on your mail server

---

## Future Enhancements

To make the email service production-ready:

1. Add recipient configuration from database/admin panel
2. Implement email templates with HTML formatting
3. Add email retry logic for failed deliveries
4. Support SMTP connection pooling
5. Add email notification preferences per severity level
6. Implement email unsubscribe functionality