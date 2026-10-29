FROM node:20-alpine

WORKDIR /app

# Install curl for healthchecks
RUN apk add --no-cache curl

# Copy package files and install dependencies first (layer caching)
COPY package*.json ./
RUN npm ci --only=production

# Copy all source files
COPY . .

# Run fix.cjs to stamp the service worker version before starting
RUN node fix.cjs 2>/dev/null || true

EXPOSE 8002

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -f http://localhost:8002/health || exit 1

CMD ["node", "index.js"]
