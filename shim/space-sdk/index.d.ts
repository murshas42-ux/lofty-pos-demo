import type { z as Zod } from "zod";

export declare const z: typeof Zod;

export interface Ctx {
  db<TSchema = unknown>(): any;
  invalidateQueries(): void;
}

export interface ActionConfig<TRequest = any, TResponse = any> {
  description?: string;
  request: any;
  response: any;
  handler: (ctx: Ctx, args: TRequest) => Promise<TResponse> | TResponse;
}

export declare function defineAction<TRequest = any, TResponse = any>(
  config: ActionConfig<TRequest, TResponse>,
): ActionConfig<TRequest, TResponse>;

export type ActionsModule = Record<string, ActionConfig<any, any>>;
