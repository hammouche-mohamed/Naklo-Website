# Hosting Naklo on an Ubuntu VM with a free DuckDNS address

Setup: Ubuntu 22.04 or 24.04, Nginx, MySQL, one copy of the app run by systemd, certificates from Let's Encrypt.

> This guide was written from the code. It has **not been run on a real server yet**: read each command's output before going on.

In every command, replace:

| Placeholder | With |
|---|---|
| `naklo.duckdns.org` | your DuckDNS name (and `naklo` alone where only the name is asked) |
| `YOUR_DUCKDNS_TOKEN` | the token shown on duckdns.org after sign-in. **Keep it secret.** |
| `you@example.com` | your e-mail |

## 0. Before you start

- A VM with a **public IP**. 4 GB of RAM is a comfortable choice; with 2 GB add the swap file below. (An estimate, not a measurement: the photo tool alone used about 370 MB in a test.)
- On [duckdns.org](https://www.duckdns.org): create your name and enter the VM's public IP.
- In your VM provider's firewall: open ports **22, 80, 443** only.

Check from your PC that both names give your VM's IP:

```bash
nslookup naklo.duckdns.org
nslookup test.naklo.duckdns.org
```

## 1. Packages and firewall

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl nginx mysql-server ufw
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v        # 22.x

sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

Ports 3000 (app) and 3306 (database) stay closed.

Swap file, only for a small VM (so the build does not run out of memory):

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 2. The code

The app runs as its own user, not as root.

```bash
sudo adduser --disabled-password --gecos "" naklo
sudo -iu naklo
git clone https://github.com/hammouche-mohamed/Naklo-Website.git app
cd app
npm ci
```

If the repository is private, Git asks you to sign in: use a **read-only deploy key** or a fine-grained token limited to this repository.
Use plain `npm ci` (the build needs the development packages too).

## 3. Settings and database (still as `naklo`)

```bash
npm run setup -- --domain naklo.duckdns.org
```

It creates `.env`, generates the secrets, and **prints the SQL** that creates the database and its user. The password is shown only there (and kept in `.env`).

Open a **second terminal**, run `sudo mysql`, paste that SQL, then `exit`.

Back in the first terminal, open `.env` (`nano .env`) and check:

- `NEXT_PUBLIC_APP_URL="https://naklo.duckdns.org"`
- `NEXT_PUBLIC_ROOT_DOMAIN="naklo.duckdns.org"`
- `TRUSTED_PROXY_HOPS="1"`
- `SMTP_*` and `MAIL_FROM_EMAIL`: needed for password codes and alerts. `MAIL_FROM_EMAIL` must be an address your mail provider lets you send from (a DuckDNS address will not be one).
- `NEXT_PUBLIC_NAKLO_EMAIL`, `_PHONE`, `_LEGAL_NAME`: your real details.
- Leave `CHARGILY_SECRET_KEY` empty, or a `test_sk_...` key, until your account is verified.

`NEXT_PUBLIC_*` values are fixed at build time: **after changing one, build again**.

```bash
npx prisma generate
npm run db:migrate
npm run db:migrate:status
npm run admin:create -- you@example.com "a long strong password of 12+ characters"
npm run build
exit
```

That password stays in your shell history: run `history -c` before the `exit`, or change the password in the console afterwards (Mon compte).

**Do not run the seed** (`db:seed`): it creates demo accounts with known passwords. The plans are created by the app itself.

## 4. Keep the app running (systemd)

```bash
sudo tee /etc/systemd/system/naklo.service > /dev/null <<'EOF'
[Unit]
Description=Naklo
After=network.target mysql.service

[Service]
User=naklo
WorkingDirectory=/home/naklo/app
Environment=NODE_ENV=production
ExecStart=/usr/bin/npm start -- -H 127.0.0.1 -p 3000
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now naklo
sleep 8; curl -i http://127.0.0.1:3000/api/health
```

Logs: `sudo journalctl -u naklo -f`. Run **one copy only**: some limits and caches live in the app's memory.

## 5. Certificates

Two certificates, **one after the other** (DuckDNS holds a single verification record at a time): one for the main address, one for all restaurant addresses.

```bash
sudo -i
curl https://get.acme.sh | sh -s email=you@example.com
export DuckDNS_Token="YOUR_DUCKDNS_TOKEN"
A=/root/.acme.sh/acme.sh
$A --issue --server letsencrypt --dns dns_duckdns -d naklo.duckdns.org --dnssleep 90
$A --issue --server letsencrypt --dns dns_duckdns -d '*.naklo.duckdns.org' --dnssleep 90

mkdir -p /etc/nginx/ssl
$A --install-cert -d naklo.duckdns.org --ecc \
  --key-file /etc/nginx/ssl/main.key --fullchain-file /etc/nginx/ssl/main.crt \
  --reloadcmd "systemctl reload nginx || true"
$A --install-cert -d '*.naklo.duckdns.org' --ecc \
  --key-file /etc/nginx/ssl/wild.key --fullchain-file /etc/nginx/ssl/wild.crt \
  --reloadcmd "systemctl reload nginx || true"
chmod 600 /etc/nginx/ssl/*.key
$A --cron --home /root/.acme.sh    # checks that the renewal job runs
exit
```

acme.sh renews them by itself and keeps the token in its own private configuration. If a request fails, wait a few minutes before retrying: Let's Encrypt limits repeated failures.

## 6. Nginx

```bash
sudo tee /etc/nginx/snippets/naklo-proxy.conf > /dev/null <<'EOF'
client_max_body_size 5m;
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;                  # the app reads the restaurant from this
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 60s;
}
EOF

sudo tee /etc/nginx/sites-available/naklo > /dev/null <<'EOF'
server {
    listen 80;
    listen [::]:80;
    server_name naklo.duckdns.org *.naklo.duckdns.org;
    return 301 https://$host$request_uri;
}
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name naklo.duckdns.org;
    ssl_certificate     /etc/nginx/ssl/main.crt;
    ssl_certificate_key /etc/nginx/ssl/main.key;
    include snippets/naklo-proxy.conf;
}
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name *.naklo.duckdns.org;
    ssl_certificate     /etc/nginx/ssl/wild.crt;
    ssl_certificate_key /etc/nginx/ssl/wild.key;
    include snippets/naklo-proxy.conf;
}
EOF
sudo ln -sf /etc/nginx/sites-available/naklo /etc/nginx/sites-enabled/naklo
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

## 7. Daily job

It handles subscriptions, address release, reminders and the photo clean-up.

```bash
sudo -iu naklo crontab -e
```

Add this line (every day at 06:00 server time):

```
0 6 * * * curl -fsS -X POST -H "Authorization: Bearer $(grep '^CRON_SECRET_TOKEN' /home/naklo/app/.env | cut -d'"' -f2)" https://naklo.duckdns.org/api/cron/check-subscriptions >> /home/naklo/cron.log 2>&1
```

Run the same `curl` command once by hand (as `naklo`) to check that it answers without an error.

**Only if your public IP can change**, also add (DuckDNS then takes the address the request comes from):

```
*/5 * * * * curl -fsS "https://www.duckdns.org/update?domains=naklo&token=YOUR_DUCKDNS_TOKEN&ip=" > /dev/null 2>&1
```

## 8. Check everything

- [ ] `https://naklo.duckdns.org` opens with a valid padlock.
- [ ] You sign in with your super admin and reach the platform console.
- [ ] Create a test restaurant; its address `https://its-name.naklo.duckdns.org` shows its menu with a valid padlock.
- [ ] The owner, kitchen, waiter and cashier screens open.
- [ ] A test order goes from the menu to the kitchen and is paid at the till.
- [ ] Add a dish photo and tap **Améliorer la photo**.
- [ ] A password-reset code arrives by e-mail.
- [ ] In the console's Journal, your visits show **your** IP address, not `127.0.0.1`.
- [ ] `sudo journalctl -u naklo | grep SECURITY` shows no warning.
- [ ] Console > Sauvegardes: run a backup and **download it** to your PC.
- [ ] `sudo reboot`, then the site comes back by itself.

## 9. Updating later

Back up first (console > Sauvegardes), then:

```bash
sudo -iu naklo
cd app
git pull
npm ci && npx prisma generate && npm run db:migrate && npm run build
exit
sudo systemctl restart naklo
```

If `db push` warns that data would be lost, **stop** and read the warning; do not force it.
The site may misbehave while this runs: update outside service hours.

## If something fails

| What you see | Look at |
|---|---|
| 502 Bad Gateway | `sudo systemctl status naklo`, then the logs |
| Certificate warning on a restaurant address | step 5 (second certificate) and the third `server` block |
| Restaurant address shows the main site | `proxy_set_header Host $host;` and `NEXT_PUBLIC_ROOT_DOMAIN` (then rebuild) |
| Build killed | not enough memory: add the swap file |
| "Améliorer" fails | logs, lines with `[PHOTO_BACKGROUND]`; free memory (`free -h`) |
| Any error code such as `ORD-012` | `docs/ERROR_CODES.md` |

## Before real restaurants print QR codes

QR codes and NFC tags that contain the DuckDNS address depend on it. **Move to your own domain before anything is printed.**
