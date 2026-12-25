
FROM node:22.23.5-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY tsconfig.json ./
COPY src ./src
COPY certs ./certs

RUN npm run build

EXPOSE 4000

CMD ["npm", "start"]
