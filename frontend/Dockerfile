FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
ENV BACKEND_URL=http://host.docker.internal:8000
COPY --from=build /app/dist/vlts-frontend/browser /usr/share/nginx/html
# The nginx image renders *.template files into /etc/nginx/conf.d on start.
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
EXPOSE 80
