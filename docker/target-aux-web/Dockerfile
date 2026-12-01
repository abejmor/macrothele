FROM nginx:alpine

RUN apk add --no-cache openssl \
    && mkdir -p /etc/nginx/ssl /tmp/lab-ca/newcerts \
    && touch /tmp/lab-ca/index.txt \
    && echo "1000" > /tmp/lab-ca/serial \
    && printf '[ca]\ndefault_ca = CA_default\n[CA_default]\ndir = /tmp/lab-ca\ndatabase = $dir/index.txt\nnew_certs_dir = $dir/newcerts\nserial = $dir/serial\nprivate_key = $dir/ca.key\ncertificate = $dir/ca.crt\ndefault_md = sha256\npolicy = policy_loose\n[policy_loose]\ncommonName = supplied\norganizationName = optional\n[req]\ndistinguished_name = dn\n[dn]\n' > /tmp/lab-ca/openssl.cnf \
    && openssl req -x509 -newkey rsa:2048 -nodes \
       -keyout /tmp/lab-ca/ca.key \
       -out /tmp/lab-ca/ca.crt \
       -days 3650 \
       -subj "/O=Macrothele Lab Expired CA/CN=macrothele-lab-ca" \
    && openssl req -newkey rsa:2048 -nodes \
       -keyout /etc/nginx/ssl/expired.key \
       -out /tmp/lab-ca/server.csr \
       -subj "/O=Macrothele Aux Target/CN=172.20.0.30" \
    && openssl ca -batch -config /tmp/lab-ca/openssl.cnf \
       -in /tmp/lab-ca/server.csr \
       -out /etc/nginx/ssl/expired.crt \
       -startdate 20200101000000Z \
       -enddate 20210101000000Z \
    && rm -rf /tmp/lab-ca

COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80 443

CMD ["nginx", "-g", "daemon off;"]
