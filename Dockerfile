FROM node:22-bookworm-slim AS ai-assets
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /build/ai
COPY ai/fetch-assets.sh .
RUN sh fetch-assets.sh

FROM node:22-bookworm-slim AS frontend
WORKDIR /build
COPY package.json vite.config.js index.html ./
COPY src ./src
RUN npm install --no-audit --no-fund && npm run build

FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PHOTO_DIR=/data PORT=8080
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && groupadd -g 10001 booth && useradd -u 10001 -g booth -M booth && mkdir /data && chown booth:booth /data
COPY server.py ./
COPY --from=frontend /build/dist ./dist
COPY ai/engine.mjs ./ai/engine.mjs
COPY --from=ai-assets /build/ai/vendor ./ai/vendor
COPY --from=ai-assets /build/ai/models ./ai/models
USER booth
EXPOSE 8080
VOLUME ["/data"]
CMD ["python", "server.py"]
