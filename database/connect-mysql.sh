#!/bin/bash
set -e

cat <<'EOF'
MySQL setup checklist:
1. Create a database named trainer_management.
2. Update .env with your MySQL credentials.
3. Run the schema SQL file.
4. Start the app with: node server.js
EOF
