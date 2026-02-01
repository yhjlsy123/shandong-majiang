FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY backend ./backend
COPY frontend ./frontend
EXPOSE 80
ENV NODE_ENV=production
CMD ["node", "backend/src/standalone-server.js"]
