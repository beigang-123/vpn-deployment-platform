# Multi-stage build for NestJS Backend

# Stage 1: Build
FROM node:18-alpine AS builder

WORKDIR /app

RUN apk add --no-cache --virtual .build-deps python3 make g++

# Copy package files
COPY package*.json ./
COPY tsconfig*.json ./
COPY .nest/ .nest/

# Install dependencies and drop the native-module compilers
RUN npm ci && apk del .build-deps

# Copy source code
COPY src ./src

# Build application
RUN npm run build

# Stage 2: Production
FROM node:18-alpine AS production

WORKDIR /app

# Install dumb-init for proper signal handling
RUN apk add --no-cache dumb-init

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nestjs -u 1001

# Copy package files
COPY package*.json ./

# Install production dependencies only. sqlite3 compiles here, then the compilers go away.
RUN apk add --no-cache --virtual .build-deps python3 make g++ && \
    npm ci --only=production && \
    npm cache clean --force && \
    apk del .build-deps

# Copy built application from builder stage
COPY --from=builder --chown=nestjs:nodejs /app/dist ./dist

RUN mkdir -p /app/data && chown nestjs:nodejs /app/data

# Switch to non-root user
USER nestjs

# Expose application port
EXPOSE 3001

# Use dumb-init to handle signals properly
ENTRYPOINT ["dumb-init", "--"]

# Start application
CMD ["node", "dist/main.js"]
