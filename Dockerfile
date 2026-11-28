FROM node:22-bookworm-slim AS frontend
WORKDIR /build/web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
RUN npm run build

FROM golang:1.25-bookworm AS backend
WORKDIR /build/server
RUN apt-get update && apt-get install -y --no-install-recommends libsqlite3-dev \
    && rm -rf /var/lib/apt/lists/*
COPY server/ ./
RUN go test ./... && go build -trimpath -ldflags="-s -w" -o /out/kaamsaathi .

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates libsqlite3-0 \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /app /data && chown 10001:10001 /data
WORKDIR /app
COPY --from=backend /out/kaamsaathi ./
COPY --from=frontend /build/web/dist/ ./web/
USER 10001:10001
EXPOSE 3000
ENTRYPOINT ["/app/kaamsaathi"]
