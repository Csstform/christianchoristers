FROM node:22-bookworm-slim
WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates gosu \
  && rm -rf /var/lib/apt/lists/* \
  && gosu nobody true

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ENV UPLOADS_DIR=/data/uploads
RUN mkdir -p /data/uploads \
  && chmod +x /app/scripts/docker-entrypoint.sh \
  && npm run build \
  && chown -R node:node /app /data

# Entrypoint starts as root so it can chown the uploads volume (named volumes
# overlay the image's /data/uploads and are often root-owned on first mount),
# then drops to the node user before migrate/start.
EXPOSE 3000
ENTRYPOINT ["/app/scripts/docker-entrypoint.sh"]
