FROM node:20-alpine

WORKDIR /usr/src/app

# Copy dependency manifest lalu install
COPY package.json ./
RUN npm install --production

# Copy source code aplikasi
COPY . .

EXPOSE 3000

CMD ["node", "server.js"]
