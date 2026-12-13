#!/usr/bin/env bash
# docker-compose.yaml -> манифесты Kubernetes (папка manifests) через kompose.
set -euo pipefail
cd "$(dirname "$0")"
KOMPOSE="${KOMPOSE:-../../tools/kompose.exe}"
rm -rf manifests && mkdir manifests
"$KOMPOSE" convert -f docker-compose.yaml --volumes configMap -o manifests
# Без этого k8s кладёт в под переменные вида KAFKA_BROKER_PORT=tcp://...,
# а образы confluent считают все KAFKA_*/ZOOKEEPER_* своими настройками и падают.
sed -i '/^      containers:/i\      enableServiceLinks: false' manifests/*-deployment.yaml
ls manifests
