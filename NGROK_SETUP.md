# Ngrok Setup for WhatsApp Webhook

## Install Ngrok

### Windows
1. Download from: https://ngrok.com/download
2. Extract the zip file
3. Add ngrok.exe to your PATH or run from the extracted folder

### Using npm (All platforms)
```bash
npm install -g ngrok
```

## Run Ngrok

### Expose Backend Server (Port 5000)
```bash
ngrok http 5000
```

### With Custom Domain (if you have ngrok account)
```bash
ngrok http 5000 --domain=your-custom-domain.ngrok-free.app
```

### With Auth Token (for persistent URLs)
```bash
ngrok config add-authtoken YOUR_AUTH_TOKEN
ngrok http 5000
```

## After Running Ngrok

You'll see output like:
```
Forwarding   https://abc123.ngrok-free.app -> http://localhost:5000
```

## Configure WhatsApp Webhook

1. Copy the HTTPS URL (e.g., `https://abc123.ngrok-free.app`)
2. Go to Meta Developer Portal → Your App → WhatsApp → Configuration
3. Set Callback URL to: `https://abc123.ngrok-free.app/api/webhook`
4. Enter your Webhook Verify Token (from ChatFlow Settings)
5. Subscribe to `messages` event

## Important Notes

- Free ngrok URLs change every time you restart ngrok
- You need to update the webhook URL in Meta portal each time
- For production, use a permanent domain or ngrok paid plan
- Keep ngrok running while testing WhatsApp messages

## Verify Setup

1. Send a test message to your WhatsApp Business number
2. Check ngrok web interface at: http://localhost:4040
3. You should see incoming webhook requests
