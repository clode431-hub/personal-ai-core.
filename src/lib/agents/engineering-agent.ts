/**
 * Generic agent loop for autonomous research and engineering work.
 *
 * The model decides what to do next; this module does not contain OS,
 * CPU, app, or game implementations. Those are created dynamically by
 * the model through the registered tools (workspace, shell, build, test,
 * web and simulation adapters).
 */
export type ToolRisk = "read" | "sandbox_write" | "external_side_effect";

export interface AgentTool {
  name: string;
  description: string;
  risk: ToolRisk;
  inputSchema: Record<string, unknown>;
}

export interface ToolCall {
  name: string;
  input: Record<string, unknown>;
}

export type ModelDecision =
  | { kind: "tool_call"; call: ToolCall; rationale: string }
  | { kind: "request_approval"; reason: string; proposedCall: ToolCall }
  | { kind: "ask_user"; question: string }
  | { kind: "finish"; answer: string; deliverables?: string[] };

export interface AgentObservation {
  kind: "tool_result" | "tool_error" | "approval" | "user_answer";
  tool?: string;
  content: string;
}

export interface AgentModel {
  next(input: {
    task: string;
    observations: AgentObservation[];
    tools: AgentTool[];
  }): Promise<ModelDecision>;
}

export interface AgentToolExecutor {
  list(): AgentTool[];
  execute(call: ToolCall): Promise<string>;
}

export interface AgentRunOptions {
  model: AgentModel;
  tools: AgentToolExecutor;
  maxSteps?: number;
  /** Must be supplied by the host UI for operations with external side effects. */
  approveExternalSideEffect?: (reason: string, call: ToolCall) => Promise<boolean>;
  /** Optional callback for a question the model cannot safely infer. */
  askUser?: (question: string) => Promise<string>;
}

export interface AgentRunResult {
  status: "completed" | "needs_user" | "step_limit" | "approval_denied";
  answer: string;
  observations: AgentObservation[];
  deliverables: string[];
  steps: number;
}

const MAX_STEPS_DEFAULT = 40;

function findTool(tools: AgentTool[], name: string): AgentTool | undefined {
  return tools.find((tool) => tool.name === name);
}

/**
 * Runs a model-directed tool loop. All writes happen through explicit tools.
 * The model never receives raw credentials or direct host access.
 */
export async function runEngineeringTask(
  task: string,
  options: AgentRunOptions,
): Promise<AgentRunResult> {
  const cleanTask = task.trim();
  if (!cleanTask) throw new Error("Task must not be empty");

  const maxSteps = Math.max(1, Math.min(options.maxSteps ?? MAX_STEPS_DEFAULT, 100));
  const tools = options.tools.list();
  const observations: AgentObservation[] = [];

  for (let step = 1; step <= maxSteps; step += 1) {
    const decision = await options.model.next({
      task: cleanTask,
      observations: [...observations],
      tools,
    });

    if (decision.kind === "finish") {
      return {
        status: "completed",
        answer: decision.answer,
        observations,
        deliverables: decision.deliverables ?? [],
        steps: step,
      };
    }

    if (decision.kind === "ask_user") {
      if (!options.askUser) {
        return {
          status: "needs_user",
          answer: decision.question,
          observations,
          deliverables: [],
          steps: step,
        };
      }
      const answer = await options.askUser(decision.question);
      observations.push({ kind: "user_answer", content: answer });
      continue;
    }

    if (decision.kind === "request_approval") {
      const tool = findTool(tools, decision.proposedCall.name);
      if (!tool || tool.risk !== "external_side_effect") {
        observations.push({
          kind: "tool_error",
          tool: decision.proposedCall.name,
          content: "Approval requested for an unknown or non-external tool.",
        });
        continue;
      }
      const approved = await options.approveExternalSideEffect?.(
        decision.reason,
        decision.proposedCall,
      );
      if (!approved) {
        observations.push({
          kind: "approval",
          tool: tool.name,
          content: "User did not approve this external side effect.",
        });
        return {
          status: "approval_denied",
          answer: "Операция с внешними последствиями не выполнена без разрешения.",
          observations,
          deliverables: [],
          steps: step,
        };
      }
      try {
        const content = await options.tools.execute(decision.proposedCall);
        observations.push({ kind: "tool_result", tool: tool.name, content });
      } catch (error) {
        observations.push({
          kind: "tool_error",
          tool: tool.name,
          content: error instanceof Error ? error.message : String(error),
        });
      }
      continue;
    }

    const tool = findTool(tools, decision.call.name);
    if (!tool) {
      observations.push({
        kind: "tool_error",
        tool: decision.call.name,
        content: "Unknown tool. Select only a tool from the advertised registry.",
      });
      continue;
    }
    if (tool.risk === "external_side_effect") {
      observations.push({
        kind: "tool_error",
        tool: tool.name,
        content: "This operation requires an explicit request_approval decision.",
      });
      continue;
    }

    try {
      const content = await options.tools.execute(decision.call);
      observations.push({ kind: "tool_result", tool: tool.name, content });
    } catch (error) {
      observations.push({
        kind: "tool_error",
        tool: tool.name,
        content: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return {
    status: "step_limit",
    answer: "Достигнут лимит шагов. Сохранил результаты и могу продолжить с текущего состояния.",
    observations,
    deliverables: [],
    steps: maxSteps,
  };
}
