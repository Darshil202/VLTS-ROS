FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt requirements-dev.txt ./
ARG INSTALL_DEV=1
RUN pip install --no-cache-dir -r requirements.txt \
    && if [ "$INSTALL_DEV" = "1" ]; then pip install --no-cache-dir -r requirements-dev.txt; fi
COPY . .
# SQLite lives in /data (a docker volume) so it survives rebuilds; run as a non-root user
RUN useradd --create-home app && mkdir -p /data && chown -R app /data /app && chmod +x docker-entrypoint.sh
USER app
EXPOSE 8000
ENTRYPOINT ["sh", "./docker-entrypoint.sh"]
