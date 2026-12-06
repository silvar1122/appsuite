FROM node:24.22.1-alpine

WORKDIR /app

COPY package*.json .npmrc ./
RUN npm ci

COPY . .
RUN addgroup -S appsuite && adduser -S appsuite -G appsuite \
    && chown -R appsuite:appsuite /app

USER appsuite

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]