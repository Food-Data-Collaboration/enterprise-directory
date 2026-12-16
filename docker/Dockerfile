FROM public.ecr.aws/docker/library/nginx:alpine

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf

COPY dist/web-component/ /usr/share/nginx/html/

COPY demo/ /usr/share/nginx/html/

RUN find /usr/share/nginx/html -type f \( -name '*.js' -o -name '*.css' -o -name '*.html' -o -name '*.svg' -o -name '*.json' \) -exec gzip -9 -k {} +

EXPOSE 80

CMD ["nginx", "-g", "'daemon off;'"]