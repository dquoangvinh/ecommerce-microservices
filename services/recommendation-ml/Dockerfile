FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends gcc g++ libpq-dev && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
# 1. Install PyTorch CPU-only first (avoids ~3GB NVIDIA CUDA libraries —
#    the container doesn't need GPU since SASRec inference runs fast on CPU
#    with its tiny 21K-param model. GPU is only needed at training time,
#    which happens on the host machine outside the container.)
# 2. Install cornac with --no-deps to bypass its strict numpy>2.0 requirement
#    (cornac actually works with numpy<2 — verified in local venv).
# 3. Install remaining deps from requirements.txt.
RUN pip install --no-cache-dir torch>=2.5.0 --index-url https://download.pytorch.org/whl/cpu && \
    pip install --no-cache-dir --no-deps cornac>=2.3.5 && \
    pip install --no-cache-dir -r requirements.txt

COPY app/ ./app/

RUN mkdir -p /app/models

EXPOSE 8092

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8092"]
