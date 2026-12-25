
FROM node:22.23.5-alpine

WORKDIR /app

# Install CA certificate bundle download utility
RUN apk add --no-cache curl

COPY package*.json ./

RUN npm ci

COPY tsconfig.json ./
COPY src ./src

# Download official AWS RDS global CA bundle
RUN mkdir -p certs && \
    curl -fSL \
    https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem \
    -o certs/global-bundle.pem

RUN npm run build

EXPOSE 4000

CMD ["npm", "start"]
