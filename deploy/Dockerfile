FROM python:3.13-slim AS api
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app/server
COPY server/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt && useradd --uid 10001 --create-home bibliavida
COPY server/app.py server/db.py server/security.py server/password_reset.py server/smtp_transport.py server/production.py server/bible_api.py ./
COPY src/data/books.js /app/src/data/books.js
COPY src/data/apiBible.json /app/src/data/apiBible.json
USER bibliavida
EXPOSE 8000
CMD ["waitress-serve", "--listen=0.0.0.0:8000", "--threads=4", "--call", "production:create_application"]

FROM node:24-bookworm-slim AS web-build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY public ./public
COPY src ./src
COPY scripts ./scripts
COPY tailwind.config.js postcss.config.js ./
ENV GENERATE_SOURCEMAP=false REACT_APP_PUBLIC_READING_ONLY=false
RUN npm run build

FROM caddy:2-alpine AS web
COPY --from=web-build /app/build /srv
COPY deploy/Caddyfile /etc/caddy/Caddyfile
