FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json ./
COPY shared/package.json ./shared/
COPY frontend/package.json ./frontend/
COPY backend/package.json ./backend/

RUN npm install --workspace=@timeline/shared --workspace=@timeline/frontend --include-workspace-root=false

COPY shared ./shared
COPY frontend ./frontend

ENV VITE_API_URL=""
ENV VITE_WS_URL=""
RUN npm --workspace=@timeline/shared run build && npm --workspace=@timeline/frontend run build

FROM nginx:1.27-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
