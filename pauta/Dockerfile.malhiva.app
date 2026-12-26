FROM composer:2 AS composer
FROM php:8.4-apache
WORKDIR /var/www/html
RUN command -v unzip || (if command -v apk >/dev/null; then apk add --no-cache unzip; else apt-get update && apt-get install -y --no-install-recommends unzip && rm -rf /var/lib/apt/lists/*; fi)
COPY --from=mlocati/php-extension-installer:2 ["/usr/bin/install-php-extensions","/usr/local/bin/"]
RUN install-php-extensions mongodb
COPY --from=composer ["/usr/bin/composer","/usr/local/bin/composer"]
COPY [".","."]
RUN a2enmod rewrite && sed -i 's!/var/www/html!/var/www/html/public!g' /etc/apache2/sites-available/000-default.conf && printf '%s\n' '<Directory /var/www/html/public>' 'AllowOverride All' 'Require all granted' '</Directory>' > /etc/apache2/conf-enabled/malhiva.conf
RUN composer install --no-dev --no-interaction --prefer-dist
RUN chown -R www-data:www-data /var/www/html
EXPOSE 80
