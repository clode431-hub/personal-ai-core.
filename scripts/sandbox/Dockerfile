# personal-ai-toolchain — isolated environment for generated projects
FROM node:20-alpine

RUN apk add --no-cache \
    python3 \
    py3-pip \
    g++ \
    make \
    bash \
    curl \
    git \
    ca-certificates

WORKDIR /workspace
CMD ["/bin/sh"]
