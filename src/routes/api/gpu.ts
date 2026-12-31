import { createFileRoute } from "@tanstack/react-router";
import { authMiddleware } from "@/lib/auth/middleware";
import { gpuManager } from "@/lib/personal/gpu/manager";
import { routeTask } from "@/lib/personal/gpu/router";

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export const Route = createFileRoute("/api/gpu")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        // Используем существующую авторизацию
        try {
          await authMiddleware.server({
            next: async () => ({}),
            context: { bearerToken: request.headers.get("authorization")?.replace("Bearer ", "") },
          } as any);
        } catch {
          return jsonError("Требуется авторизация", 401);
        }

        const url = new URL(request.url);
        if (url.pathname.endsWith("/status")) {
          return Response.json(gpuManager.status());
        }
        if (url.pathname.endsWith("/route")) {
          const prompt = url.searchParams.get("prompt") ?? "";
          return Response.json(routeTask(prompt));
        }
        return Response.json({ endpoints: ["/status", "/estimate", "/route"] });
      },

      POST: async ({ request }) => {
        try {
          await authMiddleware.server({
            next: async () => ({}),
            context: { bearerToken: request.headers.get("authorization")?.replace("Bearer ", "") },
          } as any);
        } catch {
          return jsonError("Требуется авторизация", 401);
        }

        const url = new URL(request.url);
        let body: any = {};
        try {
          body = await request.json();
        } catch {
          return jsonError("Expected JSON", 400);
        }

        if (url.pathname.endsWith("/estimate")) {
          const hours = Number(body.hours ?? 1);
          const gpu = body.gpu ?? "t4i";
          if (hours <= 0 || hours > 24) return jsonError("hours must be 0-24", 400);
          const estimate = gpuManager.estimateCost(hours, gpu);
          const budget = gpuManager.checkBudget(hours, gpu);
          return Response.json({ ...estimate, budgetCheck: budget });
        }

        if (url.pathname.endsWith("/route")) {
          const prompt = String(body.prompt ?? "");
          if (!prompt) return jsonError("prompt required", 400);
          return Response.json(routeTask(prompt, body.mode));
        }

        return jsonError("Unknown endpoint", 404);
      },
    },
  },
});
