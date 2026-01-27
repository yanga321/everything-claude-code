#!/bin/bash

# IRS Remote Server Setup Script
# Sets up the Iterative Retrieval System for remote access

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEFAULT_PORT=3847

echo "========================================"
echo "  IRS Remote Server Setup"
echo "========================================"
echo ""

# Check Node.js version
if ! command -v node &> /dev/null; then
    echo "Error: Node.js is required but not installed."
    echo "Install Node.js 18+ from https://nodejs.org"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "Error: Node.js 18+ required, found v$NODE_VERSION"
    exit 1
fi

echo "Node.js version: $(node -v) ✓"
echo ""

# Configuration
read -p "Enter port for IRS server [default: $DEFAULT_PORT]: " PORT
PORT=${PORT:-$DEFAULT_PORT}

read -p "Enter host to bind to [default: 0.0.0.0]: " HOST
HOST=${HOST:-0.0.0.0}

echo ""
echo "Configuration:"
echo "  Port: $PORT"
echo "  Host: $HOST"
echo ""

# Create systemd service (if running as root or with sudo)
if [ "$EUID" -eq 0 ] || [ -n "$SUDO_USER" ]; then
    read -p "Create systemd service for auto-start? [y/N]: " CREATE_SERVICE
    if [[ "$CREATE_SERVICE" =~ ^[Yy]$ ]]; then
        cat > /etc/systemd/system/irs-server.service << EOF
[Unit]
Description=IRS (Iterative Retrieval System) MCP Server
After=network.target

[Service]
Type=simple
User=${SUDO_USER:-$USER}
WorkingDirectory=$SCRIPT_DIR
Environment=IRS_PORT=$PORT
Environment=IRS_HOST=$HOST
ExecStart=/usr/bin/node $SCRIPT_DIR/server.js
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF
        systemctl daemon-reload
        systemctl enable irs-server
        systemctl start irs-server
        echo "Systemd service created and started ✓"
    fi
fi

# Generate MCP config snippet
echo ""
echo "========================================"
echo "  Add to your ~/.claude.json"
echo "========================================"
echo ""
echo "For remote clients, add this to mcpServers:"
echo ""
cat << EOF
{
  "irs": {
    "type": "http",
    "url": "http://YOUR_SERVER_IP:$PORT"
  }
}
EOF

echo ""
echo "========================================"
echo "  Quick Start"
echo "========================================"
echo ""
echo "Start the server manually:"
echo "  cd $SCRIPT_DIR"
echo "  IRS_PORT=$PORT IRS_HOST=$HOST node server.js"
echo ""
echo "Or with PM2 (recommended for production):"
echo "  npm install -g pm2"
echo "  IRS_PORT=$PORT IRS_HOST=$HOST pm2 start server.js --name irs-server"
echo "  pm2 save"
echo "  pm2 startup"
echo ""
echo "Test the server:"
echo "  curl -X POST http://localhost:$PORT -H 'Content-Type: application/json' \\"
echo "    -d '{\"method\": \"tools/list\"}'"
echo ""
echo "========================================"
echo "  Setup Complete!"
echo "========================================"
