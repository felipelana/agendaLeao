FROM node:24-alpine

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    AGENDA_DB=/data/agenda.db

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src

# A base de dados fica num volume, gravável pelo utilizador sem privilégios.
RUN mkdir /data && chown node:node /data
VOLUME /data

USER node
EXPOSE 3000

CMD ["node", "src/server.js"]
