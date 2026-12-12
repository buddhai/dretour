"""Launch a private, disposable PostgreSQL cluster and PostgREST for server.py."""
import os
import secrets
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import psycopg

ROOT = Path(__file__).resolve().parents[1]


def port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


def test(db, uri, version):
    if version == 'v2':
        for path in sorted((ROOT / 'supabase/migrations').glob('*.sql')):
            db.execute(path.read_text())
    http_port = port()
    env = {k: v for k, v in os.environ.items() if not k.startswith('PGRST_')}
    env.update(PGRST_DB_URI=uri, PGRST_DB_SCHEMAS='public', PGRST_DB_ANON_ROLE='anon',
               PGRST_SERVER_PORT=str(http_port), PGRST_SERVER_HOST='127.0.0.1',
               PGRST_JWT_SECRET=secrets.token_hex(32))
    api = subprocess.Popen(['postgrest'], env=env, stderr=subprocess.DEVNULL)
    try:
        for _ in range(100):
            if api.poll() is not None:
                raise RuntimeError('PostgREST failed to start')
            try:
                with socket.create_connection(('127.0.0.1', http_port), timeout=.2):
                    break
            except OSError:
                time.sleep(.05)
        else:
            raise RuntimeError('PostgREST startup timeout')
        subprocess.run([sys.executable, '-u', 'tests/server.py', version], check=True, env=env)
    finally:
        api.terminate()
        api.wait(timeout=15)


def main():
    os.chdir(ROOT)
    with tempfile.TemporaryDirectory(prefix='dretour-') as work:
        pwd = secrets.token_hex(24)
        password = Path(work) / 'pw'
        password.write_text(pwd + '\n')
        data = str(Path(work) / 'db')
        pg_port = port()
        subprocess.run(['initdb', '-D', data, '-U', 'postgres', '--auth=scram-sha-256',
                        '--pwfile', str(password), '--no-locale', '-E', 'UTF8'], check=True,
                       stdout=subprocess.DEVNULL)
        ctl = ['pg_ctl', '-D', data, '-w']
        subprocess.run(ctl + ['-l', str(Path(work) / 'log'), '-o',
                              f"-k '' -p {pg_port} -h 127.0.0.1", 'start'], check=True)
        try:
            uri = f'postgres://postgres:{pwd}@127.0.0.1:{pg_port}/postgres'
            with psycopg.connect(uri, autocommit=True) as db:
                db.execute((ROOT / 'tests/local.sql').read_text())
                db.execute((ROOT / 'supabase/schema.sql').read_text())
                for version in ('v1', 'v2'):
                    test(db, uri, version)
        finally:
            subprocess.run(ctl + ['-m', 'fast', 'stop'], check=True)


if __name__ == '__main__':
    main()
