@echo off
cd /d "%~dp0"
echo Starting VLTS-Route-Intelligence backend...

if not exist ".venv" (
    echo Creating virtual environment...
    py -3.12 -m venv .venv
    call .venv\Scripts\activate.bat
    pip install -r api\requirements.txt
)

cd api
..\.venv\Scripts\python.exe -c "import os, subprocess, sys; lines = open('../.env').readlines() + (open('../.env.local').readlines() if os.path.exists('../.env.local') else []); env = {k.strip(): v.strip() for k, v in [line.split('=', 1) for line in lines if '=' in line and not line.strip().startswith('#')]}; os.environ.update(env); os.environ.setdefault('DATABASE_URL', 'sqlite:///./vlts.db'); subprocess.run([sys.executable, '-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', '8000', '--reload'])"
pause
