# FRONTEND BUILD

FROM node:18 AS frontend-build

WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm install --legacy-peer-deps
RUN npm install ajv@6.12.6 ajv-keywords@3.5.2 --legacy-peer-deps

COPY frontend .
RUN npm run build

# BACKEND BUILD (TypeScript)

FROM node:18 AS backend-build

WORKDIR /app/backend

COPY backend/package*.json ./
RUN npm install

COPY backend .
RUN npm run build   # ✅ compiles TS → JS

# FINAL IMAGe
FROM node:18

WORKDIR /app

# backend compiled files
COPY --from=backend-build /app/backend/dist ./backend/dist
COPY --from=backend-build /app/backend/node_modules ./backend/node_modules

# frontend build
COPY --from=frontend-build /app/frontend/build ./frontend/build

EXPOSE 5002

CMD ["node", "backend/dist/server.js"]