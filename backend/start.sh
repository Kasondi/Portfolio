#!/bin/sh
# Container start-up: prepares the database, then starts the web server.
# Everything here is safe to repeat on every deploy, so no Shell access is needed.
set -e

python manage.py migrate --noinput

# Load CV content from content/cv.json into empty sections only (admin edits are kept).
python manage.py seed_portfolio

# Create the admin login from DJANGO_SUPERUSER_USERNAME / _EMAIL / _PASSWORD if they are
# set and that user doesn't exist yet. Changing the password later is done in /admin.
if [ -n "$DJANGO_SUPERUSER_USERNAME" ] && [ -n "$DJANGO_SUPERUSER_PASSWORD" ]; then
  python manage.py shell -c "
from django.contrib.auth import get_user_model
import os
U = get_user_model()
name = os.environ['DJANGO_SUPERUSER_USERNAME']
if not U.objects.filter(username=name).exists():
    U.objects.create_superuser(name, os.environ.get('DJANGO_SUPERUSER_EMAIL', ''), os.environ['DJANGO_SUPERUSER_PASSWORD'])
    print('Created admin user', name)
"
fi

exec gunicorn config.wsgi --bind "0.0.0.0:${PORT:-8000}" --workers "${WEB_CONCURRENCY:-2}" --access-logfile -
