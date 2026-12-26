FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

EXPOSE 5173
# vite preview serves the build and proxies API paths (API_PROXY_TARGET).
CMD ["npm", "run", "preview"]
