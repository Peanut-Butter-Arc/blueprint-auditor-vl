#!/usr/bin/env bash
set -euo pipefail

PROJECT_ID="${1:?Usage: ./deploy-nebius.sh <nebius-project-id> [tag]}"
TAG="${2:-latest}"
IMAGE="cr.nebius.cloud/${PROJECT_ID}/blueprint-auditor-gpu:${TAG}"

docker build -t "${IMAGE}" "$(dirname "$0")"
docker push "${IMAGE}"

nebius ai job create \
  --name blueprint-auditor-eval \
  --image "${IMAGE}" \
  --container-command python3 \
  --args "eval_harness.py --output /tmp/benchmark_report.json" \
  --platform gpu-l40s-a \
  --preset 1gpu-8vcpu-32gb \
  --timeout 15m
