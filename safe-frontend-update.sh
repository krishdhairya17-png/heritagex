#!/bin/bash
# safe-frontend-update.sh
# Safely extracts and updates the frontend from a ZIP file without overwriting
# backend files, proxy configurations (vite.config.js), or environment variables.

ZIP_FILE="$1"

if [ -z "$ZIP_FILE" ]; then
  echo "❌ Error: Please provide the path to your frontend ZIP file."
  echo "Usage: ./safe-frontend-update.sh /path/to/frontend.zip"
  exit 1
fi

if [ ! -f "$ZIP_FILE" ]; then
  echo "❌ Error: File not found at $ZIP_FILE"
  exit 1
fi

PROJECT_ROOT="$(cd "$(dirname "$0")" && pwd)"
FRONTEND_DIR="$PROJECT_ROOT/frontend"
TEMP_DIR="/tmp/hx_frontend_sync_$(date +%s)"

mkdir -p "$TEMP_DIR"

echo "📦 1. Unpacking $ZIP_FILE..."
unzip -q "$ZIP_FILE" -d "$TEMP_DIR"

# Detect if the contents are nested in a subfolder
SOURCE_DIR="$TEMP_DIR"
if [ -d "$TEMP_DIR/frontend" ]; then
  SOURCE_DIR="$TEMP_DIR/frontend"
elif [ -d "$TEMP_DIR/src" ]; then
  SOURCE_DIR="$TEMP_DIR"
fi

echo "🛡️  2. Backing up critical proxy & environment configuration..."
cp "$FRONTEND_DIR/vite.config.js" /tmp/vite.config.js.bak 2>/dev/null
cp "$FRONTEND_DIR/.env" /tmp/frontend.env.bak 2>/dev/null

echo "🔄 3. Synchronizing frontend code (src/, public/, package.json)..."
if [ -d "$SOURCE_DIR/src" ]; then
  rsync -av --delete --exclude='node_modules' --exclude='.env' --exclude='dist' "$SOURCE_DIR/src/" "$FRONTEND_DIR/src/"
fi

if [ -d "$SOURCE_DIR/public" ]; then
  rsync -av --exclude='node_modules' "$SOURCE_DIR/public/" "$FRONTEND_DIR/public/" 2>/dev/null
fi

if [ -f "$SOURCE_DIR/package.json" ]; then
  cp "$SOURCE_DIR/package.json" "$FRONTEND_DIR/package.json"
fi

echo "⚙️  4. Restoring backend proxy & environment files..."
cp /tmp/vite.config.js.bak "$FRONTEND_DIR/vite.config.js" 2>/dev/null
cp /tmp/frontend.env.bak "$FRONTEND_DIR/.env" 2>/dev/null

echo "📦 5. Installing any newly added frontend packages..."
cd "$FRONTEND_DIR" && npm install

rm -rf "$TEMP_DIR"
echo "✅ Frontend successfully updated without breaking backend or proxy settings!"
