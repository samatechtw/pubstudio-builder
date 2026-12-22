# Prerenders published sites to static HTML. Build the bundle first: npx nx build ssg
FROM node:lts-slim
WORKDIR /usr/src/ssg

ENV NODE_ENV=production
ENV PORT=3200

COPY ./dist/apps/ssg ./

EXPOSE 3200
CMD ["node", "server.mjs"]
