FROM node:20-alpine

WORKDIR /app

# Copy package files
COPY package.json ./

# Install dependencies
RUN npm install

# Copy server file
COPY server.js ./

# Create public directory for static files
RUN mkdir -p /app/public

# Expose port
EXPOSE 3002

# Start server
CMD ["node", "server.js"]
