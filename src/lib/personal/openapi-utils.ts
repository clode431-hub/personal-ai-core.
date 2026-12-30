/**
 * OpenAPI specification utilities for Personal AI Core.
 */

export type OpenApiInfo = {
  title: string;
  version: string;
  description?: string;
};

export type OpenApiParameter = {
  name: string;
  in: "query" | "path" | "header" | "cookie";
  required?: boolean;
  schema: { type: string };
  description?: string;
};

export type OpenApiResponse = {
  description: string;
  content?: {
    "application/json": {
      schema: Record<string, unknown>;
    };
  };
};

export type OpenApiOperation = {
  summary?: string;
  description?: string;
  operationId?: string;
  parameters?: OpenApiParameter[];
  requestBody?: {
    content: {
      "application/json": {
        schema: Record<string, unknown>;
      };
    };
  };
  responses: Record<string, OpenApiResponse>;
};

export type OpenApiPath = {
  get?: OpenApiOperation;
  post?: OpenApiOperation;
  put?: OpenApiOperation;
  delete?: OpenApiOperation;
  patch?: OpenApiOperation;
};

export type OpenApiSpec = {
  openapi: "3.0.0" | "3.0.3" | "3.1.0";
  info: OpenApiInfo;
  paths: Record<string, OpenApiPath>;
  components?: {
    schemas?: Record<string, unknown>;
  };
};

export function createOpenApiSpec(info: OpenApiInfo): OpenApiSpec {
  return {
    openapi: "3.0.3",
    info,
    paths: {},
  };
}

export function addPath(spec: OpenApiSpec, path: string, methods: OpenApiPath): OpenApiSpec {
  spec.paths[path] = methods;
  return spec;
}

export function generateOpenApiJson(spec: OpenApiSpec): string {
  return JSON.stringify(spec, null, 2);
}

export const EXAMPLE_OPENAPI: OpenApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Personal AI Core API",
    version: "1.0.0",
    description: "API for Personal AI Core",
  },
  paths: {
    "/api/chat": {
      post: {
        summary: "Send a message",
        operationId: "sendMessage",
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  message: { type: "string" },
                },
                required: ["message"],
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Successful response",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    response: { type: "string" },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};
