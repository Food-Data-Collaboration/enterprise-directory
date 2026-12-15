FROM nginx:alpine

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf

COPY dist/web-component/ /usr/share/nginx/html/

COPY demo/ /usr/share/nginx/html/

EXPOSE 80

CMD ["nginx", "-g", "'daemon off;'"]