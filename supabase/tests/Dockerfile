FROM postgres:17@sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9

RUN apt-get update \
    && apt-get install --no-install-recommends -y postgresql-17-cron postgresql-17-pgtap \
    && rm -rf /var/lib/apt/lists/*

CMD ["postgres", "-c", "shared_preload_libraries=pg_cron", "-c", "cron.database_name=postgres", "-c", "cron.launch_active_jobs=off"]
