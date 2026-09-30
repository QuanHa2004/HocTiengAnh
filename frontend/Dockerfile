# syntax=docker/dockerfile:1

# --- Build: Vite ra file tĩnh -------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /build

# Cài dependency trước, tách khỏi mã nguồn: sửa code không phải cài lại.
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

COPY . .
RUN npm run build

# --- Run: Nginx phục vụ file tĩnh và chuyển /api sang backend -----------------
FROM nginx:1.27-alpine

# File trong /etc/nginx/templates được image tự thay ${BIẾN} lúc khởi động rồi
# ghi vào /etc/nginx/conf.d — nên địa chỉ backend đổi được mà không build lại.
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /build/dist /usr/share/nginx/html

ENV BACKEND_URL=http://backend:8080
EXPOSE 80
